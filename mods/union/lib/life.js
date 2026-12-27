// The life of the characters: the places of the game where a character does what its state says (the loop of its routine), is stopped by a
// hit, where a dead body goes away and where the music learns of a danger. The original does each of them for whole lists of objects of its
// own (the event manager, the spawn manager, the state machine); here the game gives one character, and these objects are made for it just
// before the hooks run. Nothing here knows a plugin or a modification.
//
// A place is a line of CALLS in lib/hooks.js with `life: true`, and here:
//  self(ptr, args)   the object of the function
//  says              what the functions of the engine answer while the hooks run {name: value or fn(...)}
//  signs             a hook that calls one of them for the character does the work of the place itself: the game does it then
//  script(args)      the function of the scripts that is the work of the place: the hooks call it with zCParser::CallFunc
//  within(args, fn)  around the hooks
//  gives(ran, done, args, r)  the result for the game: whether the hooks have let it work, what the work gave, what the hook gave
"use strict";

const BEGIN = -1, LOOP = 0, END = 1;                         // oCNpc_States: the phases of a state
const STATE = { index: 0x1C, loop: 0x20, end: 0x24, timed: 0x28, phase: 0x30, valid: 0x34, next: 0x70 }; // the same places in both games
const FAR = 1e6;                                             // cm
const HOLD = 300, FREE = 1000, LONGEST = 2000, STARVED = 2000; // ms
const SURE = 3;

function createLife({ union, objects, layouts = {}, functions, answers, symbols = null, textOf = () => "", makeText = () => { }, setText = makeText }) {
    const u32 = union.u32, bits = new DataView(new ArrayBuffer(4));
    const floatBits = v => { bits.setFloat32(0, v); return bits.getUint32(0); };
    let now = null;                                          // the place whose hooks run {place, ptr, run}
    const kept = new Map();
    const keep = (name, size) => { if (!kept.has(name)) kept.set(name, union.alloc(size)); return kept.get(name); };

    // --- the loop of a state. New Balance calls it only every 900 ms in most of the daily routines (its scripts say how often in a value of
    // the character), so each chance in a loop (a word, a gesture) comes as often as on a PC. A hook that has not let the loop run is not
    // asked for HOLD ms; one that has let it run SURE times one after the other is not asked for FREE ms (the time is counted all the same).
    // Not two times: the hook of New Balance calls the loop twice, the second call begins to count the time again
    const rhythms = new Map();                               // a character -> {fn, asked, wait, runs, held}
    const keyOf = c => c.serial === undefined ? c.id : c.serial;
    /// what the game may do without the hooks: 0 the loop does not run now, undefined the game runs it, null ask the hooks
    function rhythm(c, [phase, time, fn], busy) {
        if (phase === BEGIN) return null;
        const r = rhythms.get(keyOf(c));
        if (r === undefined || r.fn !== fn) return busy ? undefined : null;
        const past = time - r.asked;
        if (past < 0) { rhythms.delete(keyOf(c)); return null; }
        if (past < r.wait) return r.held ? 0 : undefined;
        if (busy) return r.held && past < STARVED ? 0 : undefined;
        return null;
    }
    function elapsed(c, [phase, time, fn]) {
        const r = rhythms.get(keyOf(c));
        return phase === BEGIN || r === undefined || r.fn !== fn ? 0 : Math.max(0, Math.min(LONGEST, time - r.asked));
    }
    function asked(c, [phase, time, fn], ran) {
        if (rhythms.size > 500) rhythms.clear();
        const key = keyOf(c), before = rhythms.get(key);
        if (phase === BEGIN) { rhythms.delete(key); return; }
        const runs = !ran ? 0 : before !== undefined && before.fn === fn && !before.held ? before.runs + 1 : 1;
        rhythms.set(key, { fn, asked: time, held: !ran, runs, wait: !ran ? HOLD : runs >= SURE ? FREE : 0 });
    }

    const PLACES = {
        "oCNpc_States::DoAIState": {
            self(ptr, [phase, , fn]) {
                const at = objects.statesOf(ptr);
                if (at === 0) return 0;
                if (phase === BEGIN) u32(at + STATE.index, fn); else u32(at + STATE.loop, fn);
                u32(at + STATE.end, 0); u32(at + STATE.timed, 0); u32(at + STATE.next, 0);
                u32(at + STATE.phase, phase >>> 0); u32(at + STATE.valid, 1);
                return at;
            },
            says: { "oCNpc::IsScriptStateAIEnabled": 1, "zCEventManager::IsEmpty": 1 },
            script: args => args[2],
            within: (c, args, fn) => objects.frameOf(elapsed(c, args), fn),
            gives(ran, done, args, r, c, at) {
                asked(c, args, ran);
                if (args[0] === BEGIN) return 0;
                return ran ? done : (u32(at + STATE.phase) | 0) === END ? 1 : 0;
            }
        },
        // the hook of a plugin does the whole work of the original with its own calls, or leaves at once: RbtReset is a part of that work
        "oCNpc::Interrupt": { self: ptr => ptr, signs: ["oCNpc::RbtReset"], gives: (ran, done) => done },
        "oCAIHuman::GetEnemyThreat": {
            self: ptr => objects.humanOf(ptr),
            says: { "oCNpc::IsConditionValid": 1, "zCVob::GetSectorNameVobIsIn": (args) => { if (args[1] === "") return 0; const p = keep("room", 0x20); if (!kept.has("room text")) { makeText(p, args[1]); kept.set("room text", p); } else setText(p, args[1]); return p; } },
            gives: (ran, done, args, r) => r >= 0 && r <= 2 ? r : args[0]
        },
        // a list of the spawn manager with this one body, far away from the hero and with nothing that keeps it: does a hook keep it?
        "oCSpawnManager::CheckInsertNpc": {
            self(ptr, args, c) {
                const manager = keep("manager", 0x40), list = keep("list", 0x10), node = keep("node", 0x20);
                u32(list, node); u32(manager, list); u32(manager + 4, 1); u32(manager + 8, 1); u32(manager + 0xC, 1);
                u32(node, ptr); for (const at of [4, 8, 0xC, 0x10]) u32(node + at, 0);
                [(c.x || 0) + FAR, c.y || 0, c.z || 0].forEach((v, i) => u32(manager + 0x10 + i * 4, floatBits(v)));
                u32(manager + 0x1C, 0);
                return manager;
            },
            says: { "oCSpawnManager::CanDeadNpcBeRemoved": 1 },
            signs: ["oCSpawnManager::DeleteNpc"],
            gives: ran => ran ? 1 : 0
        }
    };

    /// the functions that answer otherwise while the hooks of a place run, after the answers of the module and of the places
    /// (`given`: address -> {how, fn}, the ones of lib/hooks.js)
    function define(given = new Map()) {
        const names = new Set(Object.values(PLACES).flatMap(p => [...Object.keys(p.says || {}), ...(p.signs || [])]));
        for (const name of names) {
            const f = functions[name];
            if (f === undefined) continue;
            const before = given.get(f[0]) || answers.get(f[0]);
            union.define(f[0], before ? before.how : { args: f[1] }, (...a) => {
                if (now !== null) {
                    const p = now.place, value = p.says && p.says[name];
                    if (value !== undefined) return typeof value === "function" ? value(now.args, ...a) : value;
                    if (p.signs && p.signs.includes(name) && a.some(v => v >>> 0 === now.ptr)) { now.run(); return 0; }
                }
                return before ? before.fn(...a) : 0;
            });
        }
    }

    /// the hooks of the place run in `call`; `run` is the work of the game
    function around(name, c, ptr, args, run, call) {
        const place = PLACES[name], outer = now;
        now = { place, ptr, args, run };
        // while the game works its scripts have the answers of every day
        const inner = () => { const waits = now; now = null; try { return run(); } finally { now = waits; } };
        now.run = inner;
        try {
            const all = place.script === undefined || symbols === null ? call : () => symbols.instead(place.script(args), inner, call);
            return place.within === undefined ? all() : place.within(c, args, all);
        } finally { now = outer; }
    }

    return {
        define, around, rhythm,
        has: name => PLACES[name] !== undefined,
        self: (name, c, ptr, args) => PLACES[name].self(ptr, args, c),
        gives: (name, ran, done, args, r, c, at) => PLACES[name].gives(ran, done, args, r, c, at)
    };
}

exports.createLife = createLife;
