// A function of the scripts is run only to see what it would do: nothing of it reaches the game. The variables that it writes are kept here, the
// functions of the engine and of the plugins are answered by `external`. For lib/instancevars.js.
"use strict";

const { T, F, OP } = require("./compiler.js");

const STEPS = 60000, DEPTH = 40;

/// `code` the bytecode, `symbol(index)` {name, type, count, flags, address, result}, `value(symbol, at)` a number or a text of a variable of the game,
/// `external(name, args, self)` → the answer. `self`: the object that the function makes, its members are written into it
function dryRun({ code, symbol, value, external, address, self, own }) {
    const vars = new Map(), held = new Map(), stack = [];
    let current = self, steps = 0;
    for (const i of own) held.set(i, self);                  // the symbols that are this object: SELF and the instance itself
    const word = at => code[at] | code[at + 1] << 8 | code[at + 2] << 16 | code[at + 3] << 24;
    const pop = () => { if (stack.length === 0) throw new Error("the stack is empty"); return stack.pop(); };
    const place = e => e.s.flags & F.MEMBER ? e.of === null ? null : e.of.members || (e.of.members = new Map()) : vars;
    const key = e => e.s.index * 4096 + e.at;
    function load(e) {
        if (e.s === undefined) return e.v;
        if (e.s.type === T.INSTANCE && !(e.s.flags & F.MEMBER)) return held.has(e.s.index) ? held.get(e.s.index) : null;
        if (e.s.type === T.FUNC && e.s.flags & F.CONST) return e.s.index;
        const all = place(e), k = key(e), empty = e.s.type === T.STRING ? "" : 0;
        if (all !== null && all.has(k)) return all.get(k);
        if (e.s.flags & F.MEMBER) return empty;
        const v = value(e.s, e.at);
        vars.set(k, v === null || v === undefined ? empty : v);
        return vars.get(k);
    }
    function store(e, v) {
        if (e.s === undefined) throw new Error("a value is written to a number");
        if (e.s.type === T.INSTANCE && !(e.s.flags & F.MEMBER)) { held.set(e.s.index, v !== null && typeof v === "object" ? v : null); return; }
        const all = place(e);
        if (all !== null) all.set(key(e), v);
    }
    const int = () => { const v = load(pop()); return typeof v === "number" ? v | 0 : v === null || v === "" ? 0 : 1; };
    function run(at, depth) {
        if (depth > DEPTH) throw new Error("too deep");
        for (let pc = at; ;) {
            if (++steps > STEPS) throw new Error("too long");
            const op = code[pc];
            if (op >= OP.BL && op !== OP.PUSHVV && op !== OP.MOVS && op !== OP.MOVSS && op !== OP.MOVVF && op !== OP.MOVF && op !== OP.MOVVI) {
                const arg = word(pc + 1);
                pc += 5;
                if (op === OP.PUSHI) stack.push({ v: arg });
                else if (op === OP.PUSHV || op === OP.PUSHVI) stack.push({ s: symbol(arg), at: 0, of: current });
                else if (op === OP.GMOVI) current = held.get(arg) || null;
                else if (op === OP.B) pc = arg;
                else if (op === OP.BZ) { if (int() === 0) pc = arg; }
                else if (op === OP.BL) { const last = current; run(arg, depth + 1); current = last; }
                else if (op === OP.BE) {
                    const s = symbol(arg), args = [];
                    for (let i = s.count; i > 0; --i) { const e = pop(), v = load(e); args.unshift(v === null && e.s !== undefined && e.s.type === T.INSTANCE ? { other: e.s.index } : v); }
                    const r = external(s.name.toUpperCase(), args, self);
                    if (s.result !== T.VOID) stack.push({ v: r !== undefined ? r : s.result === T.STRING ? "" : s.result === T.INSTANCE ? null : 0 });
                } else throw new Error(`the operation ${op} is not known`);
                continue;
            }
            ++pc;
            if (op === OP.RSR) return;
            if (op === OP.PUSHVV) { stack.push({ s: symbol(word(pc)), at: code[pc + 4], of: current }); pc += 5; }
            else if (op === OP.MOVI || op === OP.MOVVF || op === OP.MOVF) { const to = pop(); store(to, int()); }
            else if (op === OP.MOVS || op === OP.MOVSS || op === OP.MOVVI) { const to = pop(); store(to, load(pop())); }
            else if (op >= OP.ADDMOVI && op <= OP.DIVMOVI) {
                const to = pop(), v = int(), o = load(to) | 0;
                store(to, op === OP.ADDMOVI ? o + v | 0 : op === OP.SUBMOVI ? o - v | 0 : op === OP.MULMOVI ? Math.imul(o, v) : v === 0 ? 0 : o / v | 0);
            } else if (op === OP.NEGATE) stack.push({ v: -int() | 0 });
            else if (op === OP.NOT) stack.push({ v: int() === 0 ? 1 : 0 });
            else if (op === OP.CMPL) stack.push({ v: ~int() });
            else if (op === OP.PLUS || op === OP.NOP) continue;
            else stack.push({ v: two(op, int(), int()) });
        }
    }
    run(address, 0);
    return self;
}

function two(op, l, r) {
    switch (op) {
        case OP.ADD: return l + r | 0;
        case OP.SUB: return l - r | 0;
        case OP.MUL: return Math.imul(l, r);
        case OP.DIV: return r === 0 ? 0 : l / r | 0;
        case OP.MOD: return r === 0 ? 0 : l % r;
        case OP.OR: return l | r;
        case OP.ANDB: return l & r;
        case OP.LSL: return l << r;
        case OP.LSR: return l >> r;
        case OP.LT: return +(l < r);
        case OP.GT: return +(l > r);
        case OP.LTE: return +(l <= r);
        case OP.GTE: return +(l >= r);
        case OP.EQ: return +(l === r);
        case OP.NEQ: return +(l !== r);
        case OP.ORR: return +(l !== 0 || r !== 0);
        case OP.AND: return +(l !== 0 && r !== 0);
        default: throw new Error(`the operation ${op} is not known`);
    }
}

exports.dryRun = dryRun;
