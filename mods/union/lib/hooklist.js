// The places of the engine that a plugin has changed, for the log and for tools/union/missing.py. A line of the log is cut after about 250
// letters: in one line the list ended after the eighth of 318 places. "+72FF60" is reached by the game, "-427090" is not.
"use strict";

const ROOM = 200;

/// `patches` the places [address, size], `isServed(place)`: the game reaches it. The lines, the addresses in their order
function hookLines(name, patches, isServed) {
    const state = new Map();
    for (const p of patches) state.set(p[0] >>> 0, (state.get(p[0] >>> 0) === true) || isServed(p) === true);
    const lines = [];
    let line = "";
    for (const [address, served] of [...state].sort((a, b) => a[0] - b[0])) {
        const word = (served ? "+" : "-") + address.toString(16).toUpperCase();
        if (line !== "" && line.length + 1 + word.length > ROOM) { lines.push(line); line = ""; }
        line += (line === "" ? "" : " ") + word;
    }
    if (line !== "") lines.push(line);
    return lines.map((l, i) => `${name}: hooks ${i + 1}/${lines.length}: ${l}`);
}

exports.hookLines = hookLines;
