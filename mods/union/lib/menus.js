// The menus that the plugins bring for the options of the game (the .D files with Parser = Menu): what the original shows
// under "Union & Plugins". They are read into simple lists, see pages.js.
"use strict";

const { parse, Scripts, CONSTANTS: C } = require("./daedalus.js");
const { readMeta } = require("./compiler.js");

const FIELDS = new Set(["BACKPIC", "BACKWORLD", "POSX", "POSY", "DIMX", "DIMY", "ALPHA", "MUSICTHEME", "EVENTTIMERMSEC", "ITEMS", "FLAGS", "DEFAULTOUTGAME", "DEFAULTINGAME",
    "FONTNAME", "TEXT", "ALPHAMODE", "TYPE", "ONSELACTION", "ONSELACTION_S", "ONCHGSETOPTION", "ONCHGSETOPTIONSECTION", "ONEVENTACTION", "OPENDELAYTIME", "OPENDURATION",
    "USERFLOAT", "USERSTRING", "FRAMESIZEX", "FRAMESIZEY", "HIDEIFOPTIONSECTIONSET", "HIDEIFOPTIONSET", "HIDEONVALUE"]);
const LANGUAGES = ["ru", "en", "de", "pl"];     // Str_GetLocalizedString
const AUTO = "MENUITEM_UNION_AUTO_";

const array = v => Array.isArray(v) ? v : v === undefined || v === 0 || v === "" ? [] : [v];
const string = v => typeof v === "string" ? v.trim() : "";

/// `sources` is [{name, where, text}], `game` G1 or G2
function createMenus({ sources, game, language, log }) {
    const scripts = new Scripts({ fields: FIELDS, builtin });
    const found = [];                   // [{file, where, item}]

    function builtin(name, args, self) {
        switch (name) {
            case "C_MENU_ITEM_DEF":     // what the scripts of the game say
                Object.assign(self, { FONTNAME: C.MENU_FONT_DEFAULT, TEXT: [""], TYPE: C.MENU_ITEM_TEXT, FLAGS: C.IT_CHROMAKEYED | C.IT_TRANSPARENT | C.IT_SELECTABLE, ONSELACTION: [C.SEL_ACTION_BACK] });
                return 0;
            case "STR_GETLOCALIZEDSTRING": {
                const at = LANGUAGES.indexOf(language);
                return string(args[at < 0 ? 1 : at]) || string(args[1]);
            }
            case "MENU_SEARCHITEMS": {
                const m = /^(?:([^:*]*):)?([^*]*)\*?$/.exec(String(args[0]).toUpperCase());
                if (m && self) self.ITEMS = array(self.ITEMS).concat(scripts.names(m[2], m[1] || ""));
                return 1;
            }
            case "CONCATSTRINGS": return String(args[0]) + String(args[1]);
            case "INTTOSTRING": case "FLOATTOSTRING": return String(args[0]);
        }
        return undefined;
    }

    const forGame = engines => !engines || engines.split(",").some(e => e === game || (game === "G2" && e === "G2A") || (game === "G1" && e === "G1"));
    for (const { name, where, text } of sources) {
        try {
            // the scripts of the other parsers are not read here: zUnionTrigger.d and zUnionVob.d of Union have no META, so they are
            // for the game, as zParserExtender takes them (a META after a comment is still looked for)
            const head = readMeta(text);
            if (head.present ? head.parser !== "MENU" : !/\bPARSER\s*=\s*MENU\b/i.test(text)) continue;
            const file = parse(text);
            if (file.meta.PARSER !== "MENU" || !forGame(file.meta.ENGINE)) continue;
            // two plugins may call their entries by the same name (the XP bar has the one of the inventory): both are kept
            const spaceOf = s => s.space || file.meta.NAMESPACE || "";
            for (const s of file.symbols) {
                if (!s.name.startsWith(AUTO)) continue;
                const taken = scripts.names(AUTO, spaceOf(s)).map(n => n.slice(n.indexOf(":") + 1));
                while (taken.includes(s.name)) s.name += "_";
            }
            scripts.add(file);
            for (const s of file.symbols)
                if (s.kind === "instance" && s.name.startsWith(AUTO)) found.push({ file: name, where, item: spaceOf(s) ? `${spaceOf(s)}:${s.name}` : s.name });
        } catch (e) {
            log(`${name}: ${e.message}`);
        }
    }

    const has = (item, flag) => ((item.FLAGS | 0) & flag) !== 0;
    /// the menu that an item opens
    function target(item) {
        const actions = array(item.ONSELACTION), names = array(item.ONSELACTION_S);
        const at = actions.indexOf(C.SEL_ACTION_STARTMENU);
        const name = at < 0 ? "" : string(names[at]);
        return name === "" ? "" : name.includes(":") || !item.SPACE ? name : `${item.SPACE}:${name}`;
    }

    function make(name, space) {
        try {
            const s = scripts.find(name, space);
            return s ? scripts.make(s.space ? `${s.space}:${s.name}` : s.name) : null;
        } catch (e) {
            log(`${name}: ${e.message}`);
            return null;
        }
    }

    /// {title, rows: [{label, hint, menu} or {label, hint, kind, section, key, items}]}
    function open(name) {
        const menu = make(name, "");
        if (menu === null) return null;
        const rows = [];
        let title = "", label = null;
        for (const n of array(menu.ITEMS)) {
            if (string(n) === "") continue;
            const item = make(n, menu.SPACE);
            if (item === null) continue;
            const text = array(item.TEXT).map(string), key = string(array(item.ONCHGSETOPTION)[0]), section = string(array(item.ONCHGSETOPTIONSECTION)[0]);
            const kind = { [C.MENU_ITEM_CHOICEBOX]: "choice", [C.MENU_ITEM_SLIDER]: "slider" }[item.TYPE];
            if (kind !== undefined) {
                // the name of a setting is the text before it, or stands before a "#"
                const parts = (text[0] || "").split("#"), choices = parts[parts.length - 1];
                const from = label === null ? [] : label;
                if (key !== "" && section !== "")
                    rows.push({ label: from[0] || (parts.length > 1 ? parts[0] : "") || key, hint: from[1] || text[1] || "", kind, section, key, items: kind === "choice" ? choices.split("|").map(s => s.trim()) : [] });
                label = null;
                continue;
            }
            const opens = target(item);
            if (opens !== "" && scripts.find(opens)) rows.push({ label: text[0] || opens, hint: text[1] || "", menu: opens });
            else if (has(item, C.IT_EFFECTS_NEXT)) label = text;
            else if (title === "" && !has(item, C.IT_SELECTABLE)) title = text[0] || "";
        }
        return { title, rows };
    }

    /// the entries of the plugins: [{file, where, label, hint, menu}]
    const entries = [];
    for (const { file, where, item } of found) {
        const i = make(item, "");
        const menu = i === null ? "" : target(i);
        if (menu !== "" && scripts.find(menu)) entries.push({ file, where, label: string(array(i.TEXT)[0]) || file, hint: string(array(i.TEXT)[1]), menu });
    }
    return { entries, open };
}

exports.createMenus = createMenus;
