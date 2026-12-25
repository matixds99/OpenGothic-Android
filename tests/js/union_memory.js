// The memory of the DLL plugins for the tests of the .patch files: a program of the game with its header (lib/unionpatch.js tells
// the code from the data by its sections).
"use strict";

/// the memory of the plugins with the header of a PE program at 0x400000: .text 0x401000-0x402000, .data 0x402000-0x405000.
/// `bytes` holds what the patches write, the header is apart
function programMemory() {
    const header = new Map(), bytes = new Map();
    const put = (a, v) => { for (let i = 0; i < 4; i++) header.set(a + i, (v >>> (i * 8)) & 255); };
    const base = 0x400000, pe = base + 0x80, table = pe + 24 + 0xE0;
    put(base, 0x5A4D); put(base + 0x3C, 0x80); put(pe, 0x4550); put(pe + 6, 2); put(pe + 20, 0xE0);
    const section = (i, at, size, flags) => { const s = table + i * 40; put(s + 8, size); put(s + 12, at); put(s + 16, size); put(s + 36, flags); };
    section(0, 0x1000, 0x1000, 0x60000020);
    section(1, 0x2000, 0x3000, 0xC0000040);
    const u8 = a => bytes.get(a) ?? header.get(a) ?? 0;
    const union = {
        u8: (a, v) => v === undefined ? u8(a) : bytes.set(a, v & 255),
        i32(a, v) {
            if (v === undefined) return (u8(a) | (u8(a + 1) << 8) | (u8(a + 2) << 16) | (u8(a + 3) << 24)) | 0;
            for (let i = 0; i < 4; i++) bytes.set(a + i, (v >>> (i * 8)) & 255);
        },
        f32(a, v) {
            const b = new DataView(new ArrayBuffer(4));
            if (v === undefined) { b.setInt32(0, union.i32(a), true); return b.getFloat32(0, true); }
            b.setFloat32(0, v, true); union.i32(a, b.getInt32(0, true));
        },
        setting: () => null
    };
    return { union, bytes };
}

exports.programMemory = programMemory;
