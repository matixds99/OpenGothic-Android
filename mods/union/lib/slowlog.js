// For the log: which place of the game (places.wrap) took long, with what the game itself did there, and when QuickJS has cleaned the memory of the
// mods. The line [frames] of the game only says how long the scripts of the mods took in the longest frame.
"use strict";

const SLOW = 8, EACH = 4, LINES = 60, CLEANED = 40;     // ms, lines for a place, lines at all, lines for the memory

/// told(name, self, args, ms) after each place that a function of the mod is at
function createSlowLog({ log = () => { } } = {}) {
    const lines = new Map();
    let all = 0;
    return function told(name, self, args, ms) {
        if (ms < SLOW || all >= LINES) return;
        const n = lines.get(name) || 0;
        if (n >= EACH) return;
        lines.set(name, n + 1); ++all;
        const words = args.filter(a => typeof a === "string" && a !== "").slice(0, 2).join(", "), who = self ? ` of ${self.name || self.instance} (${self.id})` : "";
        log(`[slow] ${name}${who}${words === "" ? "" : ` (${words})`} took ${Math.round(ms)} ms`);
    };
}

/// an object that only the cleaning takes away tells that there was one. `Registry`: FinalizationRegistry, or undefined. The caller keeps the result:
/// the cleaning would take the registry too. null without a registry
function watchMemory({ Registry, clock = () => Date.now(), log = () => { } }) {
    if (typeof Registry !== "function") return null;
    let lines = 0, last = clock();
    const registry = new Registry(() => {
        const now = clock();
        if (++lines <= CLEANED) { log(`[memory] the memory of the mods has been cleaned, ${Math.round((now - last) / 1000)} s after the last time`); put(); }
        last = now;
    });
    function put() { const o = {}; o.self = o; registry.register(o, 0); }
    put();
    return registry;
}

module.exports = { createSlowLog, watchMemory };
