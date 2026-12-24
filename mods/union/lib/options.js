// zCOption, the settings that a plugin reads. The player changes them in the tab Union, the rest is what the plugin takes
// when nothing is set, or what fits better on the screen of a phone.
"use strict";

const DIR_SYSTEM = 0, DIR_SAVEGAMES = 2;

/// `store` keeps {"SECTION.key": value} and what the plugins take without one (seen), `suggest(section, key)` is a value of this mod or undefined
function createOptions({ union, option, text, makeText, store, suggest }) {
    const known = new Map();            // "SECTION.key" -> {section, key, kind, normal, value}
    const bits = new DataView(new ArrayBuffer(4));
    const toFloat = v => { bits.setUint32(0, v); return bits.getFloat32(0); };

    function read(kind, section, key, normal) {
        const id = `${section.toUpperCase()}.${key}`;
        const suggested = suggest(section.toUpperCase(), key);
        if (suggested !== undefined) normal = suggested;
        const set = store.get(id);
        const value = set === undefined ? normal : kind === "text" ? String(set) : kind === "bool" ? Number(set) !== 0 : kind === "int" ? Math.trunc(Number(set)) || 0 : Number(set) || 0;
        store.seen(id, normal);
        known.set(id, { id, section, key, kind, normal, value });
        return value;
    }

    function define() {
        const functions = [[option.read, key => key === 0 ? "" : union.str(key)], [option.readNamed, text]];
        for (const [f, name] of functions) {
            union.define(f.bool, { args: 3 }, (self, section, key, normal) => read("bool", text(section), name(key), normal !== 0));
            union.define(f.int, { args: 3 }, (self, section, key, normal) => read("int", text(section), name(key), normal | 0));
            union.define(f.dword, { args: 3 }, (self, section, key, normal) => read("int", text(section), name(key), normal));
            union.define(f.float, { args: 3, float: true }, (self, section, key, normal) => read("float", text(section), name(key), toFloat(normal)));
            union.define(f.text, { args: 4 }, (self, result, section, key, normal) => {
                makeText(result, read("text", text(section), name(key), normal === 0 ? "" : union.str(normal)));
                return result;
            });
        }
        for (const address of option.write) union.define(address, { args: 4 }, () => 1);
        for (const address of option.exists) union.define(address, { args: 2 }, (self, section, key) => store.has(`${text(section).toUpperCase()}.${union.str(key)}`));

        // the folders of the game (zTOptionPaths), see openFile of the emulator
        const folders = new Map();
        union.define(option.getDir, { args: 1 }, (self, id) => {
            if (!folders.has(id)) {
                const ptr = union.alloc(20);
                makeText(ptr, id === option.rootDir ? "C:\\Gothic" : id === DIR_SAVEGAMES ? "\\Saves\\" : id === DIR_SYSTEM ? "\\System\\" : "\\_work\\Data\\");
                folders.set(id, ptr);
            }
            return folders.get(id);
        });
    }

    return { define, list: () => [...known.values()] };
}

exports.createOptions = createOptions;
