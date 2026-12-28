// A modification with LeGo in its scripts (The Chronicles of Myrtana: Archolos). OpenGothic answers Ikarus and LeGo itself, and such a modification
// has its own camera of the scenes, and moves and dresses the characters through their pointers. What this mod does for the plugins of the others
// (the camera, the quick loops, the armor that stays on, one pointer of a character for Ikarus and the plugins) would work against it, so it is left
// out there. The hooks of the plugins work as everywhere.
"use strict";

const NAME = "LEGO_VERSION";                               // the game knows LeGo by it too (DirectMemory)

/// `find(name)`: a symbol of the scripts or null; `ready()`: the scripts are loaded, so what is not found is not there
function createLego({ find, ready, log = () => { } }) {
    let state = null;
    function isThere(look) { const s = look(NAME); return s !== null && s !== undefined; }
    function known() {
        if (state) return;
        state = true;
        log("the scripts have LeGo: the camera, the loops of the characters and their pointers are left to the game");
    }
    return {
        /// true in a modification with LeGo
        has() {
            if (state === null) { if (isThere(find)) known(); else if (ready()) state = false; }
            return state === true;
        },
        /// the scripts are being loaded: `sc` is the Script of compiler.js
        scan(sc) {
            if (isThere(n => sc.find(n))) known(); else state = null;
            return state === true;
        }
    };
}

exports.createLego = createLego;
