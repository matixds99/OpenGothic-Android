// A character that fights gets another enemy. The scripts of a mod may do it so: they turn its perceptions off, give it the new target and start
// ZS_Attack (or ZS_MM_Attack) again, although it is in this state already. The original engine runs the state from its beginning, and there the
// perceptions are turned on again. OpenGothic goes on in the old one when the end of the state is not wanted (AI_StartState(npc, state, 0, "")): the
// character did not feel a blow any more and stayed with this enemy until the end. Here the state begins again, as in the original.
"use strict";

const AGAIN = { ZS_ATTACK: "UNION_ATTACK_AGAIN", ZS_MM_ATTACK: "UNION_ATTACK_BEAST_AGAIN" };
const LINES = 40;

/// `watch(name, fn)` is scripts.watch, `symbol(index)` scripts.symbol, `call(name, ...args)` a function of lib/scriptcalls.js, `on()` do the plugins run
function createNewTarget({ watch, symbol, call, on, log = () => { } }) {
    const names = new Map();                                 // number of a function -> its name in capital letters
    let lines = 0, watches = false;
    const nameOf = index => {
        if (!names.has(index)) { const s = symbol(index); names.set(index, s === null || s === undefined ? "" : String(s.name).toUpperCase()); }
        return names.get(index);
    };
    function started([c, state, end]) {
        if (end !== 0 || c === null || typeof c !== "object" || c.isPlayer === true || !on()) return undefined;
        const name = nameOf(state), again = AGAIN[name];
        if (again === undefined || String(c.state).toUpperCase() !== name) return undefined;
        // the order of the scripts is in the queue already, this one comes after it. OTHER is still the one of the scripts
        if (call(again, c) !== undefined && lines++ < LINES) log(`[fight] ${c.name || c.instance} begins ${name} again, target ${c.target ? c.target.name || c.target.instance : "none"}`);
        return undefined;
    }
    /// every frame while the plugins run: without them nothing is watched
    return { start: () => { if (!watches) watches = watch("AI_StartState", started); return watches; }, newGame() { names.clear(); lines = 0; } };
}

exports.createNewTarget = createNewTarget;
