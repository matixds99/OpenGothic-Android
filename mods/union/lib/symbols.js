// The variables and the functions of the scripts of the game (Daedalus) in the memory of the plugins, as zCPar_Symbol has them: a plugin asks
// the parser for one and then reads and writes the number at its place. The numbers go both ways: pull() before the plugins run, push() after.
"use strict";

const { createMembers } = require("./members.js");

const FLOAT = 1, INT = 2, TEXT = 3, FUNC = 5, INSTANCE = 7;
// zCPar_Symbol
const AT = { content: 0x18, offset: 0x1C, bits: 0x20, size: 0x3C }, ZSTRING = 0x14;
const ROLES = new Set(["SELF", "OTHER", "HERO", "VICTIM", "ITEM"]);
const WORDS = 14;                                        // of the arguments of CallFunc

/// `scripts` is the object of the game, `answer(name, part, fn)` defines a function of the engine by its name
function createSymbols({ union, scripts, answer, objects, makeText, setText, textOf, parserPtr, callFunc, bases = {}, shots = null, log = () => { } }) {
    // the places of the fields of the classes in the objects of the engine, not the ones of the game
    const members = createMembers({ at: i => scripts.symbol(i), find: n => scripts.symbol(n), bases });
    const known = new Map();                             // index -> {ptr, s, texts: address, kept: [text]}
    const byPtr = new Map(), names = new Map();          // address -> the same; NAME -> index, -1: there is none
    const instances = [];                                // the symbols of characters and things: who it is changes all the time

    function entry(index) {
        let e = known.get(index);
        if (e !== undefined) return e;
        const s = scripts.symbol(index);
        if (s === null) return null;
        const ptr = union.alloc(AT.size + 8);
        e = { ptr, s, texts: 0, kept: [] };
        known.set(index, e);
        byPtr.set(ptr, e);
        makeText(ptr, s.name);
        const member = (s.flags & 4) !== 0;
        union.u32(ptr + AT.bits, (s.count & 0xFFF) | (s.type & 15) << 12 | (s.flags & 63) << 16);
        union.u32(ptr + AT.offset, member ? members.offsetOf(s) : s.type === FUNC ? s.result : 0);
        union.u32(ptr + AT.content, member || s.type === INT || s.type === FLOAT ? 0 : s.address);
        // SELF, OTHER, HERO, VICTIM and ITEM have no elements in the compiled scripts ("instance self(C_NPC);"), so their count is 0
        if (s.type === INSTANCE) {
            if ((s.flags & 1) === 0 || ROLES.has(s.name.toUpperCase())) instances.push(e);
            who(e);
        } else if (!member && s.count > 0) {
            if (s.type === INT || s.type === FLOAT) {
                const at = s.count > 1 ? union.alloc(s.count * 4) : ptr + AT.content;
                if (s.count > 1) union.u32(ptr + AT.content, at);
                union.watch(index, at, s.count);
            } else if (s.type === TEXT) {
                e.texts = union.alloc(s.count * ZSTRING);
                for (let i = 0; i < s.count; ++i) makeText(e.texts + i * ZSTRING, "");
                union.u32(ptr + AT.content, e.texts);
                fresh(e);
            }
        }
        return e;
    }
    /// the texts of a symbol as they are now
    function fresh(e) {
        for (let i = 0; i < e.s.count; ++i) {
            const t = scripts.text(e.s.index, i) || "";
            if (e.kept[i] !== t) { e.kept[i] = t; setText(e.texts + i * ZSTRING, t); }
        }
    }
    function who(e) {
        const c = scripts.instance(e.s.index);
        union.u32(e.ptr + AT.offset, c === null || typeof c !== "object" ? 0 : typeof c.count === "number" ? objects.itemObject(c, "scripts") : objects.npcObject(c));
    }
    function indexOf(name) {
        const key = name.toUpperCase();
        let i = names.get(key);
        if (i === undefined) {
            const s = scripts.symbol(key);
            if (s === null) return -1;                   // not kept: the scripts may not be there yet
            names.set(key, i = s.index);
        }
        return i;
    }
    const pointer = index => {
        const e = index < 0 ? null : entry(index);
        if (e !== null && e.texts !== 0) fresh(e);
        if (e !== null && e.s.type === INSTANCE) who(e);
        return e === null ? 0 : e.ptr;
    };

    /// `people`: also who the characters and the things are now
    const pull = (people = true) => { union.pull(); if (people) for (const e of instances) who(e); };
    const push = () => union.push(), restore = () => union.restore();

    /// A function of the scripts that a plugin calls. The value comes back in eax
    function call(index, words) {
        const s = scripts.symbol(index);
        if (s === null || s.type !== FUNC) return nothing();
        // once for each function: the phases and the death of a boss are functions that only a plugin calls (AI_OnTick_..., AI_OnDead_...)
        if (!told.has(index) && told.size < 300) { told.add(index); log(`[script] a plugin calls ${s.name}`); }
        // the arguments follow the symbol of the function, a text lies on the stack itself
        const args = [];
        let at = 0;
        for (let i = 0; i < s.count; ++i) {
            const p = scripts.symbol(index + 1 + i);
            if (p === null) return nothing();
            const w = words[at] >>> 0;
            if (p.type === TEXT) { const text = words[at + 2] >>> 0; args.push(text === 0 ? "" : union.str(text)); at += ZSTRING / 4; continue; }
            args.push(p.type === FLOAT ? toFloat(w) : p.type === INSTANCE ? objects.character(w) || null : w | 0);
            ++at;
        }
        push();
        objects.collectAll();
        let r;
        try { r = scripts.call(index, ...args); } finally { pull(); objects.again(); }
        // the engine gives the place of the number, never 0
        if (resultPtr === 0) resultPtr = union.alloc(8);
        union.u32(resultPtr, typeof r === "number" ? (s.result === FLOAT ? fromFloat(r) : r) >>> 0 : typeof r === "string" ? given(r) : 0);
        return resultPtr;
    }
    /// while `fn` runs a call of the function `index` of the scripts is `run` (a number): the game calls it there itself, with its characters
    let own = null;
    function instead(index, run, fn) {
        const outer = own;
        own = { index, run };
        try { return fn(); } finally { own = outer; }
    }
    function runOwn() {
        const o = own;
        own = null;
        try { nothing(); union.u32(resultPtr, o.run() >>> 0); return resultPtr; } finally { own = o; }
    }
    const told = new Set();
    const nothing = () => { if (resultPtr === 0) resultPtr = union.alloc(8); union.u32(resultPtr, 0); return resultPtr; };
    let givenText = 0, resultPtr = 0;
    const given = t => { if (givenText === 0) makeText(givenText = union.alloc(ZSTRING), ""); setText(givenText, t); return givenText; };
    const view = new DataView(new ArrayBuffer(4));
    const toFloat = v => { view.setUint32(0, v); return view.getFloat32(0); }, fromFloat = v => { view.setFloat32(0, v); return view.getUint32(0); };

    function define() {
        answer("zCParser::GetParser", "", () => parserPtr);
        answer("zCParser::GetIndex", "zSTRING", (self, name) => indexOf(textOf(name)));
        answer("zCParser::GetSymbol", "zSTRING", (self, name) => shots !== null && shots.isParser(self) ? shots.symbolOf(textOf(name)) : pointer(indexOf(textOf(name))));
        answer("zCParser::GetSymbol", "(int)", (self, index) => pointer(index | 0));
        answer("zCParser::GetSymbolInfo", "(int)", (self, index) => pointer(index | 0));
        answer("zCPar_Symbol::GetValue", "zSTRING", (self, at, i) => {
            const e = byPtr.get(self);
            setText(at, e === undefined ? "" : scripts.text(e.s.index, i) || "");
            return 0;
        });
        answer("zCPar_Symbol::SetValue", "zSTRING", (self, text, i) => {
            const e = byPtr.get(self);
            if (e !== undefined) { scripts.text(e.s.index, i, textOf(text)); if (e.texts !== 0) fresh(e); }
            return 0;
        });
        const setInstance = (index, ptr) => {
            if (own !== null) return 1;
            const c = ptr === 0 ? null : objects.character(ptr);
            if (index < 0 || c === undefined) return 0;
            const ok = scripts.instance(index, c) === true;
            const e = known.get(index);
            if (ok && e !== undefined) union.u32(e.ptr + AT.offset, ptr);
            return ok ? 1 : 0;
        };
        answer("zCParser::SetInstance", "zSTRING", (self, name, ptr) => setInstance(indexOf(textOf(name)), ptr));
        answer("zCParser::SetInstance", "(int,", (self, index, ptr) => setInstance(index | 0, ptr));
        answer("zCParser::CallFunc", "zSTRING", (self, name) => call(indexOf(textOf(name)), []));
        // (parser, index, arguments...)
        union.define(callFunc, { args: WORDS + 2, cdecl: true }, (self, index, ...words) => own !== null && (index | 0) === own.index ? runOwn() : call(index | 0, words));
    }

    return { define, instead, pull, push, restore, indexOf, count: () => known.size };
}

exports.createSymbols = createSymbols;
