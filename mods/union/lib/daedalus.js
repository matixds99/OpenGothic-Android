// Daedalus, the language of the scripts of Gothic: as much of it as the menus of the plugins (.D) need. The original
// engine compiles them into MENU.DAT when it starts, here an instance is run on an object of its own.
"use strict";

const STEPS = 200000, DEPTH = 40;
const TOKEN = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|("(?:[^"\n]*)")|(\d+\.\d+|\d+)|([A-Za-z_\u0080-\uFFFF][\w\u0080-\uFFFF]*)|(<<|>>|<=|>=|==|!=|&&|\|\||\+=|-=|\*=|\/=|[-+*\/%&|!~<>=(){}\[\];,.:])/y;
const LEVELS = [["||"], ["&&"], ["|"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]];

function tokens(source) {
    const out = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < source.length) {
        const at = TOKEN.lastIndex, m = TOKEN.exec(source);
        if (m === null) throw new Error(`line ${source.slice(0, at).split("\n").length}: ${JSON.stringify(source.slice(at, at + 12))} is not Daedalus`);
        const line = () => source.slice(0, at).split("\n").length;
        if (m[1] !== undefined) out.push({ type: "text", value: m[1].slice(1, -1), line });
        else if (m[2] !== undefined) out.push({ type: "number", value: Number(m[2]), line });
        else if (m[3] !== undefined) out.push({ type: "name", value: m[3].toUpperCase(), line });
        else if (m[4] !== undefined) out.push({ type: m[4], value: m[4], line });
    }
    out.push({ type: "end", value: "the end of the file", line: () => source.split("\n").length });
    return out;
}

/// the text of a file -> {meta, symbols: [{kind, name, ...}]}
function parse(source) {
    const list = tokens(source);
    let at = 0;
    const peek = type => list[at].type === type;
    const fail = what => { throw new Error(`line ${list[at].line()}: ${what} expected, not "${list[at].value}"`); };
    const take = type => peek(type) ? list[at++].value : fail(type === "name" ? "a name" : `"${type}"`);
    const skip = type => peek(type) && (++at, true);
    const isName = word => peek("name") && list[at].value === word;

    function primary() {
        if (peek("number") || peek("text")) return { op: "value", value: list[at++].value };
        if (skip("(")) { const e = expression(); take(")"); return e; }
        for (const op of ["-", "!", "~", "+"]) if (skip(op)) return { op: "unary", sign: op, a: primary() };
        const name = take("name");
        if (skip("(")) {
            const args = [];
            while (!peek(")")) { args.push(expression()); if (!skip(",")) break; }
            take(")");
            return { op: "call", name, args };
        }
        return place(name);
    }
    function place(name) {
        const e = { op: "name", name, field: null, index: null };
        if (skip("[")) { e.index = expression(); take("]"); }
        if (skip(".")) { e.field = take("name"); if (skip("[")) { e.index = expression(); take("]"); } }
        return e;
    }
    function expression(level = 0) {
        if (level === LEVELS.length) return primary();
        let a = expression(level + 1);
        while (LEVELS[level].includes(list[at].type)) { const sign = list[at++].type; a = { op: "binary", sign, a, b: expression(level + 1) }; }
        return a;
    }
    function names() {                  // after the type: A, B[3]
        const out = [];
        do {
            const name = take("name");
            if (skip("[")) { expression(); take("]"); }
            out.push(name);
        } while (skip(","));
        return out;
    }
    function block() {
        const out = [];
        take("{");
        while (!skip("}")) out.push(statement());
        return out;
    }
    function statement() {
        if (skip(";")) return { op: "none" };
        if (isName("IF")) {
            ++at;
            const test = expression(), then = block();
            skip(";");
            let other = [];
            if (isName("ELSE")) { ++at; other = isName("IF") ? [statement()] : block(); }
            skip(";");
            return { op: "if", test, then, other };
        }
        if (isName("RETURN")) { ++at; const value = peek(";") ? null : expression(); take(";"); return { op: "return", value }; }
        if (isName("VAR")) { ++at; take("name"); const list = names(); take(";"); return { op: "var", names: list }; }
        const e = expression(1);
        for (const sign of ["=", "+=", "-=", "*=", "/="]) {
            if (!skip(sign)) continue;
            if (e.op !== "name") fail("the place for a value");
            const value = expression();
            take(";");
            return { op: "set", to: e, sign: sign[0], value };
        }
        take(";");
        return { op: "do", value: e };
    }

    const meta = {}, symbols = [];
    // namespace NAME { ... } of zParserExtender (zUnionMenu.d of Union): the symbols inside are in that namespace
    const spaces = [];
    const add = s => symbols.push(spaces.length ? { ...s, space: spaces[spaces.length - 1] } : s);
    while (!peek("end")) {
        if (skip(";")) continue;
        if (spaces.length && skip("}")) { spaces.pop(); continue; }
        const word = take("name");
        if (word === "NAMESPACE") {
            spaces.push(take("name"));
            take("{");
            continue;
        }
        if (word === "META") {
            take("{");
            while (!skip("}")) {
                const key = take("name");
                take("=");
                let value = "";
                while (!peek(";") && !peek("end")) value += list[at++].value;
                take(";");
                meta[key] = String(value).toUpperCase();
            }
        } else if (word === "CONST") {
            take("name");
            const name = take("name");
            if (skip("[")) { expression(); take("]"); }
            take("=");
            let value;
            if (skip("{")) { value = []; while (!peek("}")) { value.push(expression()); if (!skip(",")) break; } take("}"); } else value = expression();
            add({ kind: "const", name, value });
        } else if (word === "VAR") {
            take("name");
            for (const name of names()) add({ kind: "var", name });
        } else if (word === "FUNC") {
            take("name");
            const name = take("name"), args = [];
            take("(");
            while (!peek(")")) { if (isName("VAR")) ++at; take("name"); args.push(names()[0]); if (!skip(",")) break; }
            take(")");
            add({ kind: "func", name, args, body: block() });
        } else if (word === "INSTANCE" || word === "PROTOTYPE") {
            const list = names();
            take("(");
            const base = take("name");
            take(")");
            const body = peek("{") ? block() : [];
            for (const name of list) add({ kind: "instance", name, base, body });
        } else if (word === "CLASS") {
            take("name");
            block();
        } else throw new Error(`line ${list[at - 1].line()}: "${word}" is not known`);
        skip(";");
    }
    return { meta, symbols };
}

/// The scripts together. `fields` are the names of the fields of the classes, `builtin(name, args, self)` answers for the
/// functions of the engine, undefined: there is no such.
class Scripts {
    constructor({ fields, builtin }) {
        this.fields = fields;
        this.builtin = builtin;
        this.spaces = new Map([["", new Map()]]);       // namespace -> name -> symbol
        this.steps = 0;
    }

    /// adds a file, the symbols of a later one replace the ones of the same name
    add({ meta, symbols }) {
        const space = meta.NAMESPACE || "";
        for (const s of symbols) {
            const own = s.space || space;                    // a namespace block in the file, or the one of META
            if (!this.spaces.has(own)) this.spaces.set(own, new Map());
            this.spaces.get(own).set(s.name, { ...s, space: own, now: undefined });
        }
        return space;
    }

    /// "SPACE:NAME" or a name as it is seen in a namespace
    find(name, space = "") {
        const at = name.indexOf(":");
        if (at >= 0) { space = name.slice(0, at).trim(); name = name.slice(at + 1).trim(); }
        const own = this.spaces.get(space.toUpperCase());
        return (own && own.get(name.toUpperCase())) || this.spaces.get("").get(name.toUpperCase());
    }

    /// the names of a namespace that begin so, in the order of the file
    names(prefix, space) {
        return [...(this.spaces.get(space) || new Map()).values()].filter(s => s.kind === "instance" && s.name.startsWith(prefix)).map(s => space ? `${space}:${s.name}` : s.name);
    }

    /// runs an instance: its fields by their names, an array is an array
    make(name) {
        const s = this.find(name);
        if (!s || s.kind !== "instance") return null;
        this.steps = STEPS;
        const self = { SPACE: s.space };
        this.instance(s, self, 0);
        return self;
    }

    instance(s, self, depth) {
        if (depth > DEPTH) throw new Error(`${s.name}: too many calls inside of calls`);
        const base = this.find(s.base, s.space);
        if (base && base !== s && base.kind === "instance") this.instance(base, self, depth + 1);
        else this.builtin(s.base, [], self);
        this.run(s.body, { self, space: s.space, locals: new Map(), depth });
    }

    run(body, c) {
        for (const s of body) {
            if (--this.steps < 0) throw new Error("the script works too long");
            switch (s.op) {
                case "do": this.value(s.value, c); break;
                case "var": for (const n of s.names) c.locals.set(n, 0); break;
                case "return": return { value: s.value === null ? 0 : this.value(s.value, c) };
                case "if": { const r = this.run(this.value(s.test, c) ? s.then : s.other, c); if (r) return r; break; }
                case "set": this.set(s, c); break;
            }
        }
        return null;
    }

    /// where a name lives: {get, set}
    place(e, c) {
        const name = e.field !== null ? e.field : e.name;
        const index = e.index === null ? 0 : this.value(e.index, c) | 0;
        const inArray = (read, write) => e.index === null ?
            { get: () => { const v = read(); return Array.isArray(v) ? v[0] : v; }, set: write } :
            { get: () => { const v = read(); return Array.isArray(v) ? v[index] : v; }, set: v => { let a = read(); if (!Array.isArray(a)) { a = a === undefined ? [] : [a]; write(a); } a[index] = v; } };
        if (e.field === null && c.locals.has(name)) return inArray(() => c.locals.get(name), v => c.locals.set(name, v));
        const isField = e.field !== null || (c.self !== null && this.fields.has(name));
        const symbol = isField ? undefined : this.find(name, c.space);
        if (symbol && (symbol.kind === "var" || symbol.kind === "const")) {
            if (symbol.now === undefined) {
                const own = { ...c, space: symbol.space, self: null, locals: new Map() };
                symbol.now = symbol.kind === "var" ? 0 : Array.isArray(symbol.value) ? symbol.value.map(v => this.value(v, own)) : this.value(symbol.value, own);
            }
            return inArray(() => symbol.now, v => { symbol.now = v; });
        }
        if (symbol) return { get: () => symbol.name, set: () => { } };     // the name of a function or of an instance
        if (isField || c.self !== null && !(name in CONSTANTS)) {
            const self = c.self === null ? {} : c.self;
            return inArray(() => self[name], v => { self[name] = v; });
        }
        return { get: () => CONSTANTS[name], set: () => { } };
    }

    set(s, c) {
        const to = this.place(s.to, c), value = this.value(s.value, c);
        if (s.sign === "=") { to.set(value); return; }
        const old = to.get();
        to.set(this.binary(s.sign, old === undefined ? 0 : old, value));
    }

    binary(sign, a, b) {
        switch (sign) {
            case "+": return typeof a === "string" || typeof b === "string" ? String(a) + String(b) : a + b;
            case "-": return a - b;
            case "*": return a * b;
            case "/": return b === 0 ? 0 : Number.isInteger(a) && Number.isInteger(b) ? Math.trunc(a / b) : a / b;
            case "%": return b === 0 ? 0 : a % b;
            case "&": return a & b;
            case "|": return a | b;
            case "<<": return a << b;
            case ">>": return a >> b;
            case "==": return a === b ? 1 : 0;
            case "!=": return a !== b ? 1 : 0;
            case "<": return a < b ? 1 : 0;
            case ">": return a > b ? 1 : 0;
            case "<=": return a <= b ? 1 : 0;
            case ">=": return a >= b ? 1 : 0;
        }
        return 0;
    }

    value(e, c) {
        if (--this.steps < 0) throw new Error("the script works too long");
        switch (e.op) {
            case "value": return e.value;
            case "unary": { const a = this.value(e.a, c); return e.sign === "-" ? -a : e.sign === "!" ? (a ? 0 : 1) : e.sign === "~" ? ~a : a; }
            case "binary": {
                if (e.sign === "&&") return this.value(e.a, c) && this.value(e.b, c) ? 1 : 0;
                if (e.sign === "||") return this.value(e.a, c) || this.value(e.b, c) ? 1 : 0;
                return this.binary(e.sign, this.value(e.a, c), this.value(e.b, c));
            }
            case "call": return this.call(e, c);
            case "name": { const v = this.place(e, c).get(); return v === undefined ? 0 : v; }
        }
        return 0;
    }

    call(e, c) {
        if (c.depth > DEPTH) throw new Error(`${e.name}: too many calls inside of calls`);
        const args = e.args.map(a => this.value(a, c));
        const s = this.find(e.name, c.space);
        if (s && s.kind === "instance") {               // an instance is run on this object
            if (c.self !== null) this.instance(s, c.self, c.depth + 1);
            return 0;
        }
        if (s && s.kind === "func") {
            const locals = new Map(s.args.map((n, i) => [n, args[i] === undefined ? 0 : args[i]]));
            const r = this.run(s.body, { self: c.self, space: s.space, locals, depth: c.depth + 1 });
            return r ? r.value : 0;
        }
        const r = this.builtin(e.name, args, c.self);
        return r === undefined ? 0 : r;                 // a function that is not here: the menu goes on without it
    }
}

/// the constants of the menus of the game
const CONSTANTS = {
    TRUE: 1, FALSE: 0,
    MENU_ITEM_UNDEF: 0, MENU_ITEM_TEXT: 1, MENU_ITEM_SLIDER: 2, MENU_ITEM_INPUT: 3, MENU_ITEM_CURSOR: 4, MENU_ITEM_CHOICEBOX: 5, MENU_ITEM_BUTTON: 6, MENU_ITEM_LISTBOX: 7,
    IT_CHROMAKEYED: 1, IT_TRANSPARENT: 2, IT_SELECTABLE: 4, IT_MOVEABLE: 8, IT_TXT_CENTER: 16, IT_DISABLED: 32, IT_FADE: 64, IT_EFFECTS_NEXT: 128,
    IT_ONLY_OUT_GAME: 512, IT_ONLY_IN_GAME: 1024, IT_PERF_OPTION: 2048,
    SEL_ACTION_UNDEF: 0, SEL_ACTION_BACK: 1, SEL_ACTION_STARTMENU: 2, SEL_ACTION_STARTITEM: 3, SEL_ACTION_CLOSE: 4, SEL_ACTION_CONCOMMANDS: 5, SEL_ACTION_PLAY_SOUND: 6, SEL_ACTION_EXECCOMMANDS: 7,
    MENU_SHOW_INFO: 64, MENU_FONT_SMALL: "FONT_OLD_10_WHITE.TGA", MENU_FONT_DEFAULT: "FONT_OLD_20_WHITE.TGA",
    MENU_BACK_PIC: "MENU_INGAME.TGA", MENU_ITEM_BACK_PIC: "", MENU_CHOICE_BACK_PIC: "MENU_CHOICE_BACK.TGA", MENU_SLIDER_BACK_PIC: "MENU_SLIDER_BACK.TGA", MENU_SLIDER_POS_PIC: "MENU_SLIDER_POS.TGA"
};

exports.parse = parse;
exports.Scripts = Scripts;
exports.CONSTANTS = CONSTANTS;
