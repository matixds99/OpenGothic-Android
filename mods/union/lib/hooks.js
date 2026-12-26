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
///  place     the place in the game that does what the function does (places.wrap, common/scripting/engineplace.h): the game does its
///            work only when the hooks call the original; `args` as above, "item:N" an item. The numbers that the hooks give to the
///            original go to the game (a hook of ChangeAttribute changes the value)
///  event     an event of the game (see `events` below)
/// `result`: what it gives back, "int", "bool" or "void". `question`: it only answers (the game asks it many times in a frame): the same
/// question in the same frame gets the same answer without the plugins, and after QUESTIONS of them in a frame the game answers itself
const CALLS = [
    { name: "oCNpc::GetAttitude", external: "Npc_GetAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::GetPermAttitude", external: "Npc_GetPermAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::IsDead", external: "Npc_IsDead", self: 0, args: [], result: "bool" },
    { name: "oCNpc::CanSee", external: "Npc_CanSeeNpc", self: 0, args: ["npc:1", "=0"], result: "bool" },
    { name: "oCNpc::GetTalentSkill", external: "Npc_GetTalentSkill", self: 0, args: ["int:1"], result: "int" },
    { name: "oCNpc::GetTrueGuild", external: "Npc_GetTrueGuild", self: 0, args: [], result: "int" },
    { name: "oCNpc::EquipItem", place: "oCNpc::EquipItem", args: ["item:0"], result: "void" },
    { name: "oCNpc::CanUse", place: "oCNpc::CanUse", args: ["item:0"], result: "bool" },
    { name: "oCNpc::AssessEnemy_S", place: "oCNpc::AssessEnemy_S", args: ["npc:0"], result: "bool" },
    { name: "oCNpc::Equip", place: "oCNpc::Equip", args: ["item:0"], result: "void" },
    { name: "oCNpc::EquipArmor", place: "oCNpc::EquipArmor", args: ["item:0"], result: "void" },
    { name: "oCNpc::EquipWeapon", place: "oCNpc::EquipWeapon", args: ["item:0"], result: "void" },
    { name: "oCNpc::EquipFarWeapon", place: "oCNpc::EquipFarWeapon", args: ["item:0"], result: "void" },
    { name: "oCNpc::UnequipItem", place: "oCNpc::UnequipItem", args: ["item:0"], result: "void" },
    { name: "oCNpc::AddItemEffects", place: "oCNpc::AddItemEffects", args: ["item:0"], result: "void" },
    { name: "oCNpc::RemoveItemEffects", place: "oCNpc::RemoveItemEffects", args: ["item:0"], result: "void" },
    { name: "oCNpc::ChangeAttribute", place: "oCNpc::ChangeAttribute", args: ["int:0", "int:1"], result: "void" },
    { name: "oCNpc::IsHostile", place: "oCNpc::IsHostile", args: ["npc:0"], result: "bool", question: true },
    { name: "oCNpc::CanSense", place: "oCNpc::CanSense", args: ["npc:0"], result: "int", question: true },
    { name: "oCNpc::FreeLineOfSight", place: "oCNpc::FreeLineOfSight", args: ["npc:0"], result: "bool", question: true },
    { name: "oCNpc::IsMonster", place: "oCNpc::IsMonster", args: [], result: "bool", question: true },
    { name: "oCNpc::CanDrawWeapon", place: "oCNpc::CanDrawWeapon", args: [], result: "bool" },
    { name: "oCNpc::DoDie", place: "oCNpc::DoDie", args: ["npc:0"], result: "void" },
    { name: "oCNpc::DoTakeVob", place: "oCNpc::DoTakeVob", args: ["item:0"], result: "bool" },
    { name: "oCGame::OpenLoadscreen", event: "game:loading" },
];

/// `answers`: what the module answers for a function of the engine (address -> {how, fn}), the original of a hook when the game has
/// not just done it. `watch(name, fn)` is scripts.watch, `wrap(name, fn)` places.wrap, false without them (an older APK).
/// `guarded(place, value, fn)`: a place that fails is off
function createHooks({ union, gothic, objects, views, makeText, answers, watch, wrap = () => false, guarded, log }) {
    const { functions, fields } = SITES[gothic] || { functions: {}, fields: {} };
    const sites = CALLS.filter(c => functions[c.name] !== undefined)
        .map(c => ({ ...c, address: functions[c.name][0], places: functions[c.name][1], on: false, used: 0 }));
    const byName = new Map(sites.map(s => [s.name, s]));
    // the call of the game that runs now in the process of the plugins: the original gives its result for the same arguments, `result`
    // when the game has done it already, `run(numbers)` when the game does it now (a place: the numbers may be others)
    let pending = null;
    // The places whose work the game does now. What the game calls there goes to the hooks too, as in the original (EquipItem calls
    // EquipArmor and AddItemEffects), but not the same place again
    const running = new Set();
    const DEEPEST = 8;
    const QUESTIONS = 120;                                  // in a frame, for each place
    const answered = new Map();                              // a question of this frame -> the answer
    let picture = "";                                        // of the loading that runs now

    /// before the plugins: their hooks call these answers as the original
    function define() {
        for (const s of sites) {
            const before = answers.get(s.address);
            const own = s.name === "oCGame::OpenLoadscreen" ? openLoadscreen : null;
            union.define(s.address, before ? before.how : { args: s.places }, (...a) => {
                if (pending !== null && pending.address === s.address && pending.values.length === a.length && pending.matches(a)) {
                    if (pending.run !== undefined && !pending.ran) { pending.ran = true; pending.result = pending.run(a) >>> 0; }
                    return pending.result;
                }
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
            if (s.place !== undefined && !wrap(s.place, hooked ? (self, args, original) => fromPlace(s, self, args, original) : null)) continue;
            s.on = hooked;
            if (hooked) log(`the hook of ${s.name} runs when the game ${s.external ? `calls ${s.external}` : s.place ? "does the same" : "opens the loading screen"}`);
        }
    }

    const isCharacter = c => c !== null && typeof c === "object" && c.valid !== false;

    /// the original of a call: the same arguments
    const same = values => a => values.every((v, i) => v === (a[i] >>> 0));

    /// a function of the scripts has run: the same function of the engine with the hooks of the plugins
    function fromScripts(s, args, result) {
        if (!s.on || running.has(s) || running.size >= DEEPEST || !isCharacter(args[s.self])) return undefined;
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
            const before = pending, all = [self, ...values];
            pending = { address: s.address, values: all, matches: same(all), result: native >>> 0 };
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

    /// the game is at a place: the same function of the engine with the hooks of the plugins. The game does its work when they call the
    /// original (`original()` of the place); a hook that does not call it keeps the game from doing it, and its result is given
    function fromPlace(s, self, args, original) {
        if (!s.on || running.has(s) || running.size >= DEEPEST || !isCharacter(self)) return undefined;
        let question = null;
        if (s.question) {
            const who = c => isCharacter(c) ? (c.serial === undefined ? c.id : c.serial) : "-";
            question = `${s.address} ${who(self)} ${s.args.map(a => who(args[Number(a.split(":")[1])])).join(" ")}`;
            const known = answered.get(question);
            if (known !== undefined) return known;
            if (s.asked >= QUESTIONS) return undefined;
            s.asked = (s.asked || 0) + 1;
        }
        const r = askPlace(s, self, args, original);
        if (question !== null && r !== undefined) answered.set(question, r);
        return r;
    }

    function askPlace(s, self, args, original) {
        return guarded(s.name, undefined, () => {
            const painted = [], characters = [];
            const paint = c => { const p = objects.paint(c, false); painted.push(p); characters.push(c); return p; };
            const selfPtr = paint(self);
            const kinds = s.args.map(a => a.split(":"));
            const values = kinds.map(([kind, at]) => {
                const v = args[Number(at)];
                if (kind === "npc") return isCharacter(v) ? paint(v) : 0;
                if (kind === "item") return v !== null && typeof v === "object" ? objects.itemObject(v, `npc ${self.id}`) : 0;
                return (v | 0) >>> 0;
            });
            const all = [selfPtr, ...values];
            // the original of the place: the same character and objects, the numbers may be others
            const matches = a => a[0] >>> 0 === selfPtr && kinds.every(([kind], i) => kind === "int" || all[i + 1] === (a[i + 1] >>> 0));
            const run = a => {
                // what the hooks have done before goes to the game, and what the game has done comes back for the rest of them
                for (const p of painted) objects.collectOf(p);
                const given = Array.from(args);
                kinds.forEach(([kind, at], i) => { if (kind === "int") given[Number(at)] = a[i + 1] | 0; });
                running.add(s);
                try {
                    return original(given) | 0;
                } finally {
                    running.delete(s);
                    for (const c of characters) if (isCharacter(c)) (objects.repaint || objects.paint)(c, false);
                }
            };
            const call = { address: s.address, values: all, matches, ran: false, result: 0, run };
            const before = pending;
            pending = call;
            let r;
            try {
                r = union.call(s.address, selfPtr, ...values);
            } finally {
                pending = before;
            }
            for (const p of painted) objects.collectOf(p);
            ++s.used;
            if (s.result === "void") return call.ran ? call.result | 0 : 0;
            return s.result === "bool" ? (r !== 0 ? 1 : 0) : r | 0;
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
                // gameStart is 0: the original gives 1 only at the start of the program, before the menu, and a hook may do nothing
                // then (UNION_ABI of New Balance). The loadings of OpenGothic are all in the game: a new game, a savegame, another world
                union.call(s.address, game, 0, ...union.ints(text, 5));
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
            if (s.on && s.place !== undefined) wrap(s.place, null);
            s.on = false;
        }
    }

    /// a new frame: the questions are asked again
    function nextFrame() {
        answered.clear();
        for (const s of sites) s.asked = 0;
    }

    return {
        define, refresh, stop, isServed, loading, nextFrame,
        /// {name, on, used} of every place
        list: () => sites.map(({ name, on, used, external, event }) => ({ name, on, used, by: external || event })),
        nameOf: address => { const s = sites.find(x => x.address === address); return s === undefined ? null : s.name; }
    };
}

exports.createHooks = createHooks;
exports.CALLS = CALLS;
