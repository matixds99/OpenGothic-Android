// A small machine of Daedalus for the tests of the module Union: it runs the bytecode of mods/union/lib/compiler.js as the one of
// the game does (the order of the operands, the references, the calls and the instances).
"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");

const { T, F, OP } = require(path.join(__dirname, "..", "..", "mods", "union", "lib", "compiler.js"));

const f32 = new Float32Array(1), u32 = new Int32Array(f32.buffer);
const toFloat = (bits) => { u32[0] = bits; return f32[0]; };
const toBits = (f) => { f32[0] = f; return u32[0]; };

function machine(sc, externals = {}) {
    const syms = sc.syms;
    const values = syms.map((s, i) => s.values ? s.values.slice() : Array.from({ length: s.count }, (_, k) => {
        if ((s.flags & F.MEMBER) || s.type > T.STRING) return 0;
        const v = sc.get(s, k);
        return v === undefined ? (s.type === T.STRING ? "" : 0) : v;
    }));
    for (const [key, v] of sc.oldValues) { const [i, k] = key.split(":").map(Number); values[i][k] = v; }
    const instances = syms.map(() => null);
    const code = sc.code;
    let current = null;
    const stack = [];
    const read32 = (at) => code[at] | (code[at + 1] << 8) | (code[at + 2] << 16) | (code[at + 3] << 24);
    const ref = (s, at) => ({ s, at, inst: (syms[s].flags & F.MEMBER) ? current : null });
    const load = (e) => {
        if (!("s" in e)) return e.v;
        if (e.s === -1) return e.held;                        // an instance that call() has got
        const s = syms[e.s];
        if (s.flags & F.MEMBER) {
            if (e.inst === null) throw new Error(`no instance for ${s.name}`);
            const v = e.inst[s.name];
            return (v === undefined ? undefined : v[e.at]) ?? (s.type === T.STRING ? "" : 0);         // what nobody has set is 0
        }
        if (s.type === T.INSTANCE) return instances[e.s];
        return values[e.s][e.at];
    };
    const store = (e, v) => {
        const s = syms[e.s];
        if (s.flags & F.MEMBER) { const arr = e.inst[s.name] || (e.inst[s.name] = []); arr[e.at] = v; return; }
        if (s.type === T.INSTANCE) { instances[e.s] = v; return; }
        values[e.s][e.at] = v;
    };
    const num = (e) => { const v = load(e); return typeof v === "number" ? v | 0 : v; };
    const pop = () => { if (!stack.length) throw new Error("the stack is empty"); return stack.pop(); };
    const popInt = () => {
        const e = pop();
        if ("s" in e && e.s !== -1 && syms[e.s].type === T.FLOAT && !(syms[e.s].flags & F.MEMBER)) return values[e.s][e.at];
        return num(e);
    };
    let steps = 0;
    const run = (address, depth = 0) => {
        if (depth > 64) throw new Error("too deep");
        for (let pc = address; ;) {
            if (++steps > 1e6) throw new Error("too long");
            const op = code[pc];
            const arg = read32(pc + 1);
            switch (op) {
                case OP.PUSHI: stack.push({ v: arg }); pc += 5; break;
                case OP.PUSHV: stack.push(ref(arg, 0)); pc += 5; break;
                case OP.PUSHVI: stack.push({ s: arg, at: 0, inst: null }); pc += 5; break;
                case OP.PUSHVV: stack.push(ref(arg, code[pc + 5])); pc += 6; break;
                case OP.GMOVI: current = instances[arg]; pc += 5; break;
                case OP.MOVI: case OP.MOVVF: { const r = pop(); store(r, popInt()); pc++; break; }
                case OP.MOVF: { const r = pop(); store(r, popInt()); pc++; break; }
                case OP.MOVS: { const r = pop(); const v = pop(); store(r, load(v)); pc++; break; }
                case OP.MOVVI: { const r = pop(); const v = pop(); store(r, "s" in v ? load(v) : instances[v.v]); pc++; break; }
                case OP.ADDMOVI: case OP.SUBMOVI: case OP.MULMOVI: case OP.DIVMOVI: {
                    const r = pop(), v = popInt(), o = num(r);
                    store(r, op === OP.ADDMOVI ? (o + v) | 0 : op === OP.SUBMOVI ? (o - v) | 0 : op === OP.MULMOVI ? Math.imul(o, v) : Math.trunc(o / v));
                    pc++;
                    break;
                }
                case OP.B: pc = arg; break;
                case OP.BZ: pc = popInt() === 0 ? arg : pc + 5; break;
                case OP.BL: run(arg, depth + 1); pc += 5; break;
                case OP.BE: {
                    const s = syms[arg], fn = externals[s.name];
                    if (!fn) throw new Error(`the external ${s.name} is not there`);
                    const args = [];
                    for (let i = s.count; i > 0; i--) args.unshift(popInt());
                    const r = fn(...args);
                    if (s.rtype !== T.VOID) stack.push({ v: r });
                    pc += 5;
                    break;
                }
                case OP.RSR: return;
                case OP.NEGATE: stack.push({ v: -popInt() | 0 }); pc++; break;
                case OP.NOT: stack.push({ v: popInt() === 0 ? 1 : 0 }); pc++; break;
                case OP.CMPL: stack.push({ v: ~popInt() }); pc++; break;
                case OP.PLUS: pc++; break;
                default: {
                    const l = popInt(), r = popInt();
                    const v = {
                        [OP.ADD]: l + r, [OP.SUB]: l - r, [OP.MUL]: Math.imul(l, r), [OP.DIV]: Math.trunc(l / r), [OP.MOD]: l % r, [OP.OR]: l | r,
                        [OP.ANDB]: l & r, [OP.LT]: +(l < r), [OP.GT]: +(l > r), [OP.LSL]: l << r, [OP.LSR]: l >> r, [OP.LTE]: +(l <= r),
                        [OP.EQ]: +(l === r), [OP.NEQ]: +(l !== r), [OP.GTE]: +(l >= r), [OP.ORR]: +(l !== 0 || r !== 0), [OP.AND]: +(l !== 0 && r !== 0),
                    }[op];
                    if (v === undefined) throw new Error(`the operation ${op} at ${pc} is not known`);
                    stack.push({ v: v | 0 });
                    pc++;
                }
            }
        }
    };
    const find = (name) => { const s = sc.find(name); if (!s) throw new Error(`no ${name}`); return s; };
    return {
        values, instances, stack,
        call(name, ...args) {
            const s = find(name);
            for (const a of args) stack.push(typeof a === "object" && a !== null ? { inst: a } : { v: a });
            // an instance as an argument: as PUSHVI of a variable that holds it
            for (let i = stack.length - args.length; i < stack.length; i++) if ("inst" in stack[i]) {
                const holder = { s: -1, at: 0, inst: null, held: stack[i].inst };
                stack[i] = holder;
            }
            const before = stack.length - args.length;
            run(s.address);
            if (s.rtype === T.VOID) return undefined;
            const r = stack.pop();
            assert.equal(stack.length, before, `the stack after ${name}`);
            if (s.rtype === T.FLOAT) return "s" in r ? toFloat(values[r.s][r.at]) : toFloat(r.v);
            return load(r);
        },
        create(name) {
            const s = find(name), inst = { symbol: s.index };
            instances[s.index] = inst;
            const last = current;
            current = inst;
            run(s.address);
            current = last;
            return inst;
        },
        setInstance(name, inst) { instances[find(name).index] = inst; },
    };
}

exports.machine = machine;
exports.toFloat = toFloat;
exports.toBits = toBits;
