// The start of a plugin of Union 1.0. For every hook that it places, Shw32.dll looks for the address of the function of the engine by its name
// (FindEngineAddress): it compares the name with a table of thousands of others. On a PC nobody notices it, here the code runs in an interpreter:
// the 240 hooks of New Balance took over three seconds at every start of the game. The answer for a name never changes, so it is kept in the
// storage of the mod: the first start asks Shw32.dll as before, the next ones know the addresses. Another Shw32.dll begins anew.
"use strict";
const { exportsOf } = require("./types.js");

// the function for the game that runs; the hooks of the others are not looked for. `free`: WinMain, which is never called here, is the way into JS:
// union.define works only in the program of the game
const GAMES = {
    G2: { find: "?FindEngineAddress@Gothic_II_Addon@@YAIVCStringA@Common@@0@Z", free: 0x502D70 },
    G1: { find: "?FindEngineAddress@Gothic_I_Classic@@YAIVCStringA@Common@@0@Z", free: 0x4F3E10 }
};
const GONE = "??1CStringA@Common@@UAE@XZ";                 // ~CStringA
const BEGIN = [0x55, 0x8B, 0xEC, 0x6A, 0xFF];              // push ebp; mov ebp, esp; push -1: whole instructions, the jump takes their place
const WORDS = 5, TEXT = 8, LENGTH = 12;                    // CStringA: 5 words, bytes to the text and to its length. Both arguments are on the stack themselves
const KEY = "addresses";

/// 64 bits of a text in base 36: the names are long, and the storage is written as a whole
function short(text) {
    let a = 0x811C9DC5, b = 0x1234567;
    for (let i = 0; i < text.length; ++i) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5BD1E995); b ^= b >>> 15; }
    return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

/// `keep` = {get(), set(all)}: what is kept between the starts, {core, at: {name: address}}
function createEngineAddresses({ union, gothic, keep, log = () => { } }) {
    let core = "", at = {}, known = 0, asked = 0;

    /// true: the answers of Shw32.dll come from here now
    function start() {
        const game = GAMES[gothic];
        if (game === undefined) return false;
        let loaded;
        // no Shw32.dll: a plugin that needs it says so itself
        try { loaded = union.load("SHW32.DLL"); } catch (e) { return false; }
        const found = exportsOf(union, loaded, [game.find, GONE]), find = found.get(game.find), gone = found.get(GONE);
        if (find === undefined || gone === undefined || BEGIN.some((b, i) => union.u8(find + i) !== b)) { log("the search of Union for the functions of the engine is not known: the plugins start slower"); return false; }
        const pe = loaded.base + union.u32(loaded.base + 0x3C);
        core = [gothic, loaded.size, union.u32(pe + 8), union.u32(pe + 24 + 64)].map(v => typeof v === "number" ? v.toString(36) : v).join(".");
        const old = keep.get();
        if (old && old.core === core && old.at) at = { ...old.at };
        const own = union.alloc(16), way = union.alloc(128);
        const put = (to, from, bytes) => { bytes.forEach((v, i) => union.u8(to + from + i, v)); return from + bytes.length; };
        const relative = (code, from, to) => { const d = to - from - 5; return [code, d & 255, d >> 8 & 255, d >> 16 & 255, d >>> 24]; };
        // the function itself: its first instructions, then a jump behind them
        put(own, put(own, 0, BEGIN), relative(0xE9, own + BEGIN.length, find + BEGIN.length));
        const parts = [
            [0x55, 0x8B, 0xEC, 0x56],                      // push ebp; mov ebp, esp; push esi
            [0x8D, 0x45, 0x1C, 0x50, 0x8D, 0x45, 0x08, 0x50], game.free, [0x83, 0xC4, 0x08], // is it known? (name, type)
            [0x85, 0xC0, 0x74, 0x17, 0x8B, 0xF0],          // test eax, eax; je search; mov esi, eax
            [0x8D, 0x4D, 0x08], gone, [0x8D, 0x4D, 0x1C], gone, // the texts belong to the function that is called
            [0x8B, 0xC6, 0x5E, 0x5D, 0xC3],                // mov eax, esi; pop esi; pop ebp; ret
            [].concat(...Array.from({ length: WORDS * 2 }, (_, i) => [0xFF, 0x75, 8 + (WORDS * 2 - 1 - i) * 4])), own, [0x83, 0xC4, WORDS * 8], // search: with both texts
            [0x50, 0x6A, 0x00], game.free, [0x83, 0xC4, 0x08], // the answer: (0, address)
            [0x5E, 0x5D, 0xC3]
        ];
        let size = 0;
        for (const p of parts) size = put(way, size, Array.isArray(p) ? p : relative(0xE8, way + size, p));
        const letters = words => union.u32(words + LENGTH) === 0 || union.u32(words + TEXT) === 0 ? "" : union.str(union.u32(words + TEXT));
        let name = "";
        union.define(game.free, { args: 2, cdecl: true }, (engineName, second) => {
            if (engineName === 0) {
                ++asked;
                // a name that Shw32.dll does not know is asked again: it says that in its log
                if (second !== 0) at[name] = second;
                return second;
            }
            name = short(`${letters(engineName)}|${letters(second)}`);
            if (at[name] === undefined) return 0;
            ++known;
            return at[name];
        });
        put(find, 0, relative(0xE9, find, way));
        return true;
    }

    /// after the plugins: keeps what is new
    function done() {
        if (asked > 0) keep.set({ core, at });
        const told = known + asked === 0 ? "" : `${known + asked} functions of the engine for the hooks, ${asked} of them looked for by Shw32.dll${asked > 0 ? " (the next start knows them)" : ""}`;
        known = asked = 0;
        return told;
    }
    /// before the plugins; without it the plugins only start slower
    function begin() { try { return start(); } catch (e) { log(`the addresses of the engine are not kept: ${e.message}`); return false; } }
    return { begin, done };
}

exports.createEngineAddresses = createEngineAddresses;
exports.KEY = KEY;
