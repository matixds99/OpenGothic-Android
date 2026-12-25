// A pretended game with a hero, two more characters and some things, for union_run: enough for the plugins to look around.
"use strict";

globalThis.things = {
    ITMW_SWORD: { name: "Miecz", description: "Miecz", category: 2, flags: 1 << 14, useFunction: "", instanceId: 501, value: 100 },
    ITFO_APPLE: { name: "Jabłko", description: "Jabłko", category: 32, flags: 1 << 21, useFunction: "USE_APPLE", instanceId: 502, value: 8 },
    ITMI_GOLD: { name: "Złoto", description: "Złoto", category: 1, flags: 1 << 21, useFunction: "", instanceId: 503, value: 1 },
    ITWR_LETTER: { name: "List", description: "Stary list", category: 64, flags: 1 << 12, useFunction: "USE_LETTER", instanceId: 504, value: 0 }
};
globalThis.purses = { 0: { ITMW_SWORD: 1, ITFO_APPLE: 5, ITMI_GOLD: 120, ITWR_LETTER: 1 }, 7: { ITMI_GOLD: 30, ITFO_APPLE: 2 } };
const bagOf = id => Object.entries(purses[id] || {}).map(([instance, count]) => ({ instance, count, gold: instance === "ITMI_GOLD", equipped: false, ...things[instance] }));

function someone(id, extra) {
    const vars = {};
    return Object.assign({
        id, instance: `NPC_${id}`, instanceId: 300 + id, name: `Ktoś ${id}`, isPlayer: false, valid: true, dead: false, unconscious: false, talking: false, puppet: false, level: 5, guild: 2, npcType: 0,
        health: 90, maxHealth: 100, mana: 10, maxMana: 20, strength: 40, dexterity: 30, experience: 500, experienceNext: 1000, learningPoints: 3, weaponState: 0, weaponItem: "", rangedItem: "", armor: "",
        x: 100 * id, y: 0, z: 50 * id, rotation: 90, target: null, state: "ZS_STAND", protection: [0, 5, 5, 0, 0, 0, 5, 0], damageType: 4, bodyEmpty: false, overlays: [], torch: false, ammo: null,
        attitude: () => 2, permAttitude: () => 2, guildAttitude: () => 2, aiVar: i => vars[i] || 0, setAiVar: (i, v) => { vars[i] = v; }, flags: () => 0, setFlags() { }, talent: () => 1,
        setHealth(v) { this.health = v; }, setMana(v) { this.mana = v; }, itemCount: i => (purses[id] || {})[i] || 0, hasItem: i => ((purses[id] || {})[i] || 0) > 0, addOverlay() { return true; }, removeOverlay() { },
        addItem(i, n) { purses[id][i] = (purses[id][i] || 0) + n; }, removeItem(i, n) { purses[id][i] -= n; }, play: () => true, animation: () => []
    }, extra);
}
globalThis.player = someone(0, { isPlayer: true, name: "Bezimienny", instance: "PC_HERO", guild: 0, x: 1200, y: 34, z: -560 });
globalThis.others = [someone(7), someone(8, { dead: true, health: 0 })];
globalThis.npcs = { nearby: () => others, byId: id => others.find(o => o.id === id) || null, find: () => null, count: () => others.length };
globalThis.looksAt = { kind: "npc", npc: others[0], down: false, empty: false, name: others[0].name };
globalThis.focus = { get: () => looksAt, items: own => bagOf(own ? 0 : 7), loot: () => null, unlock: () => false, keyUsed: () => false };
const symbols = { PC_HERO: 300, AIV_PARTYMEMBER: 15, ITMI_GOLD: 503 };
globalThis.world = { isPaused: () => false, name: () => "TEST.ZEN", time: () => ({ day: 3, hour: 14, minute: 25 }), symbol: n => n in symbols ? { index: symbols[n], value: symbols[n] } : null };
globalThis.pictureNow = [];
globalThis.screen = { size: () => ({ width: 2400, height: 1080, gap: null }), textSize: t => ({ width: t.length * 55, height: 230 }), hasImage: () => false, preload() { }, print() { }, draw: i => { globalThis.pictureNow = i; } };
globalThis.input = { isDown: () => false };
globalThis.effects = { particles: () => true, add: () => 0, move: () => false, remove: () => false, sound() { } };
globalThis.items = { nearby: () => [], corpses: () => [], removeTorches: () => 0 };
globalThis.hud = { configure() { }, refreshLabels() { } };
globalThis.touch = { fastForward() { }, speed: () => 1, toggleSpeed() { }, buttons() { } };
globalThis.sessionNow = { number: 1, loaded: false };
globalThis.savegame = { get: (k, d) => d, set: () => true, age: () => 0, quickLoad() { }, game: () => sessionNow };
// the functions of the scripts that the plugins define: callScripts() calls each of them once with something for every argument
globalThis.answers = {};
// a variable for every name that is asked, a number; `scriptCalls` are the functions that a plugin has called
const table = [], byName = new Map();
globalThis.scriptCalls = [];
function symbolOf(key) {
    if (typeof key === "number") return table[key - 1000] || null;
    const name = key.toUpperCase();
    if (!byName.has(name)) {
        const func = /^(DIA_|B_|C_|G_)/.test(name), who = ["SELF", "OTHER", "HERO", "VICTIM"].includes(name);
        const s = { index: 1000 + table.length, name, type: func ? 5 : who ? 7 : /_S$|^TXT/.test(name) ? 3 : 2, count: func || who ? 0 : 1, flags: who ? 1 : 0, address: func ? 77 : 0, offset: 0, result: 0 };
        byName.set(name, s);
        table.push(s);
    }
    return byName.get(name);
}
// who SELF, OTHER and VICTIM are: the function of a plugin has to leave them as they were
const lost = globalThis.lost = [], people = { HERO: player }, ROLES = ["SELF", "OTHER", "VICTIM"];
const nameOf = c => c === null || c === undefined ? "nobody" : c.name;
globalThis.scripts = {
    define(name, fn, types) { answers[name] = { fn, types }; },
    symbol: symbolOf, text: () => "",
    instance(i, c) {
        const n = symbolOf(i).name;
        if (c === undefined) return n in people ? people[n] : others[0];
        people[n] = c;
        return true;
    },
    call(i) { scriptCalls.push(symbolOf(i).name); return 0; }
};
globalThis.timeOf = (name, n) => { const { fn, types } = answers[name], a = types.map(t => t === 7 ? others[0] : t === 3 ? "ITMI_GOLD" : 1), t = Date.now(); for (let i = 0; i < n; ++i) fn(...a); return `${name} ${(Date.now() - t) / n} ms`; };
/// the same for somebody who has died alone: there is no OTHER
globalThis.callForDead = names => {
    const who = others[0], alive = who.health;
    who.health = 0; who.dead = true;
    const out = names.map(name => {
        people.SELF = who; people.OTHER = null; people.VICTIM = null;
        const { fn, types } = answers[name], r = fn(...types.map((t, i) => t === 7 ? types.indexOf(7) === i && types.lastIndexOf(7) !== i ? null : who : t === 3 ? "ITMI_GOLD" : 1));
        return `${name} ${r}, SELF is ${nameOf(people.SELF)}, OTHER is ${nameOf(people.OTHER)}`;
    });
    who.health = alive; who.dead = false;
    return out.join("\n");
};
globalThis.callScripts = () => Object.entries(answers).filter(([n]) => !/DEBUG|TESTFUNC/.test(n)).map(([name, { fn, types }]) => {
    people.SELF = others[0]; people.OTHER = player; people.VICTIM = null;
    const r = fn(...types.map(t => t === 7 ? others[0] : t === 3 ? "ITMI_GOLD" : 1)), was = [others[0], player, null];
    ROLES.forEach((n, i) => { if (people[n] !== was[i]) lost.push(`LOST ${name}: ${n} was ${nameOf(was[i])}, is ${nameOf(people[n])}`); });
    return `${name} ${r === undefined ? "FAILS" : JSON.stringify(typeof r === "object" && r !== null ? r.name : r)}`;
}).concat(lost.splice(0)).join("\n");
