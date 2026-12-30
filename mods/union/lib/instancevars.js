// The scripts tell a plugin about a character while they make it (the instance function: how many learning points a boss gives, which attacks he may
// use), only once. A savegame from before lib/remembered.js does not have these values, and nothing would ever give them again. Here the instance
// function is run without the game (lib/dryrun.js) to see what it tells, and a living character gets what is missing, once for every world.
"use strict";

const { dryRun } = require("./dryrun.js");
const { OP } = require("./compiler.js");

/// the functions of the plugins for the values of a character: (character, number, value)
const SET = "RX_SETNPCVAR", GET = "RX_GETNPCVAR", ADD = "RX_INCNPCVAR", BITS = "RX_SETNPCVARMASKTRUE", NO_BITS = "RX_SETNPCVARMASKFALSE", HAS_BITS = "RX_GETNPCVARMASK";
const DONE = "people born", SLICE = 3, LINE = 1500;          // ms of a frame; letters of a line of the log

/// `run(name, args)` a function of a plugin for a character of the game, `symbol`, `value(symbol, at)` of the scripts
function createInstanceVars({ symbol, value, run, savegame, everyone, worldName, log }) {
    let code = null, queue = [], world = "", back = [], failed = 0;
    const symbols = new Map(), known = new Map();            // index -> symbol; INSTANCE -> what its function tells
    const symbolAt = i => { let s = symbols.get(i); if (s === undefined) { s = symbol(i); if (s === null) throw new Error(`no symbol ${i}`); symbols.set(i, s); } return s; };

    /// what the instance function of this name tells: {values: Map, bits: Set, error}, null: not known
    function told(name) {
        const id = String(name || "").toUpperCase();
        if (code === null || id === "") return null;
        if (known.has(id)) return known.get(id);
        const s = symbol(id), self = {}, values = new Map(), bits = new Set(), out = { values, bits, error: "" };
        if (s === null || !(s.address > 0)) { known.set(id, null); return null; }
        const role = symbol("SELF"), own = [s.index, ...(role === null ? [] : [role.index])];
        const external = (f, args, me) => {
            if (f === "HLP_GETINSTANCEID") return args[0] === me ? s.index : args[0] && args[0].other !== undefined ? args[0].other : -1;
            if (f === "HLP_ISVALIDNPC") return args[0] === me ? 1 : 0;
            if (args[0] !== me) return undefined;
            const i = args[1], v = args[2], was = values.get(i) || 0;
            if (f === GET) return was;
            if (f === HAS_BITS) return (was & v) !== 0 ? 1 : 0;
            if (f === SET) values.set(i, v);
            else if (f === ADD) values.set(i, was + v | 0);
            else if (f === BITS) { values.set(i, was | v); bits.add(i); }
            else if (f === NO_BITS) values.set(i, was & ~v);
            return undefined;
        };
        try { dryRun({ code, symbol: symbolAt, value, external, address: s.address, self, own }); }
        catch (e) { out.error = e.message; }
        known.set(id, out);
        return out;
    }
    /// a character gets what is missing; what the game has changed since then stays
    function give(c) {
        const t = c.valid === false || c.dead === true || c.isPlayer === true || c.health <= 0 ? null : told(c.instance);
        if (t === null) return;
        if (t.error !== "") ++failed;
        const got = [];
        for (const [i, v] of t.values) {
            const now = v === 0 ? undefined : run(GET, [c, i]);
            if (typeof now !== "number") continue;
            const next = t.bits.has(i) ? now | v : now === 0 ? v : now;
            if (next !== now) { run(SET, [c, i, next]); got.push(`${i}=${next}`); }
        }
        if (got.length > 0) back.push(`${c.name || c.instance} ${got.join(" ")}`);
    }

    return {
        /// the event "parser": the code of the scripts is needed later, only of a mod with these functions
        scan(event, sc) {
            if (event.name !== "GAME") return;
            code = sc.find(SET) === null || sc.find(GET) === null ? null : sc.code;
            symbols.clear(); known.clear(); queue = [];
        },
        /// the hero is in a world
        enter() {
            queue = []; back = []; failed = 0;
            world = String(worldName()).toUpperCase().replace(/^.*[\\/]/, "");
            if (code !== null && world !== "" && !(savegame.get(DONE, null) || []).includes(world)) queue = everyone();
        },
        tick(clock = Date.now) {
            if (queue.length === 0) return;
            const start = clock();
            while (queue.length > 0 && clock() - start < SLICE) {
                const c = queue.pop();
                try { give(c); } catch (e) { ++failed; }
            }
            if (queue.length > 0) return;
            savegame.set(DONE, [...(savegame.get(DONE, null) || []).filter(w => w !== world), world]);
            log(`${back.length} characters of ${world} have got what their instances tell the plugins${failed > 0 ? `, ${failed} not read to the end` : ""}${back.length > 0 ? `: ${back.join(", ")}` : ""}`.slice(0, LINE));
            back = [];
        },
        told,
        /// for the log: "53=5 71=16"
        about(c) { const t = told(c.instance); return t === null ? "" : [...t.values].map(([i, v]) => `${i}=${v}`).join(" ") + (t.error === "" ? "" : ` (${t.error})`); },
        /// for the log: the functions of the scripts that give the value `index` to a character, with the number that they give. Slow, once in a game
        places(index) {
            const set = code === null ? null : symbol(SET), found = [];
            if (set === null) return "";
            const word = at => code[at] | code[at + 1] << 8 | code[at + 2] << 16 | code[at + 3] << 24;
            const constant = s => (s.flags & 1) !== 0 ? value(s, 0) : s.name;
            const number = at => { try { return code[at] === OP.PUSHI ? word(at + 1) : code[at] === OP.PUSHV ? constant(symbolAt(word(at + 1))) : null; } catch (e) { return null; } };
            for (let at = code.indexOf(OP.BE, 10); at >= 0 && found.length < 400; at = code.indexOf(OP.BE, at + 1)) if (word(at + 1) === set.index && number(at - 10) === index) found.push([at, number(at - 5), "?", -1]);
            for (let i = 0; ; ++i) {
                const s = symbol(i);
                if (s === null) break;
                if ((s.flags & 12) !== 0 || s.type < 5 || !(s.address > 0)) continue;
                for (const f of found) if (s.address <= f[0] && s.address > f[3]) { f[3] = s.address; f[2] = s.name; }
            }
            return found.map(([, v, name]) => `${name}=${v}`).join(" ").slice(0, LINE);
        }
    };
}

exports.createInstanceVars = createInstanceVars;
