// The maps of the scripts (Doc_CreateMap). The original draws a map over the whole screen (oCViewDocumentMap::SetPage with a scale), which was 4:3; the
// picture itself is a square, so its places have the right shape only there. The game here kept the square, and a large picture (New Balance) was
// made narrow but not low: the mountains were high and thin and the edges out of the screen.
"use strict";

const ALL = 8192, OLD_SCREEN = 4 / 3;
const FLAT = 0.5, WIDE = 2.5;           // corners that say something else are not the ones of a world
const ARROW = 16 / 600 * ALL;           // the picture of the arrow on the screen of the original

/// the width of the land on a map divided by its height: the scripts give the corners of the world (Doc_SetLevelCoords), all 0: the screen of the original
function shapeOf({ left, top, right, bottom }) {
    const k = Math.abs(right - left) / Math.abs(bottom - top);
    return k >= FLAT && k <= WIDE ? k : OLD_SCREEN;
}

/// {x, y, width, height, arrow} of a map in the middle of a screen of `width` x `height` pixels, as large as it can be, 0..8192
function placeOfMap(map, { width, height }) {
    const k = shapeOf(map) * height / width;
    const w = Math.min(ALL, ALL * k), h = Math.min(ALL, ALL / k);
    return { x: (ALL - w) / 2, y: (ALL - h) / 2, width: w, height: h, arrow: ARROW };
}

exports.placeOfMap = placeOfMap;
