// The stopwatches of Union (Common::Timer of Shw32.dll): a plugin asks one "are 1000 ms over?" (TimerBlock::Await), and Timer::ClearUnused, once in
// every frame, throws away the ones that nobody has asked since the last time. In the original every character has its turn in every frame, so what
// a plugin counts for a character goes on. Here a character has its turn every 100 or 300 ms, all its stopwatches were gone in between and began
// again: the special attacks of the bosses of New Balance never came. So a stopwatch that is asked in the turn of a character, or in a hook that
// the game asks, stays for KEEP_MS; one that is asked in the frame of the plugin itself goes in the next frame, as in the original.
// The byte +0xC of a stopwatch is 0 when it was asked and 1 when nobody has asked it for a frame. Now it may also begin below 0.
"use strict";

const { importsOf } = require("./types.js");

const KEEP_MS = 1500, LEAST = 10, MOST = 100;             // frames
const AWAIT = "?Await@TimerBlock@Common@@QAE_NABIAB_N@Z", EXACT = "?AwaitExact@TimerBlock@Common@@QAEIABIAB_N@Z", CLEAR = "?ClearUnused@Timer@Common@@QAEXXZ";
/// what stands there in Union 1.0 (from the begin of the function): another version is left as it is
const ASKED = { at: 6, code: [0x80, 0x7E, 0x0C, 0x00, 0x74, 0x04, 0xC6, 0x46, 0x0C, 0x00] };            // cmp [esi+0xC], 0; je; mov [esi+0xC], 0
const USED = { at: 0x20, code: [0x80, 0x7C, 0x38, 0x0C, 0x00, 0x74, 0x20] };                            // cmp [eax+edi+0xC], 0; je
const MARK = { at: 0x47, code: [0xC6, 0x44, 0x38, 0x0C, 0x01] };                                        // mov [eax+edi+0xC], 1

function createStopwatches({ union, log = () => { } }) {
    let sign = 0, frame = 16.7, tried = false;
    const write = (from, bytes) => bytes.forEach((b, i) => union.u8(from + i, b));
    const stands = (from, { at, code }) => code.every((b, i) => union.u8(from + at + i) === b);

    /// a plugin is loaded, `loaded` = {base, size}: its imports know where the functions of Union are
    function find(loaded) {
        if (tried) return;
        const at = importsOf(union, loaded, "SHW32.DLL", [AWAIT, EXACT, CLEAR]), ask = at.get(AWAIT), clear = at.get(CLEAR);
        if (ask === undefined || clear === undefined) return;
        tried = true;
        if (!stands(ask, ASKED) || !stands(clear, USED) || !stands(clear, MARK)) { log("the stopwatches of this version of Union are not known: what the plugins count for a character may begin again and again"); return; }
        sign = union.alloc(4);
        const s = [0, 8, 16, 24].map(n => sign >>> n & 255);
        for (const f of [ask, at.get(EXACT)]) if (f !== undefined && stands(f, ASKED)) write(f + ASKED.at, [0xA0, ...s, 0x88, 0x46, 0x0C, 0x90, 0x90]); // mov al, [sign]; mov [esi+0xC], al
        write(clear + USED.at, [0x80, 0x7C, 0x38, 0x0C, 0x01, 0x75, 0x20]);                             // cmp [eax+edi+0xC], 1; jne
        write(clear + MARK.at, [0xFE, 0x44, 0x38, 0x0C, 0x90]);                                         // inc [eax+edi+0xC]
        keep();
    }
    const keep = () => { if (sign !== 0) union.u8(sign, 256 - Math.max(LEAST, Math.min(MOST, Math.round(KEEP_MS / frame)))); };
    return {
        find,
        /// `fn` is the frame of the plugins: what is asked there is asked in every frame. `dt` ms of the frame
        frame(dt, fn) {
            if (dt > 0) frame += (Math.min(dt, 200) - frame) * 0.1;
            if (sign === 0) return fn();
            union.u8(sign, 0);
            try { return fn(); } finally { keep(); }
        },
        works: () => sign !== 0
    };
}

exports.createStopwatches = createStopwatches;
