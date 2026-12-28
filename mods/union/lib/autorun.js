// The scripts that the plugins of Union bring, compiled into the parsers of the game as on the PC:
//  - zParserExtender: the .d and .src of System/Autorun (only its own folder; the .d in subfolders are scripts of an API that
//    come with `After`), each with its META (Parser, Engine, Mod, After, MergeMode, NativeWhile, Namespace, Using);
//  - Ninja: the patches Ninja/<PATCH>/ in the volumes, Content_<game>.src for the scripts of the game and Menu, PFX, SFX, VFX,
//    Camera, Fight for the others, the helpers NINJA_* and Ninja_<PATCH>_Init after Init_Global (Init_<world> in Gothic 1).
// The game gives a parser when it loads a DAT (the event "parser", common/scripting/game/game_parser.cpp): the scripts are
// compiled into it in the memory, the files of the game stay as they are. See docs/UNION.md.
"use strict";

const { Script, createCompiler, readMeta, packSymbols, T } = require("./compiler.js");

/// the version that the scripts of a patch see: the loader of Ninja 2 without its copies of Ikarus and LeGo
const NINJA_VERSION = 2000;
// the parsers and the names of their files in a patch of Ninja; the content only with the postfix of the game
const NINJA_FILES = { GAME: "CONTENT", MENU: "MENU", PFX: "PFX", SFX: "SFX", VFX: "VFX", CAMERA: "CAMERA", FIGHT: "FIGHT" };
const POSTFIX = { G1: "_G1", G2: "_G130", G2A: "_G2" };
// the parsers whose META names differ from the ones of the engine
const META_PARSER = { GAME: "GAME", MENU: "MENU", SFX: "SFX", PFX: "PFX", VFX: "VFX", CAMERA: "CAMERA", MUSIC: "MUSIC", FIGHT: "FIGHT" };

const upper = s => String(s).toUpperCase();
const baseName = p => p.slice(p.lastIndexOf("/") + 1);
const folderOf = p => p.slice(0, p.lastIndexOf("/") + 1);

/// A/B/../C -> A/C, null when it leaves the folders of the game
function normalize(path) {
    const out = [];
    for (const part of upper(path).replace(/\\/g, "/").split("/")) {
        if (part === "" || part === ".") continue;
        if (part === "..") { if (out.length === 0) return null; out.pop(); continue; }
        out.push(part);
    }
    return out.join("/");
}

/// the lines of a .src: files relative to its folder, `Ikarus` and `LeGo` for Ninja
const srcLines = text => text.split(/\r?\n/).map(l => l.replace(/\/\/.*$/, "").trim()).filter(l => l !== "");

const pattern = w => new RegExp("^" + w.replace(/[.+^${}()|[\]]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]") + "$");

const yes = (v, normal) => {
    if (v === null || v === undefined || String(v).trim() === "") return normal;
    const t = upper(String(v).trim());
    return t === "1" || t === "TRUE" || t === "YES";
};

/// `union`: scripts(), ninja(), text(path), setting(section, key); `log(text)`; `onScript(event, sc)`: the scripts of a parser are
/// there, after the plugins have compiled theirs (lib/patchrules.js reads them); `own(event, sc)`: the scripts of this module itself, a text or several, "" for none, or {text, merge, nativeWhile} to go around functions that are there
function createAutorun({ union, log = () => { }, onScript = null, own = null }) {
    const results = new Map();          // what happened to every script in the last DAT of its parser
    let last = "";

    const setting = key => {
        for (const section of ["zParserExtender", "ZPARSE_EXTENDER"]) {
            const v = union.setting(section, key);
            if (v !== null && v !== undefined) return v;
        }
        return null;
    };

    function note(parser, kind, name, state, detail) {
        results.set(`${parser} ${kind} ${name}`, { parser, kind, name, state, detail });
        if (state !== "skipped") log(`${kind} ${name} (${parser}): ${state}${detail ? ", " + detail : ""}`);
    }

    // ---------------------------------------------------------------------------------------------------- zParserExtender
    /// the files of a .src (with * and ?), a .src in a .src too: [path], or an error
    function filesOfSrc(path, all, depth = 0) {
        if (depth > 4) throw new Error(`${baseName(path)}: the .src files go too deep`);
        const text = union.text(path);
        if (text === null) throw new Error(`${baseName(path)} cannot be read`);
        const out = [];
        for (const line of srcLines(text)) {
            const rel = normalize(folderOf(path) + line);
            if (rel === null) throw new Error(`${baseName(path)}: ${line} is outside of the folder`);
            const found = /[*?]/.test(rel) ? all.filter(p => pattern(rel).test(p)).sort() : [rel];
            for (const f of found) {
                if (f.endsWith(".SRC")) out.push(...filesOfSrc(f, all, depth + 1));
                else out.push(f);
            }
        }
        return out;
    }

    /// the units of zParserExtender: every .d and .src of System/Autorun itself, and the .d of the subfolders for `After`
    function extenderUnits() {
        const list = union.scripts().map(s => ({ name: upper(s.name), where: s.where, path: normalize(s.path) })).filter(s => s.path !== null);
        const paths = list.map(s => s.path);
        const units = new Map();
        for (const s of list) {
            if (units.has(s.name)) continue;            // the file in the folder comes first, as in Union
            const top = s.path.split("/").length === 3;     // SYSTEM/AUTORUN/X.D
            units.set(s.name, { name: s.name, where: s.where, path: s.path, top, src: s.name.endsWith(".SRC"), paths });
        }
        return units;
    }

    function readUnit(u) {
        if (u.files) return u;
        try {
            const paths = u.src ? filesOfSrc(u.path, u.paths) : [u.path];
            u.files = paths.map(p => {
                const text = union.text(p);
                if (text === null) throw new Error(`${baseName(p)} cannot be read`);
                return { name: baseName(p), text };
            });
            u.meta = readMeta(u.files.length > 0 ? u.files[0].text : "");
        } catch (e) {
            u.files = [];
            u.meta = readMeta("");
            u.error = e.message;
        }
        return u;
    }

    function extender(event, compiler) {
        // the scripts of the menus are the pages of lib/menus.js (MENU.DAT is loaded before the mods start, and they would be there twice)
        if (event.name === "MENU") return;
        const units = extenderUnits();
        const done = new Map();             // name -> true (compiled) or the reason why not
        const merge = yes(setting("MergeMode"), true) ? "hook" : "error", nativeWhile = yes(setting("NativeWhile"), false);
        const vdfs = event.vdfs.map(upper);

        const run = (u, chain) => {
            if (done.has(u.name)) return done.get(u.name);
            if (chain.includes(u.name)) return `${[...chain, u.name].join(" > ")} need each other`;
            readUnit(u);
            const m = u.meta, parser = META_PARSER[m.parser || "GAME"];
            const skip = why => { done.set(u.name, why); note(event.name, "zParserExtender", u.name, "skipped", why); return why; };
            if (u.error) { done.set(u.name, u.error); note(event.name, "zParserExtender", u.name, "failed", u.error); return u.error; }
            if (parser === undefined) return skip(`the parser ${m.parser} is not known`);
            if (parser !== event.name) { done.set(u.name, `for the parser ${parser}`); return done.get(u.name); }
            if (m.engine.length > 0 && !m.engine.includes(event.engine)) return skip(`for ${m.engine.join(", ")}, the game is ${event.engine}`);
            if (m.mods.length > 0 && !m.mods.some(x => vdfs.includes(x))) return skip(`only with ${m.mods.join(", ")}`);
            for (const a of m.after) {
                const d = units.get(a);
                if (d === undefined) return skip(`${a} of After is not there`);
                const r = run(d, [...chain, u.name]);
                if (r !== true) return skip(`${a} of After is not compiled: ${r}`);
            }
            const r = compiler.compile(u.files, { merge, nativeWhile });
            done.set(u.name, r.ok ? true : r.error);
            if (r.ok) note(event.name, "zParserExtender", u.name, "compiled", describe(r));
            else note(event.name, "zParserExtender", u.name, "failed", r.error);
            return done.get(u.name);
        };
        for (const u of units.values()) if (u.top) run(u, []);
    }

    const describe = r => {
        const parts = [];
        if (r.added > 0) parts.push(`${r.added} new symbols`);
        if (r.replaced.length > 0) parts.push(`${r.replaced.length} replaced (${r.replaced.slice(0, 6).join(", ")}${r.replaced.length > 6 ? ", ..." : ""})`);
        return parts.join(", ");
    };

    // ---------------------------------------------------------------------------------------------------------- Ninja
    function ninja(event, sc, compiler) {
        const kind = NINJA_FILES[event.name];
        if (kind === undefined) return;
        // the volumes are mounted from the newest one, Ninja loads the patches from the oldest one
        const patches = union.ninja().map(p => ({ name: upper(p.name), where: p.where, path: normalize(p.path) })).filter(p => p.path !== null).reverse();
        const post = POSTFIX[event.engine];
        const found = [];
        for (const p of patches) {
            const dir = p.path + "/";
            let src = dir + kind + post + ".SRC", text = union.text(src);
            if (text === null && kind !== "CONTENT") text = union.text(src = dir + kind + ".SRC");
            if (text !== null) found.push({ ...p, src, text });
        }
        if (found.length === 0) return;

        if (event.name === "GAME") helpers(event, sc, compiler, found);
        const inits = [];
        for (const p of found) {
            const files = [];
            try {
                for (const line of srcLines(p.text)) {
                    const word = upper(line);
                    if (word === "IKARUS" || word === "LEGO") {
                        // Ninja brings its own copies; here only the ones of the modification are there
                        const has = word === "IKARUS" ? sc.find("MEM_INITALL") : sc.find("LEGO_INIT");
                        if (has === null) throw new Error(`it needs ${line} of Ninja, and the scripts of the game have none`);
                        continue;
                    }
                    if (/[*?]/.test(line)) throw new Error(`${line}: Ninja takes no wildcards`);
                    const path = normalize(folderOf(p.src) + line);
                    if (path === null || !path.startsWith(p.path + "/")) throw new Error(`${line} is outside of the patch`);
                    if (path.endsWith(".SRC")) throw new Error(`${line}: a .src in the .src is not done`);
                    const text = union.text(path);
                    if (text === null) throw new Error(`${line} cannot be read`);
                    files.push({ name: `${p.name}/${baseName(path)}`, text });
                }
            } catch (e) {
                note(event.name, "Ninja", p.name, "failed", e.message);
                continue;
            }
            const r = compiler.compile(files, { merge: "replace", nativeWhile: false });
            if (!r.ok) { note(event.name, "Ninja", p.name, "failed", r.error); continue; }
            const extra = [];
            if (event.name === "GAME") {
                const init = sc.find(`NINJA_${p.name}_INIT`);
                if (init !== null && init.type === T.FUNC && init.count === 0 && init.rtype === T.VOID) inits.push(init.name);
                if (sc.find(`NINJA_${p.name}_MENU`) !== null) extra.push(`Ninja_${p.name}_Menu is not called (the menus of Ninja are not done)`);
            }
            note(event.name, "Ninja", p.name, "compiled", [describe(r), ...extra].filter(x => x).join(", "));
        }
        // a patch may have its own stub (const int NINJA_VERSION = 0): Ninja fills them after the patches
        if (event.name === "GAME") for (const [name, v] of helperValues(event, found)) compiler.assign(name, v);
        if (inits.length > 0) initHook(event, sc, compiler, inits);
    }

    const helperValues = (event, found) => [["NINJA_VERSION", NINJA_VERSION], ["NINJA_MODNAME", event.mod], ["NINJA_PATCHES", 0],
        ...found.map((p, i) => [`NINJA_ID_${p.name}`, i])];

    /// NINJA_VERSION, NINJA_MODNAME, NINJA_PATCHES and NINJA_ID_<PATCH>: made, or filled when the scripts have them
    function helpers(event, sc, compiler, found) {
        const text = [];
        for (const [name, v] of helperValues(event, found)) {
            if (compiler.assign(name, v)) continue;
            if (sc.find(name) !== null) { log(`Ninja: ${name} is there, but not as ${typeof v === "string" ? "a string" : "an int"}`); continue; }
            text.push(typeof v === "string" ? `const string ${name} = "${v.replace(/"/g, "")}";` : `const int ${name} = ${v};`);
        }
        if (text.length === 0) return;
        const r = compiler.compile([{ name: "NINJA", text: text.join("\n") }], { merge: "error" });
        if (!r.ok) log(`Ninja: the helpers are not made: ${r.error}`);
    }

    /// Ninja_<PATCH>_Init after Init_Global, in Gothic 1 after Init_<world>: a hook of these functions
    function initHook(event, sc, compiler, inits) {
        const calls = inits.map(n => `${n}();`).join(" ");
        const targets = [];
        if (event.engine === "G1") {
            for (let i = 0; i < sc.size; i++) {
                const name = sc.nameOf(i);
                if (!name.startsWith("INIT_")) continue;
                const m = /^INIT_(.+)$/.exec(name);
                if (m && m[1] !== "GLOBAL" && !m[1].includes(".") && sc.field(i, 0) === T.FUNC && sc.field(i, 2) === 0 && sc.field(i, 5) === T.VOID && sc.find(`STARTUP_${m[1]}`) !== null)
                    targets.push(name);
            }
        } else targets.push("INIT_GLOBAL");
        const text = targets.map(t => sc.find(t) === null ? `func void ${t}() { ${calls} };` : `func void ${t}() { ${t}_Old(); ${calls} };`).join("\n");
        const r = compiler.compile([{ name: "NINJA INIT", text }], { merge: "hook" });
        if (!r.ok) log(`Ninja: ${inits.join(", ")} are not called: ${r.error}`);
        else log(`Ninja: ${inits.join(", ")} after ${targets.join(", ")}`);
    }

    // ---------------------------------------------------------------------------------------------------------- the parser
    /// the handler of the event "parser": `event` {name, file, engine, mod, vdfs}, `parser` the object of the game
    function onParser(event, parser) {
        const begin = Date.now();
        for (const key of [...results.keys()]) if (key.startsWith(event.name + " ")) results.delete(key);
        // parser.table() (a newer program): the symbols in one Int32Array. parser.symbols() gives an array for each one, which are let go
        // while the table is made. The code is copied only when something is compiled
        const table = typeof parser.table === "function" ? parser.table() : packSymbols(parser.symbols(), true);
        const sc = new Script(table, (i, k) => parser.value(i, k), () => new Uint8Array(parser.code()));
        const compiler = createCompiler(sc);
        extender(event, compiler);
        ninja(event, sc, compiler);
        // each one for itself: a script that does not fit to this game does not take the others with it
        for (const text of own === null ? [] : [].concat(own(event, sc))) {
            if (text === "") continue;
            const r = typeof text === "string" ? compiler.compile([{ name: "UNION.D", text }], { merge: "error" })
                : compiler.compile([{ name: "UNION.D", text: text.text }], { merge: text.merge, nativeWhile: text.nativeWhile === true, externals: text.externals === true });
            if (!r.ok) log(`the script of the module Union is not compiled: ${r.error}`);
        }
        if (onScript !== null) {
            try { onScript(event, sc); }
            catch (e) { log(`the scripts of ${event.name} cannot be read: ${e === null ? "the memory of the mods is full" : e.message || e}`); }
        }
        if (!sc.changed) return;
        parser.apply(sc.changes());
        const s = compiler.stats;
        last = `${event.name}: ${s.symbols} new symbols, ${s.hooked} replaced, ${s.bytes} bytes of code in ${Date.now() - begin} ms`;
        log(`the scripts of the plugins in ${event.file}: ${last}`);
    }

    /// is there something for the parsers: the scripts of System/Autorun or a patch of Ninja
    const any = () => union.scripts().length > 0 || union.ninja().length > 0;

    /// the handler stopped with `error` (QuickJS gives null when the memory of the mods is full): one row for the parser in the report,
    /// in words that tell the player what happened
    function failed(event, error) {
        const why = error === null ? "the memory of the mods is full, the scripts of the game are too big" : String(error && error.message || error);
        for (const key of [...results.keys()]) if (key.startsWith(event.name + " ")) results.delete(key);
        note(event.name, "zParserExtender", "(all)", "failed", why);
    }

    return { onParser, failed, results: () => [...results.values()], summary: () => last, any };
}

exports.createAutorun = createAutorun;
exports.normalize = normalize;
