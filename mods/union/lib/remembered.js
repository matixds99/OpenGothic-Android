// What a plugin keeps with a character goes into the savegame. A plugin may have a class of its own for the characters with more fields than the
// one of the engine (New Balance: 400 numbers, the learning points of a boss, may he use his special attacks, a poison...). On a PC the engine
// calls its functions Archive and Unarchive when a world is written and read. OpenGothic writes the savegames itself and does not know these
// fields: after every savegame and every way back into a world they were gone. Here both functions are called with an archiver of this file,
// what they write is kept in `savegame` of the mod. Nothing here knows the names or the places of the fields.
"use strict";

const NEAR = 300;                                            // cm: a character stands where it was when the game was written
const ROOM = 160 * 1024;                                     // characters: the savegame of a mod has 256 KB for everything
const HERO = "people hero", SIZES = "people sizes", WORLD = name => `people ${String(name).toUpperCase().replace(/^.*[\\/]/, "")}`;
// zCArchiver: the places in the table of its virtual functions, all are __fastcall with the name of the field in EDX
const WRITE = { int: 4, byte: 5, word: 6, float: 7, bool: 8, text: 9, raw: 12, rawFloat: 13 };
const READ = { int: [23, 24], byte: [25, 26], word: [27, 28], float: [29, 30], bool: [31, 32], text: [-1, 34], raw: [-1, 41], rawFloat: [-1, 42] };
const IN_SAVEGAME = 64, ARCHIVE = 4, UNARCHIVE = 8;          // slot; bytes in the table of a character
const SIZE = { byte: 1, bool: 4, word: 2 };

/// numbers that are not as in a new character: "place:value ..." in base 36, "" none
function difference(now, before) {
    const out = [];
    now.forEach((v, i) => { if (v !== (before === undefined ? 0 : before[i] | 0)) out.push(`${i.toString(36)}:${v.toString(36)}`); });
    return out.join(" ");
}
function together(text, before, count) {
    const all = Array.from({ length: count }, (_, i) => before === undefined ? 0 : before[i] | 0);
    for (const p of String(text || "").split(" ")) { const [i, v] = p.split(":"), at = parseInt(i, 36), n = parseInt(v, 36); if (at >= 0 && at < count && Number.isFinite(n)) all[at] = n | 0; }
    return all;
}

/// `archive` of lib/engines.js {vtable, npc: [Archive, Unarchive], others: [address, ...]}, undefined: nothing is kept. `objects` of lib/objects.js,
/// `savegame` of the game, `everyone()` all the characters of the world, `worldName()`, also while it is loaded
function createRemembered({ union, archive, objects, savegame, everyone, worldName, textOf, setText, log = () => { } }) {
    let archiver = 0, off = archive === undefined || savegame === null || !(union.version >= 6), fields = null, inSavegame = 0, template = null;
    let rows = null, rowsOf = "", told = false;
    const waiting = new Map(), fresh = new Set(), given = new Set();   // a character without an object yet -> its data; objects that got theirs back; these characters
    const key = c => c.serial === undefined ? c.id : c.serial;
    const fail = (what, e) => { off = true; log(`what the plugins keep with the characters is not ${what}: ${e.message}`); };
    const instanceOf = c => typeof c.instance === "string" ? c.instance.toUpperCase() : "";

    function define() {
        if (off) return;
        const table = [];
        // another program of the game does not have the table there
        try { for (let i = 0; i <= IN_SAVEGAME; ++i) table.push(union.u32(archive.vtable + i * 4)); } catch (e) { off = true; return; }
        if (table.includes(0)) { off = true; return; }
        archiver = union.alloc(16);
        union.u32(archiver, archive.vtable);
        const slot = i => table[i], name = at => union.str(at);
        const put = (kind, value) => (self, at, ...args) => { if (self === archiver && fields !== null) fields.set(name(at), value(...args)); return 0; };
        const write = (kind, args, value) => union.define(slot(WRITE[kind]), { args, fastcall: true }, put(kind, value));
        for (const kind of ["int", "byte", "word", "float", "bool"]) write(kind, 1, v => v | 0);
        write("text", 1, at => textOf(at));
        const block = (at, size) => size % 4 === 0 && size <= 0x4000 ? union.ints(at, size / 4) : [];
        write("raw", 2, block); write("rawFloat", 2, block);
        const got = at => fields === null ? undefined : fields.get(name(at));
        for (const kind of ["int", "byte", "word", "float", "bool"]) {
            const [give, into] = READ[kind], number = at => { const v = got(at); return typeof v === "number" ? v : 0; };
            union.define(slot(give), { args: 0, fastcall: true, float: kind === "float" }, (self, at) => kind === "float" ? floatOf(number(at)) : number(at));
            union.define(slot(into), { args: 1, fastcall: true }, (self, at, to) => { const s = SIZE[kind]; (s === 1 ? union.u8 : s === 2 ? union.u16 : union.u32)(to, number(at)); return 0; });
        }
        union.define(slot(READ.text[1]), { args: 1, fastcall: true }, (self, at, to) => { const v = got(at); setText(to, typeof v === "string" ? v : ""); return 0; });
        const fill = (self, at, to, size) => { const v = got(at), n = Math.min(size >>> 2, 0x1000); for (let i = 0; i < n; ++i) union.u32(to + i * 4, Array.isArray(v) ? v[i] | 0 : 0); return 0; };
        for (const kind of ["raw", "rawFloat"]) union.define(slot(READ[kind][1]), { args: 2, fastcall: true }, fill);
        union.define(slot(IN_SAVEGAME), { args: 0 }, () => inSavegame);
        // the own part of the engine: OpenGothic has written it
        for (const at of [...archive.npc, ...archive.others]) union.define(at, { args: 1 }, () => 0);
    }
    const bits = new DataView(new ArrayBuffer(4));
    const floatOf = v => { bits.setInt32(0, v); return bits.getFloat32(0); };

    /// has the class of this object something of its own to say
    const own = ptr => { const t = union.u32(ptr), f = t === 0 ? 0 : union.u32(t + ARCHIVE); return f !== 0 && f !== archive.npc[0]; };
    function written(ptr) {
        fields = new Map();
        try { union.call(union.u32(union.u32(ptr) + ARCHIVE), ptr, archiver); return fields; } finally { fields = null; }
    }
    function read(ptr, all, game) {
        fields = all; inSavegame = game ? 1 : 0;
        try { union.call(union.u32(union.u32(ptr) + UNARCHIVE), ptr, archiver); } finally { fields = null; inSavegame = 0; }
    }
    /// a new character of the plugin: only what is different from it is kept
    function base() {
        if (template === null) { const p = objects.newborn(); if (p !== 0 && own(p)) template = written(p); }
        return template;
    }
    /// null: nothing but what a new one has
    function dataOf(ptr) {
        const before = base(), out = {};
        if (before === null || !own(ptr)) return null;
        for (const [name, v] of written(ptr)) {
            const was = before.get(name);
            if (Array.isArray(v)) { const d = difference(v, was); if (d !== "") out[name] = d; }
            else if (v !== was) out[name] = v;
        }
        return Object.keys(out).length === 0 ? null : out;
    }
    /// `later`: the scripts have worked with it already, what they have written stays
    function giveBack(ptr, c, data, later = false) {
        const before = base();
        if (before === null || !own(ptr)) return;
        const now = later ? dataOf(ptr) || {} : {}, all = new Map(before);
        for (const [name, was] of before) {
            if (Array.isArray(was)) all.set(name, together(now[name], together(data[name], was, was.length), was.length));
            else if (name in now || name in data) all.set(name, name in now ? now[name] : data[name]);
        }
        read(ptr, all, false);
        fresh.add(ptr);
        given.add(key(c));
    }

    const game = () => `${savegame.game ? savegame.game().number : 0} ${WORLD(worldName())}`;
    /// the characters of this world as they were written, by their instances
    function load() {
        rows = new Map();
        rowsOf = game();
        for (const r of savegame.get(WORLD(worldName()), null) || []) if (Array.isArray(r)) { if (!rows.has(r[0])) rows.set(r[0], []); rows.get(r[0]).push(r); }
    }
    function take(c, far) {
        const list = rows.get(instanceOf(c)), dead = c.dead === true ? 1 : 0;
        if (list === undefined) return null;
        let best = -1, least = far;
        list.forEach((r, i) => { const d = r[5] !== dead ? NaN : Math.hypot(r[1] - c.x, r[2] - c.y, r[3] - c.z); if (d <= least) { least = d; best = i; } });
        return best < 0 ? null : list.splice(best, 1)[0][4];
    }

    /// a character gets its object
    function born(ptr, c) {
        if (off) return;
        try {
            let data = null;
            if (c.isPlayer === true) data = savegame.get(HERO, null);
            else if (waiting.has(key(c))) { data = waiting.get(key(c)).data; waiting.delete(key(c)); }
            // while the world is read: `rows` is not of this one, or the data of the mods is not here yet
            else if (worldName() !== "" && rowsOf !== game() && savegame.get(WORLD(worldName()), null) !== null) { load(); data = take(c, NEAR); }
            else if (rows !== null && rowsOf === game()) data = take(c, NEAR);
            if (data !== null) giveBack(ptr, c, data);
        } catch (e) { fail("given back", e); }
    }
    /// every frame: the ones that are there with all their values, the plugin may do what it does after a savegame (an effect on the character)
    function frame() {
        if (off || fresh.size === 0) return;
        for (const ptr of fresh) {
            if (!objects.isPainted(ptr)) continue;
            fresh.delete(ptr);
            try { read(ptr, written(ptr), true); } catch (e) { fail("given back", e); return; }
        }
    }
    /// the hero is in the world and the plugins have begun: everyone who was written gets back what is his
    function enter() {
        waiting.clear();
        if (off || worldName() === "") return;
        try {
            load();
            const many = rows.size, all = everyone().filter(c => c.valid !== false && (c.isPlayer === true || rows.has(instanceOf(c))));
            let back = 0;
            const give = (c, data) => { ++back; if (given.has(key(c))) return; const ptr = objects.objectOf(c); if (ptr === undefined) waiting.set(key(c), { c, data }); else giveBack(ptr, c, data, true); };
            const left = new Set(all);
            for (const c of all) if (c.isPlayer === true) { left.delete(c); const data = savegame.get(HERO, null); if (data !== null) give(c, data); }
            for (const far of [NEAR, Infinity]) for (const c of left) { const data = take(c, far); if (data !== null) { left.delete(c); give(c, data); } }
            const there = new Set(objects.everyone().map(([ptr]) => ptr));
            for (const ptr of fresh) if (!there.has(ptr)) fresh.delete(ptr);
            rows = new Map();                                // a creature that comes later is a new one
            given.clear();
            if (many > 0) log(`${back} characters have back what the plugins had written with them`);
        } catch (e) { fail("given back", e); }
    }
    /// before a savegame, and before the hero leaves the world
    function keep() {
        if (off || worldName() === "") return;
        try {
            const list = [], dead = [], start = Date.now(), at = WORLD(worldName());
            const add = (c, data) => (c.dead === true ? dead : list).push([instanceOf(c), ...[c.x, c.y, c.z].map(v => Math.round(v)), data, c.dead === true ? 1 : 0]);
            let hero = null;
            for (const [ptr, c] of objects.everyone()) {
                if (c.valid === false) continue;
                const data = dataOf(ptr);
                if (c.isPlayer === true) hero = data; else if (data !== null) add(c, data);
            }
            for (const { c, data } of waiting.values()) if (c.valid !== false) add(c, data);
            savegame.set(HERO, hero);
            // the dead ones go first when there is no room
            const sizes = savegame.get(SIZES, null) || {}, others = Object.entries(sizes).reduce((n, [k, v]) => k === at ? n : n + v, 0);
            for (const all of [[...list, ...dead], list, []]) {
                const size = JSON.stringify(all).length;
                if (size + others > ROOM || savegame.set(at, all) === false) { log(`the savegame has no room for what the plugins keep with ${all.length} characters`); continue; }
                savegame.set(SIZES, { ...sizes, [at]: size });
                if (!told) { told = true; log(`what the plugins keep with ${all.length} characters is in the savegame: ${size} bytes in ${Date.now() - start} ms`); }
                break;
            }
        } catch (e) { fail("kept", e); }
    }
    /// for the log (lib/deathtalk.js): what is different from a new character, the numbers of the places in base 36
    const about = c => { const ptr = off ? undefined : objects.objectOf(c); return ptr === undefined ? null : dataOf(ptr); };
    return { define, born, frame, enter, keep, about, works: () => !off };
}

exports.createRemembered = createRemembered;
exports.difference = difference;
exports.together = together;
