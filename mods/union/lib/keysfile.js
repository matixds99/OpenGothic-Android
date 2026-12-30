// The file with the keys of a plugin beside Gothic.ini (Gothic_Keys.ini of New Balance). The plugin writes it on a PC when it starts, so the one in the
// folder of the game may be of an older version or have other keys. A button on the screen presses the key that this mod knows: when the file
// had another one, the plugin waited for that and the button did nothing (the window of SnC). On a phone the plugin gets the file with the keys
// of the buttons, everything else in it stays; the file on the disk is not changed. Another work on the same keys is off there.
"use strict";

const FILE = "SYSTEM\\GOTHIC_KEYS.INI", SECTION = "KEYS", OFF = "DISABLED";      // OFF: a word of the plugin itself

/// `text` of the file or null, `keys`: {NAME: "LSHIFT + Z"} -> {text, changed: ["NAME old -> new"]}
function withKeys(text, keys) {
    const same = t => t.toUpperCase().replace(/\s+/g, ""), taken = new Set(Object.values(keys).map(same));
    const lines = text === null || text === undefined ? [] : String(text).split(/\r?\n/), left = new Map(Object.entries(keys)), changed = [], out = [];
    const rest = () => { for (const [name, key] of left) out.push(`${name}=${key}`); left.clear(); };
    let inside = false;
    for (const line of lines) {
        const head = /^\s*\[([^\]]*)\]/.exec(line), entry = /^\s*([^=;[]+?)\s*=\s*([^;]*?)\s*(;.*)?$/.exec(line);
        if (head !== null) {
            if (inside) rest();
            inside = head[1].trim().toUpperCase() === SECTION;
        } else if (inside && entry !== null && keys[entry[1].toUpperCase()] !== undefined) {
            const name = entry[1].toUpperCase(), key = keys[name];
            if (!left.delete(name)) continue;            // twice in the file
            if (entry[2].toUpperCase() !== key.toUpperCase()) changed.push(`${name} ${entry[2] || "none"} -> ${key}`);
            out.push(`${name}=${key}`);
            continue;
        } else if (inside && entry !== null && taken.has(same(entry[2]))) {
            changed.push(`${entry[1]} ${entry[2]} -> ${OFF}`);
            out.push(`${entry[1]}=${OFF}`);
            continue;
        }
        out.push(line);
    }
    if (left.size > 0) { if (!inside) out.push(`[${SECTION}]`); rest(); }
    return { text: `${out.filter(l => l !== "").join("\r\n")}\r\n`, changed };
}

/// before the plugins start. `keys`: as above
function giveKeys({ union, keys, log = () => { } }) {
    if (typeof union.file !== "function") return;
    const own = typeof union.text === "function" ? union.text(FILE.replace("\\", "/")) : null, file = withKeys(own, keys);
    union.file(FILE, file.text);
    log(`the keys of the buttons for the plugins: ${own === null ? "the file of the folder is not there (or an older APK does not show it)" : file.changed.length === 0 ? "the same in the file of the folder" : file.changed.join(", ")}`);
}

module.exports = { giveKeys, withKeys };
