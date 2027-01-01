// What a frame of the plugins costs, for the log: how many instructions of x86 they run, how many functions of the engine they ask (each one is
// answered by JavaScript) and which of them take most. One line for a while in which the game goes on, and one for a while with a fight; only with
// an app that can measure (union.version 7).
"use strict";

const FRAMES = 60, PAUSE = 60000, FIRST = 20000, TOP = 8, MOST = 30;      // frames in a line; ms between two lines; ms before the first; lines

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
    let left = 0, lines = 0, next = null, begin = 0, spent = 0, inFight = false, toldFight = -PAUSE;
    return {
        /// before and after a frame of the plugins
        before() {
            if (!able || lines >= MOST) return;
            const now = clock();
            if (next === null) next = now + FIRST;
            if (left === 0 && (now >= next || fights() && now - toldFight >= PAUSE && now >= next - PAUSE + FIRST)) {
                left = FRAMES; spent = 0; inFight = fights();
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
        },
        /// another game: what is measured now is thrown away
        stop() { if (left > 0) { left = 0; union.measure(false); } next = null; }
    };
}

module.exports = { createMeasure, functionNames };
