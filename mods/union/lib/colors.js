// The named colors of the engine (GFX_WHITE, GFX_RED...). The program of the game gives them their values when it opens its screen, which it does not
// do here: without this file they are all 0, and what a plugin writes with one of them (the messages of the quests, the pages of the statistics) is
// not seen at all.
"use strict";

// name: the address in Gothic 2 (NotR), in Gothic 1, the color
const COLORS = {
    RED: [0xAB39E0, 0x8DC728, 0xFF0000], PALEGREEN: [0xAB39E4, 0x8DC72C, 0x98FB98], SKY: [0xAB39E8, 0x8DC730, 0x87CEEB], BROWN: [0xAB39F0, 0x8DC738, 0x802A2A],
    DOCHRE: [0xAB39F4, 0x8DC73C, 0x733D1A], GREEN: [0xAB3DF8, 0x8DCB40, 0x00FF00], IVORY: [0xAB3DFC, 0x8DCB44, 0x292421], YELLOW: [0xAB3E00, 0x8DCB48, 0xFFFF00],
    PINK: [0xAB3E04, 0x8DCB4C, 0xFFC0CB], ORCHID: [0xAB3E08, 0x8DCB50, 0xDA70D6], DGREEN: [0xAB3E10, 0x8DCB58, 0x006400], OCHRE: [0xAB3E14, 0x8DCB5C, 0x87421F],
    PURPLE: [0xAB3E18, 0x8DCB60, 0xA020F0], ORANGE: [0xAB3E1C, 0x8DCB64, 0xFF8000], BLACK: [0xAB3E20, 0x8DCB68, 0x000000], BLUE: [0xAB3E24, 0x8DCB6C, 0x0000FF],
    DPINK: [0xAB3E28, 0x8DCB70, 0xFF1493], AQUA: [0xAB3E2C, 0x8DCB74, 0x7FFFD4], FLESH: [0xAB3E30, 0x8DCB78, 0xFF7D40], LPINK: [0xAB3E34, 0x8DCB7C, 0xFFB6C1],
    STEEL: [0xAB3E38, 0x8DCB80, 0x4682B4], DBLUE: [0xAB3E3C, 0x8DCB84, 0x000080], VIOLET: [0xAB3E40, 0x8DCB88, 0x8F5E99], DRED: [0xAB3E44, 0x8DCB8C, 0xFF6347],
    LBLUE: [0xAB3E48, 0x8DCB90, 0xADD8E6], WARMGREY: [0xAB3E4C, 0x8DCB94, 0x808069], CYAN: [0xAB3E50, 0x8DCB98, 0x00FFFF], KHAKI: [0xAB3E54, 0x8DCB9C, 0xF0E68C],
    INDIGO: [0xAB3E58, 0x8DCBA0, 0x082E54], LYELLOW: [0xAB3E5C, 0x8DCBA4, 0xFFFFE0], COLDGREY: [0xAB4060, 0x8DCDA8, 0x808A87], CARROT: [0xAB4064, 0x8DCDAC, 0xED9121],
    GOLD: [0xAB4068, 0x8DCDB0, 0xFFD700], WHITE: [0xAB4070, 0x8DCDB8, 0xFFFFFF], GREY: [0xAB4074, 0x8DCDBC, 0xC0C0C0], MBLUE: [0xAB4078, 0x8DCDC0, 0x0000CD],
    MAGENTA: [0xAB407C, 0x8DCDC4, 0xFF00FF], OLIVE: [0xAB4080, 0x8DCDC8, 0x3B5E2B], BEIGE: [0xAB4084, 0x8DCDCC, 0xA39480], LGREY: [0xAB4088, 0x8DCDD0, 0xD3D3D3],
    DORANGE: [0xAB408C, 0x8DCDD4, 0xFF8C00]
};

/// `write(address, number)`: a word of the memory of the plugins. A color that a plugin has changed already stays
function setColors({ gothic, read, write }) {
    let set = 0;
    for (const [second, first, rgb] of Object.values(COLORS)) {
        const at = gothic === "G1" ? first : second;
        if (read(at) !== 0) continue;
        write(at, (0xFF000000 | rgb) >>> 0);
        ++set;
    }
    return set;
}

module.exports = { setColors, COLORS };
