// Union hooks a function of the program at its begin, or it changes all the CALLs of the function in the program (Hook_CallPatch) and leaves
// the function as it is. The game asks the hooks here, so it has to know both.
"use strict";

const SITES = require("./sites.js");

/// Where the program goes when it calls the function: the hook of a plugin, or `address` itself when no call of it is changed
function entryOf(union, gothic, name, address) {
    const at = (SITES[gothic].calls || {})[name];
    if (at === undefined || !union.isPatched(at + 1, 4) || (union.u32(at) & 0xFF) !== 0xE8) return address;
    return (at + 5 + union.u32(at + 1)) >>> 0;
}

exports.entryOf = entryOf;
