// The places of the original engine that OpenGothic runs too. A plugin hooks a function of the engine at its begin; when the game does
// the same thing at its own place (a function of the scripts that the original answers with that function of the engine, or an event of
// the game), the function is called in the process of the plugins: the hooks of all the plugins run as on a PC, and the original, which
// they call in the end, gives what the game has done. Nothing here knows a plugin or a modification: a new place is a line of CALLS
// (and its address in tools/union/hook_sites.py).
"use strict";

const SITES = require("./sites.js");

/// How the game reaches a function of the engine:
///  external  the function of the scripts (scripts.watch); `self` is the place of the object among its arguments, `args` the arguments
///            of the engine in their order: "npc:N" the character at the place N, "int:N" the number there, "=V" the number V
///  event     an event of the game (see `events` below)
/// `result`: what it gives back, "int" or "bool"
const CALLS = [
    { name: "oCNpc::GetAttitude", external: "Npc_GetAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::GetPermAttitude", external: "Npc_GetPermAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::IsDead", external: "Npc_IsDead", self: 0, args: [], result: "bool" },
    { name: "oCNpc::CanSee", external: "Npc_CanSeeNpc", self: 0, args: ["npc:1", "=0"], result: "bool" },
    { name: "oCNpc::GetTalentSkill", external: "Npc_GetTalentSkill", self: 0, args: ["int:1"], result: "int" },
    { name: "oCNpc::GetTrueGuild", external: "Npc_GetTrueGuild", self: 0, args: [], result: "int" },
    { name: "oCGame::OpenLoadscreen", event: "game:loading" },
];

/// `answers`: what the module answers for a function of the engine (address -> {how, fn}), the original of a hook when the game has
/// not just done it. `watch(name, fn)` is scripts.watch, false without it. `guarded(place, value, fn)`: a place that fails is off
function createHooks({ union, gothic, objects, views, makeText, answers, watch, guarded, log }) {
    const { functions, fields } = SITES[gothic] || { functions: {}, fields: {} };
    const sites = CALLS.filter(c => functions[c.name] !== undefined)
        .map(c => ({ ...c, address: functions[c.name][0], places: functions[c.name][1], on: false, used: 0 }));
    const byName = new Map(sites.map(s => [s.name, s]));
    // the call of the game that runs now in the process of the plugins: the original gives its result for the same arguments
    let pending = null;
    let picture = "";                                        // of the loading that runs now

    /// before the plugins: their hooks call these answers as the original
    function define() {
        for (const s of sites) {
            const before = answers.get(s.address);
            const own = s.name === "oCGame::OpenLoadscreen" ? openLoadscreen : null;
            union.define(s.address, before ? before.how : { args: s.places }, (...a) => {
                if (pending !== null && pending.address === s.address && pending.values.length === a.length && pending.values.every((v, i) => v === (a[i] >>> 0)))
                    return pending.result;
                if (own !== null) return own(...a);
                return before ? before.fn(...a) : 0;
            });
        }
    }

    /// oCGame::OpenLoadscreen(gameStart, world) of the original: the window of the loading with its picture
    function openLoadscreen(self) {
        if (fields.oCGame_load_screen === undefined || self === 0) return 0;
        union.u32(self + fields.oCGame_load_screen, views.make(picture || "LOADING.TGA"));
        return 0;
    }

    /// The places that a plugin has hooked now: the game asks them. Again after every change of the code of the plugins
    function refresh() {
        for (const s of sites) {
            const hooked = union.isPatched(s.address, 5);
            if (hooked === s.on) continue;
            if (s.external !== undefined && !watch(s.external, hooked ? (args, result) => fromScripts(s, args, result) : null)) continue;
            s.on = hooked;
            if (hooked) log(`the hook of ${s.name} runs when the game ${s.external ? `calls ${s.external}` : "opens the loading screen"}`);
        }
    }

    const isCharacter = c => c !== null && typeof c === "object" && c.valid !== false;

    /// a function of the scripts has run: the same function of the engine with the hooks of the plugins
    function fromScripts(s, args, result) {
        if (!s.on || !isCharacter(args[s.self])) return undefined;
        return guarded(s.name, undefined, () => {
            const painted = [];
            const paint = c => { const p = objects.paint(c, false); painted.push(p); return p; };
            const self = paint(args[s.self]);
            const values = s.args.map(a => {
                if (a[0] === "=") return Number(a.slice(1)) >>> 0;
                const [kind, at] = a.split(":"), v = args[Number(at)];
                return kind === "npc" ? (isCharacter(v) ? paint(v) : 0) : (v | 0) >>> 0;
            });
            const native = s.result === "bool" ? (result ? 1 : 0) : result | 0;
            const before = pending;
            pending = { address: s.address, values: [self, ...values], result: native >>> 0 };
            let r;
            try {
                r = union.call(s.address, self, ...values);
            } finally {
                pending = before;
            }
            // what a hook has changed in the characters goes to the game
            for (const p of painted) objects.collectOf(p);
            ++s.used;
            const value = s.result === "bool" ? (r !== 0 ? 1 : 0) : r | 0;
            return value === native ? undefined : value;
        });
    }

    /// game:loading {world, gameStart, picture}: the hooks of oCGame::OpenLoadscreen may put another picture into the window
    function loading(e) {
        const s = byName.get("oCGame::OpenLoadscreen");
        if (s === undefined || !s.on || fields.oCGame_load_screen === undefined) return;
        guarded(s.name, null, () => {
            const game = objects.gamePtr();
            if (game === 0) return;
            // the world is given as a value: the function lets its copy go itself
            const text = union.alloc(32);
            makeText(text, String(e.world || ""));
            picture = String(e.picture || "");
            union.u32(game + fields.oCGame_load_screen, 0);
            try {
                union.call(s.address, game, e.gameStart ? 1 : 0, ...union.ints(text, 5));
            } finally {
                union.free(text);
                picture = "";
            }
            ++s.used;
            const view = union.u32(game + fields.oCGame_load_screen);
            const back = view === 0 ? "" : views.backOf(view);
            if (back !== "" && back !== String(e.picture || "").toUpperCase()) {
                log(`the picture of the loading of ${e.world} from the hooks of oCGame::OpenLoadscreen: ${back}`);
                e.picture = back;
            }
        });
    }

    /// a change of the code of a plugin at a place that the game asks
    const isServed = ([address, size]) => sites.some(s => s.on && address < s.address + 5 && address + size > s.address);

    /// the process of the plugins has stopped: the game does not ask any more
    function stop() {
        for (const s of sites) {
            if (s.on && s.external !== undefined) watch(s.external, null);
            s.on = false;
        }
    }

    return {
        define, refresh, stop, isServed, loading,
        /// {name, on, used} of every place
        list: () => sites.map(({ name, on, used, external, event }) => ({ name, on, used, by: external || event })),
        nameOf: address => { const s = sites.find(x => x.address === address); return s === undefined ? null : s.name; }
    };
}

exports.createHooks = createHooks;
exports.CALLS = CALLS;
