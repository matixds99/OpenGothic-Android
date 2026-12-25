// The .patch files of Union (System/*.patch, System/Autorun/*.patch, in the volumes): changes of the memory of the program of the
// game, as Union makes them on the PC when it starts. Here the program (Gothic2.exe, GothicMod.exe) lives only in the memory of
// the DLL plugins, so a patch changes what the plugins run and read there, not the engine of OpenGothic.
//
// What is done: the blocks #engine [G1, G2A | ...], #patch [Name] (static too), #disable [Name], and in them the writes
// HEX @0x... = 'E9 EB 00', INT @0x... = 1, FLOAT @0x... = 1.5, BOOL @0x... = true, the addresses as numbers or
// ZenDef(g1, g1a, g2, g2a). The rest (variables of a patch, IF, #assembler, the functions of Union) is counted and named in
// the report, a patch with such lines is not written half: it is left out.
"use strict";

const upper = s => String(s).toUpperCase();
/// the engine of the program that the plugins run in: GothicMod.exe 1.08k or Gothic2.exe 2.6 (fix)
const programOf = game => game === "G1" ? "G1" : "G2A";
const ZENDEF = { G1: 0, G1A: 1, G2: 2, G2A: 3 };

function number(text, engine) {
    const t = text.trim();
    const z = /^ZenDef\s*\(([^)]*)\)$/i.exec(t);
    if (z) {
        const all = z[1].split(",").map(x => x.trim());
        if (all.length !== 4) return null;
        return number(all[ZENDEF[engine]], engine);
    }
    if (/^0x[0-9a-f]+$/i.test(t)) return Number.parseInt(t.slice(2), 16);
    if (/^-?\d+$/.test(t)) return Number(t);
    return null;
}

/// the text of a .patch: [{name, engines, writes: [{type, address, value}], unsupported: [lines], disable: [names]}]
function parsePatch(text, engine) {
    const lines = text.replace(/\r/g, "").split("\n");
    const patches = [], disabled = [];
    let engines = null, current = null, inAssembler = false;
    // an engine by the CRC32 of its program is not known here: such a block is left out
    const engineMatches = () => engines === null || engines.includes(engine);
    for (let n = 0; n < lines.length; n++) {
        const line = lines[n].replace(/(\/\/|;).*$/, "").trim();
        if (line === "") continue;
        const head = /^#\s*(\/?)\s*(\w+)\s*(.*)$/.exec(line);
        if (head) {
            const close = head[1] === "/", word = upper(head[2]), rest = head[3].trim();
            const list = () => (/^\[(.*)\]$/.exec(rest) || [null, rest])[1].split(",").map(x => upper(x.trim())).filter(x => x);
            if (word === "ASSEMBLER") {
                inAssembler = !close;
                if (current && !close) current.unsupported.push(`${n + 1}: #assembler`);
                continue;
            }
            if (inAssembler) continue;
            if (word === "ENGINE") { engines = close ? null : list(); continue; }
            if (word === "DISABLE" && !close) { disabled.push(...list()); continue; }
            if (word === "PATCH") {
                if (close) { current = null; continue; }
                const words = rest.replace(/^static\s+/i, "");
                current = { name: (/^\[(.*)\]$/.exec(words) || [null, words])[1].trim(), engines, matches: engineMatches(), writes: [], unsupported: [], line: n + 1 };
                patches.push(current);
                continue;
            }
            if (current) current.unsupported.push(`${n + 1}: #${head[2]}`);
            continue;
        }
        if (inAssembler || current === null) continue;
        const w = /^(HEX|INT|FLOAT|BOOL)\s*@\s*(.+?)\s*=\s*(.+)$/i.exec(line);
        const address = w ? number(w[2].replace(/^\((.*)\)$/, "$1"), engine) : null;
        if (w === null || address === null) { current.unsupported.push(`${n + 1}: ${line}`); continue; }
        const type = upper(w[1]), raw = w[3].trim();
        let value = null;
        if (type === "HEX") {
            const q = /^'([0-9a-f\s]*)'$/i.exec(raw);
            if (q) value = q[1].trim() === "" ? [] : q[1].trim().split(/\s+/).map(b => b.length === 2 ? Number.parseInt(b, 16) : NaN);
            if (value && value.some(Number.isNaN)) value = null;
        } else if (type === "INT") value = number(raw, engine);
        else if (type === "FLOAT") value = /^-?\d+(\.\d*)?$/.test(raw) ? Number(raw) : null;
        else value = upper(raw) === "TRUE" || raw === "1" ? 1 : upper(raw) === "FALSE" || raw === "0" ? 0 : null;
        if (value === null) { current.unsupported.push(`${n + 1}: ${line}`); continue; }
        current.writes.push({ type, address, value });
    }
    for (const p of patches) p.disabled = disabled.includes(upper(p.name));
    return { patches, disabled };
}

/// all the .patch files: `union` {patches(), text(path), u8, i32, f32}, `ready` the program is in the memory of the plugins
function applyPatches({ union, game, ready, log = () => { } }) {
    const engine = programOf(game), out = [];
    if (typeof union.patches !== "function") return out;
    const files = union.patches();
    const parsed = files.map(f => ({ file: f, text: union.text(f.path) })).map(x => ({ ...x, result: x.text === null ? null : parsePatch(x.text, engine) }));
    // #disable of one file turns off the patch of the same name in every file
    const disabled = new Set(parsed.flatMap(x => x.result ? x.result.disabled : []));
    for (const { file, result } of parsed) {
        const name = file.name;
        if (result === null) { out.push({ name, state: "failed", detail: "it cannot be read" }); continue; }
        let written = 0;
        const notes = [];
        for (const p of result.patches) {
            if (!p.matches) continue;
            if (disabled.has(upper(p.name))) { notes.push(`${p.name}: disabled`); continue; }
            if (p.unsupported.length > 0) { notes.push(`${p.name}: not done (${p.unsupported.slice(0, 2).join("; ")}${p.unsupported.length > 2 ? "; ..." : ""})`); continue; }
            if (!ready) { notes.push(`${p.name}: ${p.writes.length} writes wait for the program of the game`); continue; }
            try {
                for (const w of p.writes) {
                    if (w.type === "HEX") w.value.forEach((b, i) => union.u8(w.address + i, b));
                    else if (w.type === "FLOAT") union.f32(w.address, w.value);
                    else union.i32(w.address, w.value);
                }
                written += p.writes.length;
            } catch (e) {
                notes.push(`${p.name}: ${e.message}`);
            }
        }
        const matching = result.patches.filter(p => p.matches).length;
        const state = matching === 0 ? "skipped" : written > 0 && notes.every(n => /disabled$/.test(n)) ? "applied" : written > 0 ? "part" : ready ? "failed" : "waiting";
        const detail = [matching === 0 ? `nothing for ${engine}` : written > 0 ? `${written} writes in the program of the game (only the DLL plugins run it)` : "", ...notes].filter(x => x).join(", ");
        out.push({ name, state, detail });
        log(`the patch ${name}: ${state}${detail ? ", " + detail : ""}`);
    }
    return out;
}

exports.parsePatch = parsePatch;
exports.applyPatches = applyPatches;
exports.programOf = programOf;
