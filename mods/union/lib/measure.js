// What a frame of the plugins costs, for the log: how many instructions of x86 they run, how many functions of the engine they ask (each one is
// answered by JavaScript), which of them take most, and which functions of the plugins the scripts of the game ask. One line for a while in which the
// game goes on, one for a while with a fight and one when the picture gets slow; only with an app that can measure (union.version 7).
"use strict";

const FRAMES = 60, PAUSE = 60000, FIRST = 20000, TOP = 8, MOST = 30, SLOW = 40;      // frames in a line; ms between two lines; ms before the first; lines; ms of a slow picture

/// the names of the functions of the engine, read when the first line is written
function functionNames(gothic) {
    let names = null;
    return address => {
        if (names === null) {
            names = new Map();
            for (const [name, all] of Object.entries(require("./tables.js")[gothic].functions)) for (const [at] of all) names.set(at, name);
        }
        return names.get(address) || "";
    };
}

/// `nameOf(address)`: the name of a function of the engine or "". `fights()`: the hero is in a fight now
function createMeasure({ union, nameOf, fights = () => false, clock = () => Date.now(), log }) {
    const able = union !== null && union.version >= 7 && typeof union.measure === "function";
    let begun = 0, left = 0, lines = 0, next = null, begin = 0, spent = 0, inFight = false, toldFight = -PAUSE, toldSlow = -PAUSE, picture = 20, pictures = 0, shown = 0, inSlow = false, depth = 0, asked = 0;
    const scripts = new Map();                               // NAME -> [count, ms]
    return {
        /// a picture of the game, `dt` ms after the last one
        picture(dt) { picture += (Math.min(dt, 200) - picture) * 0.1; if (left > 0) { ++pictures; shown += dt; } },
        /// a function of a plugin that the scripts of the game ask
        script(name, fn) {
            if (left === 0) return fn();
            const from = clock();
            ++depth;
            try { return fn(); } finally {
                const ms = clock() - from, s = scripts.get(name) || [0, 0];
                if (--depth === 0) asked += ms;
                s[0]++; s[1] += ms;
                scripts.set(name, s);
            }
        },
        /// before and after a frame of the plugins
        before() {
            if (!able || lines >= MOST) return;
            const now = clock();
            if (next === null) { next = now + FIRST; begun = now; }
            const slow = picture >= SLOW && now - toldSlow >= PAUSE && now >= FIRST + begun;
            if (left === 0 && (now >= next || slow || fights() && now - toldFight >= PAUSE && now >= next - PAUSE + FIRST)) {
                left = FRAMES; spent = 0; inFight = fights(); inSlow = picture >= SLOW; pictures = shown = asked = 0; scripts.clear();
                if (inSlow) toldSlow = now;
                if (inFight) toldFight = now;
                union.measure(true);
            }
            begin = now;
        },
        after() {
            if (!able || left === 0) return;
            spent += clock() - begin;
            if (--left > 0) return;
            next = clock() + PAUSE;
            ++lines;
            const m = union.measure(false);
            if (!m || !Array.isArray(m.by)) return;
            const per = n => (n / FRAMES).toFixed(n / FRAMES < 10 ? 2 : 0), top = m.by.slice(0, TOP).map(([at, count, ms]) => `${nameOf(at) || `0x${at.toString(16).toUpperCase()}`} ${per(count)}x ${(ms / FRAMES).toFixed(2)} ms`);
            log(`[measure] a frame of the plugins${inFight ? " in a fight" : ""}: ${(spent / FRAMES).toFixed(1)} ms, ${per(m.instructions)} instructions, ${per(m.answers)} answers in ${(m.ms / FRAMES).toFixed(1)} ms; the most: ${top.join(", ")}`);
            const all = [...scripts].sort((a, b) => b[1][1] - a[1][1]), count = all.reduce((n, [, [c]]) => n + c, 0), of = Math.max(1, pictures);
            log(`[measure] ${inSlow ? "a slow picture" : "a picture"} every ${(shown / of).toFixed(0)} ms; the scripts ask the plugins ${(count / of).toFixed(0)} times in it, ${(asked / of).toFixed(1)} ms; the most: ${all.slice(0, TOP).map(([name, [n, ms]]) => `${name} ${(n / of).toFixed(1)}x ${(ms / of).toFixed(2)} ms`).join(", ")}`);
        },
        /// another game: what is measured now is thrown away
        stop() { if (left > 0) { left = 0; union.measure(false); } next = null; }
    };
}

module.exports = { createMeasure, functionNames };
