// What the small plugins of this folder have in common: their settings, the rows of them in the page "Pluginy", and the documents that
// the player has read. The rules of these plugins are written here again for OpenGothic, their DLL files are not run.
"use strict";

/// `defaults` is {section: {key: value}}. `value(section, key)` is a setting of the player or null, `seen(id, normal)` keeps what is taken without one
function createSettings({ defaults, value, seen }) {
    for (const [section, keys] of Object.entries(defaults)) for (const [key, normal] of Object.entries(keys)) seen(`${section.toUpperCase()}.${key}`, normal);
    function get(section, key) {
        const normal = defaults[section][key], v = value(section, key);
        if (v === null || v === undefined || v === "") return normal;
        if (typeof normal !== "number") return String(v);
        return Number.isNaN(Number(v)) ? normal : Number(v);
    }
    return { get, on: (section, key) => get(section, key) !== 0 };
}

const words = (names, language) => names[language] || names.en;

/// The rows of a plugin that has no menu of its own. `table` is [{section, key, pl: [label, hint], en: [label, hint], values, items}]: without
/// `values` it is a switch, `items` are the texts of the values ({pl, en} or a list for all languages)
function rowsOf(table, settings, language, plugin) {
    const yes = language === "pl" ? ["nie", "tak"] : ["no", "yes"];
    return table.map(r => {
        const [label, hint = ""] = words(r, language), now = settings.get(r.section, r.key), id = `addon ${plugin}|${r.section}|${r.key}`;
        if (r.values === undefined) return { id, type: "switch", label, hint, value: now !== 0, items: yes };
        const items = r.items === undefined ? r.values.map(String) : Array.isArray(r.items) ? r.items : words(r.items, language);
        return { id, type: "choice", label, hint, value: Math.max(0, r.values.indexOf(now)), items };
    });
}

/// the value of a setting after a change of its row
const valueOf = (table, section, key, now) => {
    const r = table.find(x => x.section === section && x.key === key);
    return r === undefined ? undefined : r.values === undefined ? (now ? 1 : 0) : r.values[now];
};

/// The documents that were read, by the function that opens them. zUtilities has the same list, it is in the savegame
function createReadTexts(savegame) {
    const all = () => savegame.get("read", []);
    return {
        has: fn => fn === "" || all().includes(fn),
        add(fn) {
            const list = all();
            if (fn === "" || list.includes(fn) || list.length > 2000) return false;
            savegame.set("read", [...list, fn]);
            return true;
        }
    };
}

exports.createSettings = createSettings;
exports.createReadTexts = createReadTexts;
exports.rowsOf = rowsOf;
exports.valueOf = valueOf;
