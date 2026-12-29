// The page "Pluginy" in the options of the game: the list of the plugins, a page for each of them, and the menus that the
// plugins bring (menus.js). See menu.page in docs/MODS.md.
"use strict";

const { createMenus } = require("./menus.js");

const TEXT = {
    pl: {
        works: "działa", part: "działa częściowo", loaded: "wczytana, jeszcze nic nie zmienia w grze", failed: "nieobsługiwana", idle: "wczytana, nic nie zmienia", off: "wyłączona", unneeded: "niepotrzebna", old: "wymaga nowszego APK z gałęzi Onion", skipped: "pominięta: ostatnio nic tu nie robiła",
        enabled: "Włączona", yes: "tak", no: "nie", restart: "Zastosuj teraz", restartHint: "wtyczki uruchomią się od nowa", none: "Ta wtyczka nie ma ustawień", noPlugins: "Brak wtyczek"
    },
    en: {
        works: "works", part: "works in part", loaded: "loaded, it changes nothing in the game yet", failed: "not supported", idle: "loaded, changes nothing", off: "off", unneeded: "not needed", old: "needs a newer APK of the branch Onion", skipped: "not loaded: it did nothing in the last game",
        enabled: "Enabled", yes: "yes", no: "no", restart: "Apply now", restartHint: "the plugins start again", none: "This plugin has no settings", noPlugins: "No plugins"
    }
};

const plain = s => s.toUpperCase().replace(/\.[A-Z]+$/, "").replace(/[^A-Z0-9]/g, "");

/// `plugins()` is the list of index.js, `value(section, key)` a setting or null when it is not known, `set(section, key, value)`
/// `extra(name)` are rows of this mod for a plugin, `changeExtra(id, value)` a change of one of them,
/// `translate(row, language)` the names of the menus that a plugin has only in English
function createPages({ plugins, sources, game, message, isOff, setOff, value, set, restart, log, extra = () => [], changeExtra = () => { }, translate = row => row }) {
    let path = [], changed = false, menus = null, language = "";

    /// the menu of a plugin: it comes in the same volume, or has the name of it
    function entriesOf(p) {
        const own = plain(p.name);
        return menus.entries.filter(e => {
            const names = [plain(e.label), plain(e.file).replace(/MENU$/, "")].filter(n => n.length > 3);
            if (names.some(n => n === own || own.includes(n) || n.includes(own))) return true;
            const others = plugins().filter(o => o.where === e.where);
            return e.where === p.where && others.length === 1;
        });
    }

    const t = () => TEXT[language] || TEXT.en;
    const label = p => { if (p.title) return p.title(language); const e = entriesOf(p); return e.length > 0 ? e[0].label : p.name.replace(/\.DLL$/i, ""); };

    function menuRows(name) {
        const menu = menus.open(name);
        if (menu === null) return { title: "", rows: [] };
        const rows = menu.rows.map(source => translate(source, language)).filter(r => r !== null).map(r => {
            if (r.menu !== undefined) return { id: `menu ${r.menu}`, type: "button", label: r.label, hint: r.hint };
            const now = value(r.section, r.key);
            const row = { id: `set ${r.section}.${r.key}`, label: r.label, hint: r.hint, value: now === null ? null : Number(now), items: r.items };
            if (r.kind === "slider") return { ...row, type: "slider", value: now === null ? 0 : Math.max(0, Math.min(1, Number(now))) };
            return { ...row, type: r.items.length === 2 ? "switch" : "choice" };
        });
        return { title: menu.title, rows };
    }

    function view(lang) {
        if (menus === null || lang !== language) {
            language = lang;
            menus = createMenus({ sources: sources(), game, language, log });
        }
        const last = path[path.length - 1];
        const apply = changed ? [{ id: "restart", type: "button", label: t().restart, hint: t().restartHint }] : [];
        if (last === undefined) {
            const rows = plugins().map(p => ({ id: `plugin ${p.name}`, type: "button", label: label(p), hint: t()[isOff(p.name) ? "off" : p.state] || "" }));
            const why = message();
            if (rows.length === 0 || why) rows.unshift({ id: "", type: "text", label: rows.length === 0 ? t().noPlugins : "", hint: why });
            return { title: "Pluginy", rows: [...apply, ...rows] };
        }
        if (last.menu !== undefined) return { title: last.title, back: true, rows: menuRows(last.menu).rows };

        const p = plugins().find(x => x.name === last.plugin);
        if (p === undefined) { path = []; return view(lang); }
        const on = !isOff(p.name);
        const rows = [{ id: `enable ${p.name}`, type: "switch", label: t().enabled, hint: t()[on ? p.state : "off"] || "", value: on, items: [t().no, t().yes] }, ...apply];
        const own = on ? extra(p.name) : [];
        rows.push(...own);
        const entries = entriesOf(p);
        for (const e of entries) rows.push(...menuRows(e.menu).rows);
        if (entries.length === 0 && own.length === 0) rows.push({ id: "", type: "text", label: t().none });
        return { title: label(p), back: true, rows };
    }

    function change(id, now) {
        const at = id.indexOf(" "), what = at < 0 ? id : id.slice(0, at), name = id.slice(at + 1);
        if (what === "back") path.pop();
        else if (what === "plugin") path.push({ plugin: name });
        else if (what === "menu") {
            const last = path[path.length - 1], from = last && last.menu ? menus.open(last.menu).rows : entriesOf(plugins().find(p => p.name === last.plugin)).flatMap(e => menus.open(e.menu).rows);
            const row = from.find(r => r.menu === name);
            path.push({ menu: name, title: row ? (translate(row, language) || row).label : "" });
        } else if (what === "enable") changed = !setOff(name, !now) || changed;
        else if (what === "set") { const dot = name.indexOf("."); set(name.slice(0, dot), name.slice(dot + 1), now); }
        else if (what === "restart") restart();
        else changeExtra(id, now);
    }

    return { view, change, setChanged() { changed = true; } };
}

exports.createPages = createPages;
