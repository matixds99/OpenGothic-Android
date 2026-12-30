// A compiler of Daedalus for the scripts that the plugins of Union bring: zParserExtender (System/Autorun/*.d) and Ninja
// (Ninja/<PATCH>/ in a volume). On the PC they are compiled into the parser of Gothic2.exe in the memory when the game starts;
// here into the scripts of OpenGothic, through the object `parser` (common/scripting/game/game_parser.cpp) while a DAT is
// loaded. The files of the game stay as they are, and without this module nothing is compiled.
//
// The bytecode is the one of the compiler of Gothic, so that the scripts of the game, Ikarus (its loops look for `PUSHV END`
// after `BL WHILE`) and the engine read it as theirs:
//  - a binary operation pushes the right operand first, then the left one (the machine takes `a` from the top);
//  - an assignment pushes the value first, then the reference (PUSHV, PUSHVI for an instance; GMOVI before a member);
//  - a function pops its parameters into their symbols, the last one first, and ends with RSR;
//  - a string in the code is a constant of its own (the byte 0xFF and a number, as the original compiler names them), a float in
//    the code is PUSHI with its bits, a function or an instance where a number is wanted is PUSHI with the index of its symbol;
//  - && and || are not short: both sides are evaluated (AND, ORR);
//  - the value of a call that is not used stays on the stack, as in the original; only in a native `while` it goes into a
//    hidden variable, so that a loop does not fill the stack.
// A hooked function (zParserExtender with MergeMode) keeps its symbol and gets the new code; the old code is NAME_OLD with copies
// of the parameters and locals, and every BL of the old address goes to the new one. Ninja replaces without NAME_OLD.
"use strict";

const T = { VOID: 0, FLOAT: 1, INT: 2, STRING: 3, CLASS: 4, FUNC: 5, PROTOTYPE: 6, INSTANCE: 7 };
const F = { CONST: 1, RETURN: 2, MEMBER: 4, EXTERNAL: 8 };
const OP = {
    ADD: 0, SUB: 1, MUL: 2, DIV: 3, MOD: 4, OR: 5, ANDB: 6, LT: 7, GT: 8, MOVI: 9, ORR: 11, AND: 12, LSL: 13, LSR: 14, LTE: 15,
    EQ: 16, NEQ: 17, GTE: 18, ADDMOVI: 19, SUBMOVI: 20, MULMOVI: 21, DIVMOVI: 22, PLUS: 30, NEGATE: 31, NOT: 32, CMPL: 33,
    NOP: 45, RSR: 60, BL: 61, BE: 62, PUSHI: 64, PUSHV: 65, PUSHVI: 67, MOVS: 70, MOVSS: 71, MOVVF: 72, MOVF: 73, MOVVI: 74,
    B: 75, BZ: 76, GMOVI: 80, PUSHVV: 245,
};
const BINARY = {
    "+": OP.ADD, "-": OP.SUB, "*": OP.MUL, "/": OP.DIV, "%": OP.MOD, "|": OP.OR, "&": OP.ANDB, "<": OP.LT, ">": OP.GT,
    "<<": OP.LSL, ">>": OP.LSR, "<=": OP.LTE, "==": OP.EQ, "!=": OP.NEQ, ">=": OP.GTE, "||": OP.ORR, "&&": OP.AND,
};
const LEVELS = [["||"], ["&&"], ["|"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]];
const TYPE_TEXT = ["void", "float", "int", "string", "class", "func", "prototype", "instance"];
const a = (t) => (t === T.INT || t === T.INSTANCE ? "an " : "a ") + TYPE_TEXT[t];

/// the byte 0xFF of the names of the generated constants, as the bridge gives the texts of the game (code page 1250: U+02D9)
const GENERATED = "\u02D9";

class CompileError extends Error {
    constructor(line, text) { super(text); this.line = line; }
}
const fail = (line, text) => { throw new CompileError(line, text); };
const upper = (s) => s.replace(/[a-z]/g, c => c.toUpperCase());

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const floatBits = (f) => { f32[0] = f; return u32[0]; };

// ------------------------------------------------------------------------------------------------------------------ lexer
const OPS2 = ["==", "!=", "<=", ">=", "&&", "||", "<<", ">>", "+=", "-=", "*=", "/="];
const nameStart = (c) => /[A-Za-z_]/.test(c) || c.charCodeAt(0) >= 0x80;
const nameChar = (c) => nameStart(c) || /[0-9@^]/.test(c);

function lex(s) {
    const out = [];
    let line = 1, i = 0;
    const push = (type, text, extra) => out.push({ type, text, line, ...extra });
    while (i < s.length) {
        const c = s[i];
        if (c === "\n") { line++; i++; continue; }
        if (c <= " ") { i++; continue; }
        if (c === "/" && s[i + 1] === "/") { while (i < s.length && s[i] !== "\n") i++; continue; }
        if (c === "/" && s[i + 1] === "*") {
            const at = line;
            i += 2;
            while (i + 1 < s.length && !(s[i] === "*" && s[i + 1] === "/")) { if (s[i] === "\n") line++; i++; }
            if (i + 1 >= s.length) fail(at, "a comment /* without its end");
            i += 2;
            continue;
        }
        if (c === '"') {
            let e = i + 1;
            while (e < s.length && s[e] !== '"' && s[e] !== "\n") e++;
            if (s[e] !== '"') fail(line, "a string without its end");
            push("str", s.slice(i + 1, e));
            i = e + 1;
            continue;
        }
        if (c >= "0" && c <= "9") {
            const m = /^0[xX][0-9a-fA-F]+/.exec(s.slice(i, i + 12)) || /^\d+(\.\d*)?([eE][+-]?\d+)?/.exec(s.slice(i, i + 40));
            const text = m[0];
            if (/^0[xX]/.test(text)) push("int", text, { value: Number.parseInt(text.slice(2), 16) | 0 });
            else if (/[.eE]/.test(text)) push("float", text, { value: Number.parseFloat(text) });
            else push("int", text, { value: Number(BigInt.asIntN(32, BigInt(text))) });
            i += text.length;
            continue;
        }
        if (nameStart(c)) {
            let e = i;
            while (e < s.length && nameChar(s[e])) e++;
            push("name", upper(s.slice(i, e)));
            i = e;
            continue;
        }
        const two = s.slice(i, i + 2);
        if (OPS2.includes(two)) { push("op", two); i += 2; continue; }
        if (!"+-*/%<>=!~&|(){}[];,.:".includes(c)) fail(line, `a sign that is not of Daedalus: '${c}'`);
        push("op", c);
        i++;
    }
    out.push({ type: "end", text: "", line });
    return out;
}

// ----------------------------------------------------------------------------------------------------------------- parser
function parseFile(text, { nativeWhile = false, externals = false, ns = [], file = 0 } = {}) {
    const t = lex(text);
    let at = 0, loops = 0;
    const space = ns.slice();
    const decls = [];
    const peek = (k = 0) => t[Math.min(at + k, t.length - 1)];
    const next = () => { const r = t[at]; if (at + 1 < t.length) at++; return r; };
    const isOp = (o, k = 0) => peek(k).type === "op" && peek(k).text === o;
    const isWord = (w, k = 0) => peek(k).type === "name" && peek(k).text === w;
    const takeOp = (o) => { if (!isOp(o)) return false; next(); return true; };
    const describe = (k) => k.type === "end" ? "the end of the file" : k.type === "str" ? "a string" :
        k.type === "int" || k.type === "float" ? "a number" : `'${k.text}'`;
    const expectOp = (o) => { if (!takeOp(o)) fail(peek().line, `'${o}' was expected, not ${describe(peek())}`); };
    const name = () => { if (peek().type !== "name") fail(peek().line, `a name was expected, not ${describe(peek())}`); return next().text; };
    const qualified = () => {
        let r = "";
        while (isOp(":")) { next(); r += ":"; }
        r += name();
        while (isOp(":") && peek(1).type === "name") { next(); r += ":" + next().text; }
        return r;
    };
    const semis = () => { while (takeOp(";")); };
    const arraySize = () => { if (!takeOp("[")) return null; const e = expression(); expectOp("]"); return e; };

    function declaration(to, local) {
        let ext = false;
        if (isWord("EXTERN")) { next(); ext = true; }
        const line = peek().line;
        const base = { line, ext, ns: space.slice(), file };
        if (isWord("VAR") || isWord("CONST")) {
            const isConst = next().text === "CONST";
            const type = qualified();
            do {
                const d = { ...base, kind: isConst ? "const" : "var", type, name: qualified(), size: arraySize(), init: [], array: false };
                if (isConst) {
                    expectOp("=");
                    if (takeOp("{")) { d.array = true; do d.init.push(expression()); while (takeOp(",")); expectOp("}"); }
                    else d.init.push(expression());
                } else if (local && takeOp("=")) d.init.push(expression());
                to.push(d);
            } while (takeOp(","));
            expectOp(";");
            return;
        }
        if (local) fail(line, "only var and const are declared in a function");
        if (isWord("FUNC")) {
            next();
            const d = { ...base, kind: "func", type: qualified(), name: qualified(), params: [] };
            expectOp("(");
            if (!isOp(")")) {
                do {
                    if (!isWord("VAR")) fail(peek().line, "a parameter begins with var");
                    next();
                    d.params.push({ line: peek().line, type: qualified(), name: name(), size: arraySize() });
                } while (takeOp(","));
            }
            expectOp(")");
            // a function without a body: one of the engine, a mod answers for it (scripts.define)
            if (externals && takeOp(";")) d.external = true; else body(d);
            to.push(d);
            return;
        }
        if (isWord("CLASS")) {
            next();
            const d = { ...base, kind: "class", name: qualified(), params: [] };
            expectOp("{");
            while (!takeOp("}")) {
                if (takeOp(";")) continue;
                if (!isWord("VAR")) fail(peek().line, "a class has only var");
                next();
                const type = qualified();
                do d.params.push({ line: peek().line, type, name: name(), size: arraySize() }); while (takeOp(","));
                expectOp(";");
            }
            semis();
            to.push(d);
            return;
        }
        if (isWord("PROTOTYPE") || isWord("INSTANCE")) {
            const proto = next().text === "PROTOTYPE";
            const names = [qualified()];
            while (!proto && takeOp(",")) names.push(qualified());
            expectOp("(");
            const parent = qualified();
            expectOp(")");
            const kind = proto ? "prototype" : "instance";
            if (isOp("{")) {
                if (names.length > 1) fail(line, "a list of instances has no body");
                const d = { ...base, kind, name: names[0], parent };
                body(d);
                to.push(d);
                return;
            }
            expectOp(";");
            for (const n of names) to.push({ ...base, kind, name: n, parent, body: [], hasBody: false });
            return;
        }
        fail(line, `a declaration was expected, not ${describe(peek())}`);
    }

    function body(d) { expectOp("{"); d.hasBody = true; d.body = block(); semis(); }

    function block() {
        const b = [];
        while (!takeOp("}")) {
            if (peek().type === "end") fail(peek().line, "a block without its end }");
            statement(b);
        }
        return b;
    }

    function statement(b) {
        if (takeOp(";")) return;
        const line = peek().line;
        if (isWord("VAR") || isWord("CONST")) {
            const ds = [];
            declaration(ds, true);
            for (const d of ds) b.push({ kind: "local", line: d.line, decl: d });
            return;
        }
        if (isWord("IF")) {
            next();
            const s = { kind: "if", line, branches: [], elseBody: null };
            for (;;) {
                const cond = expression();
                expectOp("{");
                s.branches.push([cond, block()]);
                if (isWord("ELSE") && isWord("IF", 1)) { next(); next(); continue; }
                if (isWord("ELSE")) { next(); expectOp("{"); s.elseBody = block(); }
                break;
            }
            semis();
            b.push(s);
            return;
        }
        if (isWord("RETURN")) {
            next();
            const s = { kind: "return", line, value: isOp(";") ? null : expression() };
            expectOp(";");
            b.push(s);
            return;
        }
        if (nativeWhile && isWord("WHILE")) {
            next();
            const s = { kind: "while", line, value: expression() };
            expectOp("{");
            loops++;
            s.body = block();
            loops--;
            semis();
            b.push(s);
            return;
        }
        if (nativeWhile && loops > 0 && (isWord("BREAK") || isWord("CONTINUE")) && isOp(";", 1)) {
            b.push({ kind: next().text === "BREAK" ? "break" : "continue", line });
            next();
            return;
        }
        const e = expression();
        if (["=", "+=", "-=", "*=", "/="].some(o => isOp(o))) {
            if (e.kind !== "name") fail(line, "only a variable can be assigned");
            const op = next().text;
            b.push({ kind: "assign", line, target: e, op, value: expression() });
        } else b.push({ kind: "expr", line, value: e });
        expectOp(";");
    }

    function expression(level = 0) {
        if (level === LEVELS.length) return unary();
        let l = expression(level + 1);
        while (peek().type === "op" && LEVELS[level].includes(peek().text)) {
            const line = peek().line, op = next().text;
            l = { kind: "binary", line, op, args: [l, expression(level + 1)] };
        }
        return l;
    }

    function unary() {
        if (["-", "!", "~", "+"].some(o => isOp(o))) {
            const line = peek().line, op = next().text;
            return { kind: "unary", line, op, args: [unary()] };
        }
        return primary();
    }

    function primary() {
        const k = peek(), line = k.line;
        if (k.type === "int" || k.type === "float") { next(); return { kind: k.type, line, value: k.value }; }
        if (k.type === "str") { next(); return { kind: "str", line, value: k.text }; }
        if (takeOp("(")) { const r = expression(); expectOp(")"); return r; }
        if (k.type === "name" || isOp(":")) {
            const n = qualified();
            if (takeOp("(")) {
                const args = [];
                if (!isOp(")")) do args.push(expression()); while (takeOp(","));
                expectOp(")");
                return { kind: "call", line, name: n, args };
            }
            const e = { kind: "name", line, name: n, member: null, index: null };
            if (takeOp(".")) e.member = name();
            if (takeOp("[")) { e.index = expression(); expectOp("]"); }
            return e;
        }
        fail(line, `an expression was expected, not ${describe(k)}`);
    }

    // META { ... }; is read by readMeta
    if (isWord("META") && isOp("{", 1)) {
        while (peek().type !== "end" && !isOp("}")) next();
        expectOp("}");
        semis();
    }
    const topLevel = () => {
        if (takeOp(";")) return;
        if (isWord("NAMESPACE")) {
            next();
            space.push(name());
            expectOp("{");
            while (!isOp("}")) {
                if (peek().type === "end") fail(peek().line, `the namespace ${space[space.length - 1]} has no end`);
                topLevel();
            }
            next();
            semis();
            space.pop();
            return;
        }
        declaration(decls, false);
    };
    while (peek().type !== "end") topLevel();
    return decls;
}

/// META { Parser = Game; Engine = G2A; ... }; at the beginning of a file of zParserExtender, the names in upper case
function readMeta(text) {
    const m = { present: false, parser: "", engine: [], mods: [], after: [], usings: [], nameSpace: "", mergeMode: -1, nativeWhile: -1 };
    const r = /^\uFEFF?\s*META\s*\{([^}]*)\}/i.exec(text);
    if (r === null) return m;
    m.present = true;
    const list = (v) => v.split(",").map(x => upper(x.trim())).filter(x => x !== "");
    for (const entry of r[1].split(";")) {
        const eq = entry.indexOf("=");
        if (eq < 0) continue;
        const key = upper(entry.slice(0, eq).trim()), val = entry.slice(eq + 1).trim(), up = upper(val);
        const yes = up === "1" || up === "TRUE" ? 1 : up === "0" || up === "FALSE" ? 0 : -1;
        if (key === "PARSER") m.parser = up;
        else if (key === "ENGINE") m.engine = list(val);
        else if (key === "MOD") m.mods = list(val);
        else if (key === "AFTER") m.after = list(val);
        else if (key === "USING") m.usings = list(val);
        else if (key === "NAMESPACE") m.nameSpace = up;
        else if (key === "MERGEMODE") m.mergeMode = yes;
        else if (key === "NATIVEWHILE") m.nativeWhile = yes;
    }
    return m;
}

// -------------------------------------------------------------------------------------------------------- the script
/// What the compiler sees of the script that is loaded: the symbols of `parser.symbols()`, the values on demand, the code.
/// Every change waits here and goes to the parser at once, with `changes()`.
/// The names of the symbols: a table of hashes over the names of the DAT (a Map of 270 000 names takes 27 MB in QuickJS), and over
/// it the names that the compiler has given, taken away or moved
class NameIndex {
    constructor(names) {
        this.names = names;
        let cap = 16;
        while (cap < names.length * 2) cap *= 2;
        this.mask = cap - 1;
        this.slots = new Int32Array(cap).fill(-1);
        for (let i = 0; i < names.length; i++) {
            let h = NameIndex.hash(names[i]) & this.mask;
            while (this.slots[h] >= 0 && names[this.slots[h]] !== names[i]) h = (h + 1) & this.mask;
            this.slots[h] = i;                                   // the same name twice: the last one, as Map.set
        }
        this.over = new Map();                                   // name -> index, -1: the name is not there any more
    }
    static hash(s) { let h = 0x811C9DC5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
    get(name) {
        const o = this.over.get(name);
        if (o !== undefined) return o < 0 ? undefined : o;
        let h = NameIndex.hash(name) & this.mask;
        for (let i = this.slots[h]; i >= 0; h = (h + 1) & this.mask, i = this.slots[h]) if (this.names[i] === name) return i;
        return undefined;
    }
    set(name, i) { this.over.set(name, i); }
    delete(name) { this.over.set(name, -1); }
}

const FIELDS = ["type", "flags", "count", "parent", "address", "rtype"];

/// [[name, type, flags, count, parent, address, rtype]] (parser.symbols()) as {names, data}, what parser.table() gives. With `consume` the
/// arrays of the list are let go one by one: the list of New Balance takes 77 MB, and it is not kept beside the table
function packSymbols(list, consume = false) {
    const n = list.length, names = new Array(n), data = new Int32Array(n * 6);
    for (let i = 0; i < n; i++) {
        const s = list[i];
        names[i] = s[0];
        for (let k = 0; k < 6; k++) data[i * 6 + k] = s[k + 1];
        if (consume) list[i] = undefined;
    }
    if (consume) list.length = 0;
    return { names, data };
}

/// The symbols of a DAT and its code. `symbols`: what parser.symbols() gives, [[name, type, flags, count, parent, address, rtype]], or
/// parser.table(), {names, data: Int32Array of type, flags, count, parent, address, rtype for each symbol}. The symbols of the DAT stay
/// in the table; a symbol becomes an object only when the compiler takes it (sym, find) or makes it (push). New Balance has 270 000
/// symbols: as objects they did not fit into the memory of the mods.
class Script {
    constructor(symbols, valueOf, code) {
        const t = Array.isArray(symbols) ? packSymbols(symbols) : symbols;
        this.names = t.names;
        this.data = t.data;
        this.base = this.names.length;
        this.taken = new Map();                         // index -> the object of a symbol of the DAT
        this.added = [];                                // the new symbols, from the index `base` on
        this.valueOf = valueOf;
        this.oldValues = new Map();                     // "index:at" -> value, of the symbols that were there
        // the code: a Uint8Array, or a function that gives it when it is needed first (not in the same moment as the symbols)
        this.bytes = typeof code === "function" ? null : code;
        this.loadCode = typeof code === "function" ? code : null;
        this.tails = []; this.tailLength = 0; this.relinks = [];        // what has been compiled and is not in `bytes` yet, see append
        this.byName = new NameIndex(this.names);
        this.strings = 10000;
        for (const name of this.names) {
            if (name.charCodeAt(0) !== 0x2D9) continue;
            const m = /^\u02D9(\d+)$/.exec(name);
            if (m) this.strings = Math.max(this.strings, Number(m[1]) + 1);
        }
    }
    /// the code of the DAT, before what waits in `tails` and `relinks`
    get before() { if (this.bytes === null) { this.bytes = this.loadCode(); this.loadCode = null; } return this.bytes; }
    /// how long the code is with everything that has been compiled
    get codeLength() { return this.before.length + this.tailLength; }
    /// One compile adds its code, and the code from before goes to it: `moved` old address -> the new one, `remaps` old address of a function -> (symbol ->
    /// symbol) of its parameters and locals. The way over all the code takes most of a second on a phone (The Chronicles of Myrtana have 11 MB of it, and six
    /// scripts of this module), so it is gone once for all of them, when somebody wants the code
    append(out, moved, remaps) {
        const limit = this.codeLength;
        if (moved.size > 0 || remaps.length > 0) this.relinks.push({ limit, moved, remaps });
        this.tails.push(out);
        this.tailLength += out.length;
    }
    get code() {
        if (this.tails.length === 0) return this.before;
        const code = new Uint8Array(this.codeLength);
        code.set(this.before, 0);
        let end = this.before.length;
        for (const t of this.tails) { code.set(t, end); end += t.length; }
        if (this.relinks.length > 0) this.relink(code);
        this.bytes = code; this.tails = []; this.tailLength = 0; this.relinks = [];
        return code;
    }
    /// the code of every function, instance and prototype that was there: the calls (BL) of a hooked one go to the new code, and the old code that NAME_OLD
    /// runs takes its own parameters and locals. Each compile does it to the code that was there before it, not to its own
    relink(code) {
        const { relinks, data } = this, last = relinks[relinks.length - 1].limit, places = [];
        const add = address => { if (address >= 0 && address < last) places.push(address); };
        for (let i = 0, o = 0; i < this.base; i++, o += 6) {
            const type = data[o], flags = data[o + 1];
            if (type === T.PROTOTYPE || type === T.INSTANCE || (type === T.FUNC && (flags & F.CONST) && !(flags & (F.EXTERNAL | F.MEMBER)))) add(data[o + 4]);
        }
        for (const s of this.added) if (s.type === T.PROTOTYPE || s.type === T.INSTANCE || s.type === T.FUNC && this.isConst(s) && !this.isExternal(s) && !this.isMember(s)) add(s.address);
        for (const s of this.taken.values()) add(s.type === T.PROTOTYPE || s.type === T.INSTANCE || s.type === T.FUNC && this.isConst(s) && !this.isExternal(s) && !this.isMember(s) ? s.address : -1);
        for (const r of relinks) for (const a of r.moved.keys()) add(a);
        const starts = Int32Array.from(places).sort(), goes = new Set(relinks.flatMap(r => [...r.moved.keys()])), frames = new Set(relinks.flatMap(r => r.remaps.map(f => f.address)));
        const n = starts.length, BL = OP.BL;
        for (let r = 0; r < n; r++) {
            const start = starts[r], end = r + 1 < n ? starts[r + 1] : last, framed = frames.has(start);
            for (let at = start; at < end;) {
                const o = code[at], sz = SIZES[o];
                if (at + sz > last) break;
                if (o === BL) {
                    let to = code[at + 1] | code[at + 2] << 8 | code[at + 3] << 16 | code[at + 4] << 24;
                    if (goes.has(to)) {
                        for (const k of relinks) if (start < k.limit && k.moved.has(to)) to = k.moved.get(to);
                        write32(code, at + 1, to);
                    }
                } else if (framed && (o === OP.PUSHV || o === OP.PUSHVI || o === OP.PUSHVV || o === OP.GMOVI)) {
                    let to = read32(code, at + 1);
                    for (const k of relinks) for (const f of k.remaps) if (f.address === start && f.remap.has(to)) to = f.remap.get(to);
                    write32(code, at + 1, to);
                }
                at += sz;
            }
        }
    }
    /// how many symbols there are, the new ones too
    get size() { return this.base + this.added.length; }
    sym(i) {
        if (i >= this.base) return this.added[i - this.base];
        let s = this.taken.get(i);
        if (s === undefined) {
            const d = this.data, o = i * 6;
            s = { name: this.names[i], type: d[o], flags: d[o + 1], count: d[o + 2], parent: d[o + 3], address: d[o + 4], rtype: d[o + 5], index: i };
            this.taken.set(i, s);
        }
        return s;
    }
    /// a field of a symbol without making an object of it (the loops over all symbols)
    field(i, k) {
        if (i >= this.base) return this.added[i - this.base][FIELDS[k]];
        const s = this.taken.get(i);
        return s === undefined ? this.data[i * 6 + k] : s[FIELDS[k]];
    }
    nameOf(i) {
        if (i >= this.base) return this.added[i - this.base].name;
        const s = this.taken.get(i);
        return s === undefined ? this.names[i] : s.name;
    }
    push(s) { this.added.push(s); }
    truncate(size) { this.added.length = Math.max(0, size - this.base); }
    /// all the symbols as objects: for the tests and small scripts
    get syms() { return Array.from({ length: this.size }, (_, i) => this.sym(i)); }
    find(name) { const i = this.byName.get(name); return i === undefined ? null : this.sym(i); }
    isConst(s) { return (s.flags & F.CONST) !== 0; }
    isMember(s) { return (s.flags & F.MEMBER) !== 0; }
    isExternal(s) { return (s.flags & F.EXTERNAL) !== 0; }
    get(s, k) {
        if (s.values) return s.values[k];
        const key = `${s.index}:${k}`;
        if (this.oldValues.has(key)) return this.oldValues.get(key);
        return this.valueOf(s.index, k);
    }
    /// the changes for parser.apply
    changes() {
        const renames = [], addresses = [], parents = [], values = [];
        for (const [i, s] of [...this.taken].sort((a, b) => a[0] - b[0])) {
            if (s.name !== this.names[i]) renames.push([i, s.name]);
            if (s.address !== this.data[i * 6 + 4]) addresses.push([i, s.address]);
            if (s.parent !== this.data[i * 6 + 3]) parents.push([i, s.parent]);
        }
        for (const [key, v] of this.oldValues) { const [i, k] = key.split(":").map(Number); values.push([i, k, v]); }
        const symbols = this.added.map(s => ({
            name: s.name, type: s.type, flags: s.flags, count: s.count, parent: s.parent, address: s.address, rtype: s.rtype,
            generated: s.generated ? 1 : 0, classSize: s.classSize ?? -1, classOffset: s.classOffset ?? -1, memberOffset: s.memberOffset ?? -1,
            values: s.values && (s.type === T.INT || s.type === T.FLOAT || s.type === T.STRING) ? s.values : undefined,
        }));
        const code = this.code.buffer.byteLength === this.code.length ? this.code.buffer : this.code.slice().buffer;
        return { base: this.base, renames, symbols, values, addresses, parents, code };
    }
    get changed() {
        if (this.added.length > 0 || this.oldValues.size > 0) return true;
        for (const [i, s] of this.taken) if (s.name !== this.names[i] || s.address !== this.data[i * 6 + 4] || s.parent !== this.data[i * 6 + 3]) return true;
        return false;
    }
}

const size = (op) => op === OP.PUSHVV ? 6 : [OP.BL, OP.BZ, OP.B, OP.PUSHI, OP.BE, OP.PUSHV, OP.PUSHVI, OP.GMOVI].includes(op) ? 5 : 1;
const SIZES = Uint8Array.from({ length: 256 }, (_, op) => size(op));
const read32 = (c, at) => (c[at] | (c[at + 1] << 8) | (c[at + 2] << 16) | (c[at + 3] << 24)) >>> 0;
const write32 = (c, at, v) => { c[at] = v & 255; c[at + 1] = (v >>> 8) & 255; c[at + 2] = (v >>> 16) & 255; c[at + 3] = (v >>> 24) & 255; };

/// merge: "error" (zParserExtender without MergeMode), "hook" (with it: NAME_OLD), "replace" (Ninja)
function createCompiler(script) {
    const sc = script;
    const stats = { symbols: 0, functions: 0, hooked: 0, bytes: 0 };
    let tx = null;               // one compile: all of it or nothing
    let opt = null, metas = [], opts = [], names = [], cur = 0;
    let fn = null, scope = null, fnClass = -1, loopStack = [];

    // --------------------------------------------------------------------------------------------- changes
    const add = (def) => {
        const s = { flags: 0, count: 0, parent: -1, address: -1, rtype: T.VOID, ...def, name: upper(def.name), index: sc.size };
        if (!(s.flags & F.MEMBER) && (s.type === T.INT || s.type === T.FLOAT || s.type === T.STRING))
            s.values = new Array(s.count).fill(s.type === T.STRING ? "" : 0);
        sc.push(s);
        const old = sc.byName.get(s.name);
        sc.byName.set(s.name, s.index);
        tx.undo.push(() => { if (old === undefined) sc.byName.delete(s.name); else sc.byName.set(s.name, old); });
        tx.added++;
        return s.index;
    };
    const rename = (i, name) => {
        const s = sc.sym(i), old = s.name;
        if (sc.byName.get(old) === i) sc.byName.delete(old);
        const shadowed = sc.byName.get(name);
        s.name = name;
        sc.byName.set(name, i);
        tx.undo.push(() => {
            if (sc.byName.get(name) === i) { if (shadowed === undefined) sc.byName.delete(name); else sc.byName.set(name, shadowed); }
            s.name = old;
            sc.byName.set(old, i);
        });
    };
    const setField = (i, field, v) => { const s = sc.sym(i), old = s[field]; s[field] = v; tx.undo.push(() => { s[field] = old; }); };
    const setValue = (s, k, v) => {
        if (s.values) { const old = s.values[k]; s.values[k] = v; tx.undo.push(() => { s.values[k] = old; }); return; }
        const key = `${s.index}:${k}`, had = sc.oldValues.has(key), old = sc.oldValues.get(key);
        sc.oldValues.set(key, v);
        tx.undo.push(() => { if (had) sc.oldValues.set(key, old); else sc.oldValues.delete(key); });
    };
    /// a name that is free: NAME_OLD, the one of a hook before is NAME_OLD@1...
    const freeName = (name) => {
        const s = sc.find(name);
        if (s === null) return;
        for (let n = 1; ; n++) if (sc.find(`${name}@${n}`) === null) { rename(s.index, `${name}@${n}`); return; }
    };

    // --------------------------------------------------------------------------------------------- names
    const join = (ns, n, name) => ns.slice(0, n).map(x => x + ":").join("") + name;
    const declName = (name, ns, line) => {
        let up = 0;
        while (name[up] === ":") up++;
        if (up > ns.length) fail(line, `'${name}' goes higher than the namespaces`);
        return join(ns, ns.length - up, name.slice(up));
    };
    const resolveGlobal = (name, ns) => {
        let up = 0;
        while (name[up] === ":") up++;
        if (up > 0) return up > ns.length ? null : sc.find(join(ns, ns.length - up, name.slice(up)));
        for (let n = ns.length; n >= 0; n--) { const s = sc.find(join(ns, n, name)); if (s) return s; }
        for (const u of metas[cur].usings) { const s = sc.find(`${u}:${name}`); if (s) return s; }
        return null;
    };
    const resolve = (name, ns) => {
        if (scope !== null && !name.includes(":") && scope.has(name)) return sc.sym(scope.get(name));
        if (fnClass >= 0 && !name.includes(":")) { const m = sc.find(`${sc.sym(fnClass).name}.${name}`); if (m) return m; }
        return resolveGlobal(name, ns);
    };
    const need = (name, ns, line) => resolve(name, ns) || fail(line, `'${name}' is not known`);

    const classOf = (s) => {
        if (tx.declared.has(s.index) && tx.declared.get(s.index) >= 0) return tx.declared.get(s.index);
        if (s.type === T.INSTANCE && !sc.isConst(s) && s.parent === -1) {
            // the variables of the engine, when the compiler of the script has not written their class
            if (["SELF", "OTHER", "VICTIM", "HERO"].includes(s.name) && sc.find("C_NPC")) return sc.find("C_NPC").index;
            if (s.name === "ITEM" && sc.find("C_ITEM")) return sc.find("C_ITEM").index;
        }
        let p = s.type === T.CLASS ? s.index : s.parent;
        for (let depth = 0; p >= 0 && depth < 8; depth++) {
            const q = sc.sym(p);
            if (!q) return -1;
            if (q.type === T.CLASS) return p;
            p = q.parent;
        }
        return -1;
    };
    const member = (obj, name, line) => {
        const cls = classOf(obj);
        if (cls >= 0) return sc.find(`${sc.sym(cls).name}.${name}`) || fail(line, `the class ${sc.sym(cls).name} has no '${name}'`);
        let found = null;
        for (let i = 0; i < sc.size; i++) {
            if (!(sc.field(i, 1) & F.MEMBER)) continue;
            const n = sc.nameOf(i), dot = n.indexOf(".");
            if (dot >= 0 && n.slice(dot + 1) === name) {
                const s = sc.sym(i);
                if (found !== null && found.parent !== s.parent) fail(line, `the class of '${obj.name}' is not known and more classes have '${name}'`);
                found = s;
            }
        }
        return found || fail(line, `no class has '${name}'`);
    };
    const typeOf = (name, ns, line) => {
        const simple = { INT: T.INT, FLOAT: T.FLOAT, STRING: T.STRING, FUNC: T.FUNC, VOID: T.VOID, INSTANCE: T.INSTANCE }[name];
        if (simple !== undefined) return { dt: simple, cls: -1 };
        const s = resolveGlobal(name, ns);
        if (s === null || (s.type !== T.CLASS && s.type !== T.PROTOTYPE)) fail(line, `the type '${name}' is not known`);
        return { dt: T.INSTANCE, cls: classOf(s) };
    };

    // --------------------------------------------------------------------------------------------- constants
    const evalConst = (e, ns) => {
        switch (e.kind) {
            case "int": return { t: T.INT, v: e.value };
            case "float": return { t: T.FLOAT, v: e.value };
            case "str": return { t: T.STRING, v: e.value };
            case "name": {
                if (e.member) fail(e.line, "a member is not a constant");
                const s = need(e.name, ns, e.line);
                const idx = e.index ? evalInt(e.index, ns) : 0;
                if (s.type === T.INT || s.type === T.FLOAT || s.type === T.STRING) {
                    if (!sc.isConst(s) || sc.isMember(s)) fail(e.line, `'${e.name}' is not a constant`);
                    if (idx < 0 || idx >= s.count) fail(e.line, `the index ${idx} is outside of ${s.name}`);
                    return { t: s.type, v: sc.get(s, idx) };
                }
                return { t: T.INT, v: s.index };   // a function, an instance, a prototype, a class: its index
            }
            case "unary": {
                const x = evalConst(e.args[0], ns);
                if (x.t === T.FLOAT && (e.op === "-" || e.op === "+")) return { t: T.FLOAT, v: e.op === "-" ? -x.v : x.v };
                if (x.t !== T.INT) fail(e.line, `'${e.op}' only for an int`);
                return { t: T.INT, v: e.op === "-" ? (-x.v) | 0 : e.op === "!" ? (x.v ? 0 : 1) : e.op === "~" ? ~x.v : x.v };
            }
            case "binary": {
                const l = evalInt(e.args[0], ns), r = evalInt(e.args[1], ns), o = e.op;
                if ((o === "/" || o === "%") && r === 0) fail(e.line, "a division by zero");
                const v = o === "+" ? l + r : o === "-" ? l - r : o === "*" ? Math.imul(l, r) : o === "/" ? Math.trunc(l / r) : o === "%" ? l % r :
                    o === "|" ? l | r : o === "&" ? l & r : o === "<<" ? l << (r & 31) : o === ">>" ? l >> (r & 31) : o === "<" ? +(l < r) :
                    o === ">" ? +(l > r) : o === "<=" ? +(l <= r) : o === ">=" ? +(l >= r) : o === "==" ? +(l === r) : o === "!=" ? +(l !== r) :
                    o === "&&" ? +(l !== 0 && r !== 0) : +(l !== 0 || r !== 0);
                return { t: T.INT, v: v | 0 };
            }
            default: fail(e.line, "a call is not a constant");
        }
    };
    const evalInt = (e, ns) => { const v = evalConst(e, ns); if (v.t !== T.INT) fail(e.line, "a constant int was expected"); return v.v; };
    const countOf = (d) => {
        if (!d.size) return d.array ? d.init.length : 1;
        const n = evalInt(d.size, d.ns);
        if (n <= 0 || n > 4095) fail(d.line, `the size of an array is ${n}`);
        return n;
    };
    const setConst = (s, d, ns) => {
        if (d.init.length > s.count) fail(d.line, `'${d.name}' has ${s.count} values, not ${d.init.length}`);
        if (d.array && d.size && d.init.length !== s.count) fail(d.line, `'${d.name}' has ${s.count} values, the list ${d.init.length}`);
        d.init.forEach((e, i) => {
            const v = evalConst(e, ns);
            if (s.type === T.INT) { if (v.t !== T.INT) fail(d.line, `'${d.name}' is an int`); setValue(s, i, v.v); }
            else if (s.type === T.FLOAT) { if (v.t === T.STRING) fail(d.line, `'${d.name}' is a float`); setValue(s, i, v.v); }
            else if (s.type === T.STRING) { if (v.t !== T.STRING) fail(d.line, `'${d.name}' is a string`); setValue(s, i, v.v); }
            else fail(d.line, `a constant of the type ${TYPE_TEXT[s.type]} is not done`);
        });
    };

    // --------------------------------------------------------------------------------------------- declarations
    const newVariable = (full, d, isConst) => {
        const t = typeOf(d.type, d.ns, d.line);
        if (t.dt === T.VOID) fail(d.line, "a variable of the type void");
        if (isConst && t.dt === T.INSTANCE) fail(d.line, "a constant instance");
        const i = add({ name: full, type: t.dt, flags: isConst ? F.CONST : 0, count: countOf(d), parent: t.dt === T.INSTANCE ? t.cls : -1 });
        if (t.dt === T.INSTANCE) tx.declared.set(i, t.cls);
        return i;
    };
    const declareVar = (d) => {
        const full = declName(d.name, d.ns, d.line), old = sc.find(full);
        if (old === null) { newVariable(full, d, false); return; }
        if (d.ext) return;
        if (opt.merge === "error") fail(d.line, `'${full}' is there already (MergeMode is off)`);
        const t = typeOf(d.type, d.ns, d.line);
        if (old.type !== t.dt || sc.isConst(old) || sc.isMember(old)) fail(d.line, `'${full}' is there already as another kind of symbol`);
        if (countOf(d) > old.count) fail(d.line, `'${full}' has ${old.count} elements, a bigger array is not done`);
    };
    const declareConst = (d) => {
        const full = declName(d.name, d.ns, d.line), old = sc.find(full);
        if (old === null) { setConst(sc.sym(newVariable(full, d, true)), d, d.ns); return; }
        if (d.ext) return;
        if (opt.merge === "error") fail(d.line, `'${full}' is there already (MergeMode is off)`);
        const t = typeOf(d.type, d.ns, d.line);
        if (old.type !== t.dt || !sc.isConst(old) || sc.isMember(old)) fail(d.line, `'${full}' is there already as another kind of symbol`);
        if (countOf(d) !== old.count) fail(d.line, `'${full}' has ${old.count} elements, not ${countOf(d)}`);
        setConst(old, d, d.ns);
        tx.replaced.push(full);
    };
    const declareClass = (d) => {
        const full = declName(d.name, d.ns, d.line), old = sc.find(full);
        if (old !== null) {
            if (d.ext) return;
            if (old.type !== T.CLASS) fail(d.line, `'${full}' is there already, not as a class`);
            // the same class again is no change; another one would not fit the memory of the old instances
            for (const m of d.params) {
                const ms = sc.find(`${full}.${m.name}`), t = typeOf(m.type, d.ns, m.line);
                if (ms === null || ms.type !== t.dt || ms.count !== countOf({ ...m, ns: d.ns })) fail(m.line, `the class ${full} is there already without '${m.name}' of this type`);
            }
            return;
        }
        const cls = add({ name: full, type: T.CLASS, count: d.params.length, classOffset: 0 });
        let offset = 0;
        for (const m of d.params) {
            const t = typeOf(m.type, d.ns, m.line), count = countOf({ ...m, ns: d.ns });
            add({ name: `${full}.${m.name}`, type: t.dt, flags: F.MEMBER, count, parent: cls, memberOffset: offset });
            offset += (t.dt === T.STRING ? 20 : 4) * count;
        }
        sc.sym(cls).classSize = offset;
    };
    const signature = (d) => {
        const ret = typeOf(d.type, d.ns, d.line);
        const params = d.params.map(p => {
            if (p.size) fail(p.line, "a parameter is not an array");
            const t = typeOf(p.type, d.ns, p.line);
            if (t.dt === T.VOID) fail(p.line, "a parameter of the type void");
            return t;
        });
        return { ret, params };
    };
    const frameOf = (s) => {
        const out = [];
        for (let i = s.index + 1; i < sc.size && sc.nameOf(i).startsWith(s.name + "."); i++) out.push(i);
        return out;
    };
    /// the old code of a hooked function (NAME_OLD) gets its own parameters and locals, so the new one may use the old ones
    const keepOld = (oldIndex) => {
        const old = sc.sym(oldIndex), name = `${old.name}_OLD`, isFn = old.type === T.FUNC;
        freeName(name);
        add({ name, type: T.FUNC, flags: F.CONST | (isFn && (old.flags & F.RETURN) ? F.RETURN : 0), count: isFn ? old.count : 0,
            rtype: isFn ? old.rtype : T.VOID, address: old.address });
        if (!isFn) return;
        const remap = new Map();
        for (const v of frameOf(old)) {
            const s = sc.sym(v), vn = name + s.name.slice(s.name.indexOf("."));
            freeName(vn);
            const c = add({ name: vn, type: s.type, flags: sc.isConst(s) ? F.CONST : 0, count: s.count, parent: s.parent });
            if (sc.isConst(s) && sc.sym(c).values) for (let k = 0; k < s.count; k++) sc.sym(c).values[k] = sc.get(s, k);
            remap.set(v, c);
        }
        tx.frames.push({ address: old.address, remap });
    };
    const declareFunc = (d) => {
        const full = declName(d.name, d.ns, d.line), { ret, params } = signature(d), old = sc.find(full);
        const w = { decl: d, symbol: -1, scope: new Map(), cls: -1 };
        if (old !== null) {
            if (d.ext || d.external) return;
            if (old.type !== T.FUNC || !sc.isConst(old) || sc.isMember(old)) fail(d.line, `'${full}' is there already, not as a function`);
            if (sc.isExternal(old)) fail(d.line, `'${full}' is a function of the engine, it is not hooked here`);
            if (opt.merge === "error") fail(d.line, `'${full}' is there already (MergeMode is off)`);
            if (old.rtype !== ret.dt || old.count !== params.length) fail(d.line, `'${full}' is there already with another signature`);
            params.forEach((p, i) => { if (sc.sym(old.index + 1 + i).type !== p.dt) fail(d.line, `the parameter ${i + 1} of '${full}' has another type than the old one`); });
            const index = old.index;
            tx.moved.set(old.address, index);
            if (opt.merge === "hook") keepOld(index);
            // the new code uses the old parameters (FUNC.*, where the machine looks for them), with the new names
            d.params.forEach((p, i) => {
                const pi = index + 1 + i, pn = `${full}.${p.name}`;
                if (sc.sym(pi).name !== pn) { freeName(pn); rename(pi, pn); }
                w.scope.set(p.name, pi);
                if (params[i].dt === T.INSTANCE) tx.declared.set(pi, params[i].cls);
            });
            w.symbol = index;
            tx.hooked++;
            tx.replaced.push(full);
            tx.work.push(w);
            return;
        }
        w.symbol = add({ name: full, type: T.FUNC, flags: F.CONST | (ret.dt !== T.VOID ? F.RETURN : 0) | (d.external ? F.EXTERNAL : 0), count: params.length, rtype: ret.dt });
        d.params.forEach((p, i) => {
            const pi = add({ name: `${full}.${p.name}`, type: params[i].dt, count: 1, parent: params[i].dt === T.INSTANCE ? params[i].cls : -1 });
            w.scope.set(p.name, pi);
            if (params[i].dt === T.INSTANCE) tx.declared.set(pi, params[i].cls);
        });
        if (d.external) return;
        tx.work.push(w);
    };
    const declareInstance = (d) => {
        const proto = d.kind === "prototype", full = declName(d.name, d.ns, d.line), parent = resolveGlobal(d.parent, d.ns);
        if (parent === null || (parent.type !== T.CLASS && (proto || parent.type !== T.PROTOTYPE)))
            fail(d.line, `'${d.parent}' is not a class${proto ? "" : " or a prototype"}`);
        const w = { decl: d, symbol: -1, scope: new Map(), cls: classOf(parent) };
        const old = sc.find(full);
        if (old !== null) {
            if (d.ext) return;
            const kind = proto ? T.PROTOTYPE : T.INSTANCE;
            if (old.type !== kind || sc.isMember(old) || (!proto && !sc.isConst(old))) fail(d.line, `'${full}' is there already, not as ${proto ? "a prototype" : "an instance"}`);
            if (opt.merge === "error") fail(d.line, `'${full}' is there already (MergeMode is off)`);
            if (classOf(old) !== w.cls) fail(d.line, `'${full}' is there already of another class`);
            tx.moved.set(old.address, old.index);
            // NAME_OLD() runs the old code on the instance that is made (a function, so it is not a dialog or an item twice)
            if (opt.merge === "hook") keepOld(old.index);
            setField(old.index, "parent", parent.index);
            w.symbol = old.index;
            tx.hooked++;
            tx.replaced.push(full);
            tx.work.push(w);
            return;
        }
        w.symbol = add({ name: full, type: proto ? T.PROTOTYPE : T.INSTANCE, flags: F.CONST, parent: parent.index });
        tx.work.push(w);
    };

    // --------------------------------------------------------------------------------------------- code
    const out = () => tx.out;
    const here = () => sc.codeLength + tx.out.length;
    const emit = (op, v) => { out().push(op); if (v !== undefined) { const at = out().length; out().push(0, 0, 0, 0); write32(out(), at, v >>> 0); } };
    const jump = (op) => { emit(op, 0); return out().length - 4; };
    const bind = (at) => write32(out(), at, here());
    const jumpTo = (op, target) => emit(op, sc.codeLength + target);
    const call = (f) => {
        if (sc.isExternal(f)) { emit(OP.BE, f.index); return; }
        out().push(OP.BL);
        tx.calls.push({ at: out().length, symbol: f.index });
        out().push(0, 0, 0, 0);
    };
    const stringSymbol = (text) => {
        const i = add({ name: `${GENERATED}${sc.strings++}`, type: T.STRING, flags: F.CONST, count: 1, generated: true });
        sc.sym(i).values[0] = text;
        return i;
    };
    const elementIndex = (index, s, ns, line) => {
        if (!index) return 0;
        const i = evalInt(index, ns);
        if (i < 0 || i >= s.count) fail(line, `the index ${i} is outside of ${s.name}[${s.count}]`);
        if (i > 255) fail(line, "an index above 255 is not in the bytecode of Daedalus");
        return i;
    };
    /// a reference to a variable: GMOVI for a member of another instance, then PUSHV/PUSHVI/PUSHVV
    const reference = (e, ns) => {
        let s = need(e.name, ns, e.line);
        if (e.member) {
            if (s.type !== T.INSTANCE) fail(e.line, `'${e.name}' is not an instance`);
            const m = member(s, e.member, e.line);
            emit(OP.GMOVI, s.index);
            s = m;
        }
        const i = elementIndex(e.index, s, ns, e.line);
        if (e.index) { emit(OP.PUSHVV, s.index); out().push(i); }
        else emit(s.type === T.INSTANCE ? OP.PUSHVI : OP.PUSHV, s.index);
        return s;
    };
    const isLiteral = (e) => e.kind === "int" || e.kind === "float" ||
        (e.kind === "unary" && (e.op === "-" || e.op === "+") && (e.args[0].kind === "int" || e.args[0].kind === "float"));
    const integer = (e, ns) => {
        const t = expr(e, T.INT, ns);
        if (t.dt === T.FLOAT || t.dt === T.STRING || t.dt === T.VOID) fail(e.line, `an operation of ints with ${a(t.dt)}`);
    };
    const fits = (want, got) => {
        if (want === got || want === T.VOID) return true;
        const num = (t) => t === T.INT || t === T.FUNC || t === T.INSTANCE || t === T.FLOAT;
        return num(want) && num(got);
    };
    function expr(e, want, ns) {
        if (isLiteral(e)) {
            const n = e.kind === "unary" ? e.args[0] : e, neg = e.kind === "unary" && e.op === "-";
            if (n.kind === "float" || want === T.FLOAT) { emit(OP.PUSHI, floatBits(neg ? -n.value : n.value)); return { dt: T.FLOAT }; }
            emit(OP.PUSHI, neg ? -n.value : n.value);
            return { dt: T.INT };
        }
        switch (e.kind) {
            case "str": emit(OP.PUSHV, stringSymbol(e.value)); return { dt: T.STRING };
            case "unary":
                if (e.op === "+") return expr(e.args[0], want, ns);
                integer(e.args[0], ns);
                emit(e.op === "-" ? OP.NEGATE : e.op === "!" ? OP.NOT : OP.CMPL);
                return { dt: T.INT };
            case "binary":
                integer(e.args[1], ns);
                integer(e.args[0], ns);
                emit(BINARY[e.op]);
                return { dt: T.INT };
            case "call": return callExpr(e, ns);
            case "name": return value(e, want, ns);
        }
        fail(e.line, "an expression was expected");
    }
    const value = (e, want, ns) => {
        const s = need(e.name, ns, e.line);
        if (e.member) { const m = reference(e, ns); return { dt: m.type, cls: classOf(m) }; }
        switch (s.type) {
            case T.INT: case T.FLOAT: case T.STRING: reference(e, ns); return { dt: s.type };
            case T.FUNC:
                if (sc.isConst(s)) { if (e.index) fail(e.line, `'${e.name}' is a function`); emit(OP.PUSHI, s.index); return { dt: T.FUNC }; }
                reference(e, ns);
                return { dt: T.FUNC };
            case T.INSTANCE:
                // where a number is wanted an instance is its symbol, a variable too: MEM_InstToPtr(slf) of Ikarus
                if (want === T.INT || (want === T.FUNC && sc.isConst(s))) { emit(OP.PUSHI, s.index); return { dt: T.INT }; }
                reference(e, ns);
                return { dt: T.INSTANCE, cls: classOf(s) };
            case T.PROTOTYPE: case T.CLASS: emit(OP.PUSHI, s.index); return { dt: T.INT };
        }
        fail(e.line, `'${e.name}' has no value`);
    };
    const callExpr = (e, ns) => {
        const f = need(e.name, ns, e.line);
        if (f.type !== T.FUNC || !sc.isConst(f)) fail(e.line, `'${e.name}' is not a function`);
        if (e.args.length !== f.count) fail(e.line, `'${e.name}' takes ${f.count} arguments, not ${e.args.length}`);
        const prefix = f.name + ".";
        e.args.forEach((arg, i) => {
            // the parameters are behind the function; a script without them (an external of another compiler) takes anything
            const ps = sc.sym(f.index + 1 + i);
            const pt = ps && !sc.isMember(ps) && ps.name.startsWith(prefix) ? ps.type : T.VOID;
            const t = expr(arg, pt, ns);
            if (!fits(pt, t.dt)) fail(e.line, `the argument ${i + 1} of '${e.name}' is ${a(pt)}, not ${a(t.dt)}`);
        });
        call(f);
        return { dt: f.rtype };
    };
    const move = (t) => emit(t === T.FLOAT ? OP.MOVF : t === T.STRING ? OP.MOVS : t === T.INSTANCE ? OP.MOVVI : t === T.FUNC ? OP.MOVVF : OP.MOVI);
    const sink = (t) => {
        if (!tx.sinks.has(t)) tx.sinks.set(t, add({ name: `${GENERATED}SINK${sc.strings++}`, type: t, count: 1, generated: true }));
        return tx.sinks.get(t);
    };
    const assign = (target, how, v, line, ns) => {
        let s = need(target.name, ns, line);
        if (target.member) {
            if (s.type !== T.INSTANCE) fail(line, `'${target.name}' is not an instance`);
            s = member(s, target.member, line);
        }
        const t = s.type;
        if (t === T.CLASS || t === T.PROTOTYPE || (t === T.FUNC && sc.isConst(s)) || (t === T.INSTANCE && sc.isConst(s)))
            fail(line, `'${target.name}' is not a variable`);
        if (how !== "=" && t !== T.INT) fail(line, `'${how}' only for an int`);
        const got = expr(v, t, ns);
        if (!fits(t, got.dt)) fail(line, `'${target.name}' is ${a(t)}, not ${a(got.dt)}`);
        reference(target, ns);
        if (how === "+=") emit(OP.ADDMOVI);
        else if (how === "-=") emit(OP.SUBMOVI);
        else if (how === "*=") emit(OP.MULMOVI);
        else if (how === "/=") emit(OP.DIVMOVI);
        else move(t);
    };
    const localDecl = (d, ns) => {
        const fnName = sc.sym(fn.symbol).name, full = `${fnName}.${d.name}`;
        if (scope.has(d.name)) fail(d.line, `'${d.name}' is declared twice in ${fnName}`);
        const t = typeOf(d.type, ns, d.line), n = countOf(d), old = sc.find(full);
        let index;
        // a hook takes a local of the old function of the same name and type (FUNC.*, in a row behind the parameters)
        if (old !== null && old.index < sc.base && old.type === t.dt && old.count === n && sc.isConst(old) === (d.kind === "const")) index = old.index;
        else { if (old !== null) freeName(full); index = newVariable(full, d, d.kind === "const"); }
        if (d.kind === "const") setConst(sc.sym(index), d, ns);
        scope.set(d.name, index);
        if (d.kind === "var" && d.init.length) assign({ kind: "name", line: d.line, name: d.name }, "=", d.init[0], d.line, ns);
    };
    const statements = (b, ns) => { for (const s of b) statement(s, ns); };
    function statement(s, ns) {
        switch (s.kind) {
            case "local": localDecl(s.decl, ns); return;
            case "assign": assign(s.target, s.op, s.value, s.line, ns); return;
            case "expr": {
                const t = expr(s.value, T.VOID, ns);
                if (loopStack.length && s.value.kind === "call" && t.dt !== T.VOID) { emit(t.dt === T.INSTANCE ? OP.PUSHVI : OP.PUSHV, sink(t.dt)); move(t.dt); }
                return;
            }
            case "return": {
                const f = sc.sym(fn.symbol);
                if (f.type !== T.FUNC) fail(s.line, "return in an instance");
                if (s.value) {
                    if (f.rtype === T.VOID) fail(s.line, "a void function returns a value");
                    const t = expr(s.value, f.rtype, ns);
                    if (!fits(f.rtype, t.dt)) fail(s.line, `the function returns ${a(f.rtype)}, not ${a(t.dt)}`);
                }
                emit(OP.RSR);
                return;
            }
            case "if": {
                const ends = [];
                for (const [cond, body] of s.branches) {
                    integer(cond, ns);
                    const skip = jump(OP.BZ);
                    statements(body, ns);
                    ends.push(jump(OP.B));
                    bind(skip);
                }
                if (s.elseBody) statements(s.elseBody, ns);
                for (const e of ends) bind(e);
                return;
            }
            case "while": {
                const l = { start: out().length, breaks: [] };
                integer(s.value, ns);
                l.breaks.push(jump(OP.BZ));
                loopStack.push(l);
                statements(s.body, ns);
                jumpTo(OP.B, l.start);
                for (const b of l.breaks) bind(b);
                loopStack.pop();
                return;
            }
            case "break": loopStack[loopStack.length - 1].breaks.push(jump(OP.B)); return;
            case "continue": jumpTo(OP.B, loopStack[loopStack.length - 1].start); return;
        }
    }
    const generate = (w) => {
        const d = w.decl;
        fn = w;
        scope = w.scope;
        fnClass = d.kind === "func" ? -1 : w.cls;
        setField(w.symbol, "address", here());
        if (d.kind === "func") {
            for (let i = d.params.length; i > 0; i--) {
                const p = sc.sym(w.scope.get(d.params[i - 1].name));
                emit(p.type === T.INSTANCE ? OP.PUSHVI : OP.PUSHV, p.index);
                move(p.type);
            }
        } else if (d.kind === "instance") {
            const parent = sc.sym(sc.sym(w.symbol).parent);
            if (parent.type === T.PROTOTYPE) call(parent);
        }
        statements(d.body || [], d.ns);
        emit(OP.RSR);
        fn = null;
        scope = null;
        fnClass = -1;
    };

    // --------------------------------------------------------------------------------------------- one compile
    const commit = () => {
        for (const c of tx.calls) {
            const f = sc.sym(c.symbol);
            if (f.address < 0) fail(0, `'${f.name}' has no code`);
            write32(tx.out, c.at, f.address);
        }
        // a later compile may give the same function another address: this one is the one of now
        const moved = new Map([...tx.moved].map(([address, i]) => [address, sc.sym(i).address]));
        sc.append(Uint8Array.from(tx.out), moved, tx.frames);
        stats.symbols += tx.added;
        stats.functions += tx.work.length - tx.hooked;
        stats.hooked += tx.hooked;
        stats.bytes += tx.out.length;
    };

    /// files: [{name, text}] that go together (a .src, a patch of Ninja): all of them or nothing, each one with its META.
    /// options: {merge: "error"|"hook"|"replace", nativeWhile, externals (a function may be without a body)}. Returns {ok, error, replaced, added, hooked}.
    const compile = (files, options = {}) => {
        const base = { merge: options.merge || "hook", nativeWhile: !!options.nativeWhile };
        metas = []; opts = []; names = []; cur = 0;
        const symBase = sc.size, stringsBase = sc.strings;
        tx = { undo: [], out: [], calls: [], moved: new Map(), frames: [], work: [], sinks: new Map(), declared: new Map(), replaced: [], added: 0, hooked: 0 };
        fn = null; scope = null; fnClass = -1; loopStack = [];
        try {
            const decls = [];
            files.forEach((f, i) => {
                cur = i;
                names.push(f.name);
                const meta = readMeta(f.text);
                metas.push(meta);
                const fo = { ...base };
                if (meta.mergeMode >= 0 && fo.merge !== "replace") fo.merge = meta.mergeMode ? "hook" : "error";
                if (meta.nativeWhile >= 0) fo.nativeWhile = meta.nativeWhile !== 0;
                opts.push(fo);
                decls.push(...parseFile(f.text, { nativeWhile: fo.nativeWhile, externals: !!options.externals, ns: meta.nameSpace ? [meta.nameSpace] : [], file: i }));
            });
            const enter = (d) => { cur = d.file; opt = opts[cur]; };
            for (const d of decls) {
                enter(d);
                if (d.kind === "var") declareVar(d);
                else if (d.kind === "const") declareConst(d);
                else if (d.kind === "class") declareClass(d);
                else if (d.kind === "func") declareFunc(d);
                else declareInstance(d);
            }
            for (const w of tx.work) { enter(w.decl); generate(w); }
            commit();
            const r = { ok: true, error: "", replaced: tx.replaced, added: tx.added, hooked: tx.hooked };
            tx = null;
            return r;
        } catch (e) {
            for (let i = tx.undo.length; i > 0; i--) tx.undo[i - 1]();
            sc.truncate(symBase);
            sc.strings = stringsBase;
            tx = null;
            const file = cur < names.length ? names[cur] : "";
            if (e instanceof CompileError) return { ok: false, error: `${file}${e.line > 0 ? ":" + e.line : ""}: ${e.message}` };
            return { ok: false, error: `${file}: ${e && e.message ? e.message : e}` };
        }
    };
    /// the value of an int or a string that is there (a variable or a constant), the helpers of Ninja: false when there is no such
    const setNamed = (name, v) => {
        const s = sc.find(upper(name));
        if (s === null || sc.isMember(s) || s.count < 1 || s.type !== (typeof v === "string" ? T.STRING : T.INT)) return false;
        if (s.values) s.values[0] = v; else sc.oldValues.set(`${s.index}:0`, v);
        return true;
    };
    return { compile, assign: setNamed, stats };
}

exports.Script = Script;
exports.packSymbols = packSymbols;
exports.createCompiler = createCompiler;
exports.readMeta = readMeta;
exports.parseFile = parseFile;
exports.T = T;
exports.F = F;
exports.OP = OP;
