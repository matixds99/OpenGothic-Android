// The .patch files of Union (System/*.patch, System/Autorun/*.patch, in the volumes): changes of the memory of the program of the
// game, as Union makes them on the PC when it starts. Here the program (Gothic2.exe, GothicMod.exe) lives only in the memory of
// the DLL plugins, so a patch changes what the plugins run and read there, not the engine of OpenGothic. What a known patch means
// in OpenGothic is in lib/patchinfo.js: a fix of the old engine is not needed, a rule of the game is made by the mod (lib/patchrules.js).
//
// What is read: the blocks #engine [G1, G2A] (a comment after the brackets too), #patch [Name] (static, without a name too),
// #disable [Name], and in them
//   HEX @0x... = 'E9 EB 00', INT @0x... = 1, FLOAT @0x... = 1.5, BOOL @0x... = true      the writes
//   INT name = 100000, INT @0x... = 960 * name                                          the variables of a patch, with + - * / % & | ^ << >>
//   ZenDef(g1, g1a, g2, g2a)                                                             the value of the engine
//   IF INT @SYSTEMPACK:INTERFACE:ScaleRate != 1080 ... ELSE ... END                      the conditions, with == != < > <= >= && || !
//   INT @GAME:SECTION:Key, INT @0x...                                                     an option of an .ini file (GAME: Gothic.ini), the memory
// An option of an .ini file is written by nobody here: the engine of OpenGothic does not read SystemPack.ini. #assembler, the functions
// of Union (LoadLibrary, ...) and the rest are named in the report; a patch with them is not written half: it is left out.
//
// Only the data of the program is written, never its code. OpenGothic does not run the code of the old engine, the plugins run only
// the functions that the mod answers, and the mod answers them at their first bytes: Union.patch jumped from there into its own code
// (0x82DF6D) and UNION_ABI of New Balance could not make its characters any more (0.9.6 to 0.9.8). A patch that changes code, with
// #assembler or with HEX, stands in the report as a change of the old engine.
"use strict";

const { knownPatch, KNOWN_FILES } = require("./patchinfo.js");

const upper = s => String(s).toUpperCase();
/// the engine of the program that the plugins run in: GothicMod.exe 1.08k or Gothic2.exe 2.6 (fix)
const programOf = game => game === "G1" ? "G1" : "G2A";
const ZENDEF = { G1: 0, G1A: 1, G2: 2, G2A: 3 };
const TYPES = new Set(["HEX", "INT", "FLOAT", "BOOL"]);

class Unsupported extends Error { }

// ------------------------------------------------------------------------------------------------------------ expressions
const TOKEN = /\s*(?:(0x[0-9a-f]+)|(\d+\.\d*|\.\d+|\d+)|('[0-9a-f\s]*')|(@\s*[A-Za-z_]\w*(?:\s*:\s*[\w.]+){2})|(@)|([A-Za-z_$][\w$]*)|(<<|>>|<=|>=|==|!=|&&|\|\||[-+*/%&|^~!<>(),]))/iy;

function tokens(text) {
    const out = [];
    let at = 0;
    while (at < text.length) {
        if (/^\s*$/.test(text.slice(at))) break;
        TOKEN.lastIndex = at;
        const m = TOKEN.exec(text);
        if (m === null) throw new Unsupported(`"${text.slice(at).trim()}"`);
        at = TOKEN.lastIndex;
        if (m[1]) out.push({ k: "num", v: Number.parseInt(m[1].slice(2), 16) });
        else if (m[2]) out.push({ k: "num", v: Number(m[2]) });
        else if (m[3]) out.push({ k: "hex", v: m[3].slice(1, -1).trim() });
        else if (m[4]) { const [file, section, key] = m[4].slice(1).split(":").map(x => x.trim()); out.push({ k: "option", file: upper(file), section, key }); }
        else if (m[5]) out.push({ k: "@" });
        else if (m[6]) out.push({ k: "name", v: m[6] });
        else out.push({ k: m[7] });
    }
    return out;
}

const BINARY = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]];

/// the value of an expression (its text or its tokens); `env`: {engine, type, vars, option(file, section, key), read(type, address)}.
/// An option that is not there reads as its default, as in Union: 0, false
function evaluate(list, env = {}) {
    if (typeof list === "string") list = tokens(list);
    if (!env.vars) env = { ...env, vars: new Map() };
    let at = 0;
    const peek = k => at < list.length && list[at].k === k;
    const take = k => { if (!peek(k)) throw new Unsupported(`"${k}" is missing`); return list[at++]; };
    const word = w => at < list.length && list[at].k === "name" && upper(list[at].v) === w;
    const asNumber = v => typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "number" ? v : Number(v) || 0;
    function option(t) {
        const raw = env.option ? env.option(t.file, t.section, t.key) : null;
        const text = raw === null || raw === undefined ? "" : String(raw).trim();
        if (env.type === "BOOL") return /^(1|true|yes|on)$/i.test(text);
        if (env.type === "FLOAT") return Number.parseFloat(text) || 0;
        return Number.parseInt(text, 10) || 0;
    }
    function primary() {
        if (peek("num")) return list[at++].v;
        if (peek("hex")) return list[at++].v;
        if (peek("option")) return option(list[at++]);
        if (peek("(")) { at++; const v = binary(0); take(")"); return v; }
        if (peek("-")) { at++; return -asNumber(primary()); }
        if (peek("+")) { at++; return asNumber(primary()); }
        if (peek("~")) { at++; return ~asNumber(primary()); }
        if (peek("!") || word("NOT")) { at++; return !asNumber(primary()); }
        if (peek("@")) {
            at++;
            const address = asNumber(primary());
            if (!env.read) throw new Unsupported("a read of the memory");
            return env.read(env.type, address >>> 0);
        }
        if (word("TRUE")) { at++; return true; }
        if (word("FALSE")) { at++; return false; }
        if (word("ZENDEF")) {
            at++;
            take("(");
            const all = [binary(0)];
            while (peek(",")) { at++; all.push(binary(0)); }
            take(")");
            if (all.length !== 4) throw new Unsupported("ZenDef needs 4 values");
            return all[ZENDEF[env.engine]];
        }
        if (peek("name")) {
            const n = upper(list[at].v);
            if (env.vars.has(n)) { at++; return env.vars.get(n); }
            if (at + 1 < list.length && list[at + 1].k === "(") throw new Unsupported(`the function ${list[at].v} of Union`);
            throw new Unsupported(`"${list[at].v}" is not known`);
        }
        throw new Unsupported(at < list.length ? `"${list[at].k}"` : "a value is missing");
    }
    function apply(op, a, b) {
        if (op === "==" || op === "!=") {
            const same = typeof a === "string" || typeof b === "string" ? upper(a) === upper(b) : asNumber(a) === asNumber(b);
            return op === "==" ? same : !same;
        }
        const x = asNumber(a), y = asNumber(b);
        switch (op) {
            case "||": return !!x || !!y;
            case "&&": return !!x && !!y;
            case "|": return x | y;
            case "^": return x ^ y;
            case "&": return x & y;
            case "<": return x < y;
            case ">": return x > y;
            case "<=": return x <= y;
            case ">=": return x >= y;
            case "<<": return x << y;
            case ">>": return x >> y;
            case "+": return x + y;
            case "-": return x - y;
            case "*": return x * y;
            case "/": if (y === 0) throw new Unsupported("a division by 0"); return env.type === "FLOAT" ? x / y : Math.trunc(x / y);
            case "%": if (y === 0) throw new Unsupported("a division by 0"); return x % y;
        }
        throw new Unsupported(`"${op}"`);
    }
    function binary(level) {
        if (level >= BINARY.length) return primary();
        let v = binary(level + 1);
        for (;;) {
            let op = at < list.length && BINARY[level].includes(list[at].k) ? list[at].k : null;
            if (op === null && level === 0 && word("OR")) op = "||";
            if (op === null && level === 1 && word("AND")) op = "&&";
            if (op === null) return v;
            at++;
            v = apply(op, v, binary(level + 1));
        }
    }
    const v = binary(0);
    if (at < list.length) throw new Unsupported(`"${list[at].v ?? list[at].k}" is too much`);
    return v;
}

// ------------------------------------------------------------------------------------------------------------ the file
/// the text of a .patch: {patches: [{name, engines, matches, writes: [{type, address, value}], options: [{file, section, key, value}],
/// unsupported: [lines], line, disabled}], disabled: [names]}. `env`: {option(file, section, key), read(type, address)}, both may be missing.
function parsePatch(text, engine, env = {}) {
    const lines = String(text).replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n");
    const patches = [], disabled = [];
    let engines = null, current = null, inAssembler = false;
    // the blocks of IF: [{take: this branch is taken, done: a branch was taken, parent: the outer blocks are taken}]
    let conds = [];
    const live = () => conds.every(c => c.take);
    // an engine by the CRC32 of its program is not known here: such a block is left out
    const engineMatches = () => engines === null || engines.includes(engine);
    /// the names in the first brackets, the rest of the line is a comment: #engine [G2A] GOTHIC II NOTR  Gothic2.exe 2.6 (fix)
    const bracket = rest => { const m = /^\[([^\]]*)\]/.exec(rest); return m ? m[1] : rest.split(/\s+/)[0] || ""; };
    const list = rest => bracket(rest).split(",").map(x => upper(x.trim())).filter(x => x);
    const condition = (body, vars) => {
        const t = /^(INT|FLOAT|BOOL|HEX)\b\s*(.*)$/i.exec(body);
        return !!evaluate(tokens(t ? t[2] : body), { engine, type: t ? upper(t[1]) : "INT", vars, option: env.option, read: env.read });
    };
    for (let n = 0; n < lines.length; n++) {
        const line = lines[n].replace(/\/\/.*$/, "").replace(/;(\s.*)?$/, "").trim();
        if (line === "") continue;
        const head = /^#\s*(\/?)\s*(\w+)\s*(.*)$/.exec(line);
        if (head) {
            const close = head[1] === "/", word = upper(head[2]), rest = head[3].trim();
            if (word === "ASSEMBLER") {
                inAssembler = !close;
                if (current && !close && live()) current.unsupported.push(`${n + 1}: #assembler`);
                continue;
            }
            if (inAssembler) continue;
            if (word === "ENGINE") { engines = close ? null : list(rest); continue; }
            if (word === "DISABLE" && !close) { disabled.push(...list(rest)); continue; }
            if (word === "PATCH") {
                conds = [];
                if (close) { current = null; continue; }
                const words = rest.replace(/^static\b\s*/i, "");
                const name = bracket(words).trim() || `(line ${n + 1})`;
                current = { name, engines, matches: engineMatches(), writes: [], options: [], unsupported: [], line: n + 1, vars: new Map() };
                patches.push(current);
                continue;
            }
            if (current && live()) current.unsupported.push(`${n + 1}: #${head[2]}`);
            continue;
        }
        if (inAssembler || current === null) continue;
        const where = `${n + 1}: ${line}`;
        const first = /^(\w+)\b\s*(.*)$/.exec(line), w = first ? upper(first[1]) : "";
        // the blocks of IF go on also when a condition cannot be told: its lines are left out, and the patch with them
        if (w === "END" || w === "ENDIF") {
            if (conds.length === 0) current.unsupported.push(`${where} (END without IF)`); else conds.pop();
            continue;
        }
        const elseIf = w === "ELSEIF" || (w === "ELSE" && /^IF\b/i.test(first[2]));
        if (w === "IF" || w === "ELSE" || elseIf) {
            const c = w === "IF" ? { take: false, done: false, parent: live() } : conds[conds.length - 1];
            if (c === undefined) { current.unsupported.push(`${where} (${w} without IF)`); continue; }
            if (w === "IF") conds.push(c);
            if (w === "ELSE" && !elseIf) { c.take = c.parent && !c.done; c.done = true; continue; }
            const body = w === "IF" || w === "ELSEIF" ? first[2] : first[2].replace(/^IF\b\s*/i, "");
            c.take = false;
            if (c.parent && !c.done) {
                try { c.take = condition(body, current.vars); }
                catch (e) { if (!(e instanceof Unsupported)) throw e; current.unsupported.push(`${where} (${e.message})`); }
            }
            c.done = c.done || c.take;
            continue;
        }
        if (!live()) continue;
        try {
            const s = /^(HEX|INT|FLOAT|BOOL)\s+(.+?)\s*=\s*(.+)$/i.exec(line);
            if (s === null || !TYPES.has(upper(s[1]))) throw new Unsupported("");
            const type = upper(s[1]), target = s[2].trim(), expr = s[3].trim();
            const ctx = { engine, type, vars: current.vars, option: env.option, read: env.read };
            const bytes = text => {
                const all = text.trim() === "" ? [] : text.trim().split(/\s+/).map(b => /^[0-9a-f]{2}$/i.test(b) ? Number.parseInt(b, 16) : NaN);
                if (all.some(Number.isNaN)) throw new Unsupported("not a byte");
                return all;
            };
            const valueOf = () => {
                const v = evaluate(tokens(expr), ctx);
                if (type === "HEX") { if (typeof v !== "string") throw new Unsupported("HEX needs the bytes in ''"); return bytes(v); }
                if (typeof v === "string") throw new Unsupported("a text is not a number");
                if (type === "BOOL") return v ? 1 : 0;
                if (type === "FLOAT") return Number(v);
                return Number(v) | 0;
            };
            if (target.startsWith("@")) {
                const t = tokens(target);
                if (t.length === 1 && t[0].k === "option") {
                    current.options.push({ file: t[0].file, section: t[0].section, key: t[0].key, value: valueOf() });
                    continue;
                }
                if (t.length < 2 || t[0].k !== "@") throw new Unsupported("");
                const address = evaluate(t.slice(1), { ...ctx, type: "INT" });
                if (typeof address !== "number") throw new Unsupported("not an address");
                current.writes.push({ type, address: address >>> 0, value: valueOf() });
                continue;
            }
            if (!/^[A-Za-z_]\w*$/.test(target)) throw new Unsupported("");
            current.vars.set(upper(target), valueOf());
        } catch (e) {
            if (!(e instanceof Unsupported)) throw e;
            current.unsupported.push(e.message ? `${where} (${e.message})` : where);
        }
    }
    for (const p of patches) { p.disabled = disabled.includes(upper(p.name)); delete p.vars; }
    return { patches, disabled };
}

// ------------------------------------------------------------------------------------------------------------ all the files
/// how a patch stands here: "written" (its data in the memory of the plugins), "code" (it changes the code of the old engine), the kinds
/// of lib/patchinfo.js (engine, same, own, unused, mod, missing), "disabled", "unsupported" (lines that are not read here), "waiting"
/// (for the program of the game)
const GOOD = new Set(["written", "code", "engine", "same", "own", "unused", "mod", "disabled", "waiting"]);

/// the parts of the program with code: [[begin, end]], by the sections of its header (at 0x400000 in the memory of the plugins)
function codeRanges(union) {
    const base = 0x400000, u16 = a => union.u8(a) | (union.u8(a + 1) << 8);
    if (u16(base) !== 0x5A4D) return null;
    const pe = base + union.i32(base + 0x3C);
    if (union.i32(pe) !== 0x4550) return null;
    const count = u16(pe + 6), table = pe + 24 + u16(pe + 20), out = [];
    for (let i = 0; i < count && i < 96; i++) {
        const s = table + i * 40, size = Math.max(union.i32(s + 8), union.i32(s + 16)), at = union.i32(s + 12), flags = union.i32(s + 36) >>> 0;
        // IMAGE_SCN_CNT_CODE or IMAGE_SCN_MEM_EXECUTE
        if ((flags & 0x20) !== 0 || (flags & 0x20000000) !== 0) out.push([base + at, base + at + size]);
    }
    return out;
}
const sizeOf = w => w.type === "HEX" ? w.value.length : 4;
/// a patch changes code: #assembler, a function of Union that writes code, or a write into a part of the program with code
const changesCode = (p, code) => p.unsupported.some(u => /#assembler|\bCALL\s*\(/i.test(u)) ||
    (code !== null && p.writes.some(w => code.some(([b, e]) => w.address < e && w.address + sizeOf(w) > b)));

/// the .patch files that the game lists, and the known ones of the modifications in System/ of a volume, which the program of 0.9.8
/// does not list (New Balance has 14 there): {name, where, path}
function patchFiles(union) {
    const files = typeof union.patches === "function" ? union.patches().slice() : [];
    const have = new Set(files.map(f => upper(f.name)));
    for (const name of KNOWN_FILES) {
        const path = `SYSTEM/${name}`;
        if (!have.has(name) && union.text(path) !== null) files.push({ name, where: "a volume", path });
    }
    return files;
}

/// all the .patch files: `union` {patches(), text(path), setting(section, key), u8, i32, f32}, `ready` the program is in the memory of
/// the plugins. Returns [{name, state, detail, patches: [{name, state, note}]}]; `rules` on the array: the rules of the game of the
/// patches that the mod makes (lib/patchrules.js)
function applyPatches({ union, game, ready, log = () => { } }) {
    const engine = programOf(game), out = [];
    out.rules = new Set();
    if (typeof union.patches !== "function") return out;
    const env = {
        // Gothic.ini is the .ini of the game; SystemPack.ini and the others are not read by OpenGothic
        option: (file, section, key) => file === "GAME" && typeof union.setting === "function" ? union.setting(section, key) : null,
        read: ready ? (type, address) => type === "FLOAT" ? union.f32(address) : type === "BOOL" || type === "HEX" ? union.u8(address) : union.i32(address) : undefined,
    };
    const parsed = patchFiles(union).map(f => ({ file: f, text: union.text(f.path) })).map(x => ({ ...x, result: x.text === null ? null : parsePatch(x.text, engine, env) }));
    // without the header of the program (it is not there yet) every write is taken for code: nothing is written then
    const code = ready ? codeRanges(union) : null;
    // #disable of one file turns off the patch of the same name in every file
    const disabled = new Set(parsed.flatMap(x => x.result ? x.result.disabled : []));
    for (const { file, result } of parsed) {
        const name = file.name;
        if (result === null) { out.push({ name, state: "failed", detail: "it cannot be read", patches: [] }); continue; }
        const states = [];
        let written = 0;
        for (const p of result.patches) {
            if (!p.matches) continue;
            const known = knownPatch(p.name);
            const note = (state, text) => states.push({ name: p.name, state, note: text });
            if (disabled.has(upper(p.name))) { note("disabled", ""); continue; }
            // a rule of the game that the mod makes: its code is not written, the plugins would run it in the hits otherwise
            if (known && known.kind === "mod") { out.rules.add(known.rule); note("mod", known.note); continue; }
            const isCode = changesCode(p, code) || (ready && code === null && p.writes.length > 0);
            if (isCode) { note(known ? known.kind : "code", known ? known.note : "it changes the code of the old engine, OpenGothic does not run it"); continue; }
            if (p.unsupported.length === 0 && p.writes.length > 0) {
                if (!ready) { note("waiting", `${p.writes.length} writes`); continue; }
                try {
                    for (const w of p.writes) {
                        if (w.type === "HEX") w.value.forEach((b, i) => union.u8(w.address + i, b));
                        else if (w.type === "FLOAT") union.f32(w.address, w.value);
                        else union.i32(w.address, w.value);
                    }
                    written += p.writes.length;
                } catch (e) {
                    note("unsupported", e.message);
                    continue;
                }
            }
            if (known) note(known.kind, known.note);
            else if (p.unsupported.length > 0) note("unsupported", `${p.unsupported.slice(0, 2).join("; ")}${p.unsupported.length > 2 ? "; ..." : ""}`);
            else note("written", `${p.writes.length} writes${p.options.length ? `, ${p.options.length} options of .ini files (not for OpenGothic)` : ""}`);
        }
        const bad = states.filter(s => !GOOD.has(s.state)).length, good = states.length - bad;
        const state = states.length === 0 ? "skipped" : states.some(s => s.state === "waiting") ? "waiting" : bad === 0 ? "applied" : good > 0 ? "part" : "failed";
        const detail = [states.length === 0 ? `nothing for ${engine}` : written > 0 ? `${written} writes in the program of the game (only the DLL plugins run it)` : "",
            ...states.filter(s => s.state !== "written").map(s => `${s.name}: ${LABEL[s.state] || s.state}${s.note ? " (" + s.note + ")" : ""}`)].filter(x => x).join(", ");
        out.push({ name, state, detail, patches: states });
        log(`the patch ${name}: ${state}${detail ? ", " + detail : ""}`);
    }
    return out;
}

const LABEL = {
    code: "not needed in OpenGothic", engine: "not needed in OpenGothic", same: "OpenGothic does so", own: "OpenGothic has its own", unused: "not used by the modification",
    mod: "made by the mod", missing: "not in OpenGothic", disabled: "disabled",
    unsupported: "not done", waiting: "waits for the program of the game"
};

exports.parsePatch = parsePatch;
exports.applyPatches = applyPatches;
exports.programOf = programOf;
/// an expression of a patch, for the tests
exports.evaluate = (text, env = {}) => evaluate(tokens(text), { engine: "G2A", type: "INT", vars: new Map(), ...env });
