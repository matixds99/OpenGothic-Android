// Who is attacked fights at once (mods/union/lib/attackstart.js): the order behind the state ZS_Attack. A small script made from nothing runs in the
// machine of daedalus_machine.js, the orders of a character go through the rule of the game (AI_StartState in common/world/objects/npc.cpp).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const lib = name => require(path.join(ROOT, "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { attackScripts } = lib("attackstart.js");
const { machine } = require("./daedalus_machine.js");

const EXTERNALS = [["AI_STOPLOOKAT", [T.INSTANCE], T.VOID], ["NPC_ISINSTATE", [T.INSTANCE, T.FUNC], T.INT], ["NPC_CLEARAIQUEUE", [T.INSTANCE], T.VOID], ["AI_STARTSTATE", [T.INSTANCE, T.FUNC], T.VOID], ["AI_GOTOWP", [T.INSTANCE], T.VOID]];
const BASE = `
class C_NPC { var int id; };
var C_NPC self; var int reason; var int waits; var int walks;
func void ZS_Attack() { };
func void ZS_Guide_Player_Loop() { AI_GotoWP(self); };`;
const ATTACK = `
func void B_Attack(var C_NPC slf, var C_NPC oth, var int attack_reason, var int wait) {
    reason = attack_reason; waits = wait;
    if (Npc_IsInState(slf, ZS_Attack)) { return; };
    Npc_ClearAIQueue(slf);
    AI_StartState(slf, ZS_Attack);
};`;

function dat(text) {
    const rows = [];
    for (const [name, params, back] of EXTERNALS) {
        rows.push([name, T.FUNC, F.CONST | F.EXTERNAL | (back === T.VOID ? 0 : F.RETURN), params.length, -1, 0, back]);
        params.forEach((t, i) => rows.push([`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID]));
    }
    const sc = new Script(rows, () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return sc;
}

/// a guide on its way with the orders of the game: what it does, in the order in which it does it
function guide(fixed) {
    const sc = dat(BASE + ATTACK), c = createCompiler(sc);
    if (fixed) for (const p of attackScripts(sc)) { const r = c.compile([{ name: "UNION.D", text: p.text }], p); assert.ok(r.ok, r.error); }
    const jorn = { name: "jorn" }, beast = { name: "beast" }, done = [];
    let orders = [["walk"]], state = "guide";
    const vm = machine(sc, {
        AI_STOPLOOKAT: n => { assert.equal(n, jorn); orders.push(["look"]); },
        AI_GOTOWP: () => { orders.push(["walk"]); },
        NPC_ISINSTATE: () => state === "attack" ? 1 : 0,
        NPC_CLEARAIQUEUE: () => { orders = []; },
        AI_STARTSTATE: () => { orders.push(["attack", false]); }
    });
    vm.setInstance("SELF", jorn);
    const run = () => {
        while (orders.length > 0) {
            const order = orders.shift();
            if (order[0] === "attack" && !order[1] && orders.length === 0 && state === "guide") {
                vm.call("ZS_GUIDE_PLAYER_LOOP");
                if (orders.length > 0) { orders.push(["attack", true]); continue; }
            }
            if (order[0] === "attack") state = "attack";
            done.push(order[0]);
        }
    };
    return { sc, vm, done, run, orders: () => orders, hit: () => vm.call("B_ATTACK", jorn, beast, 14, 3), value: n => vm.values[sc.find(n).index][0] };
}

test("a guide that is attacked fights before it walks on", () => {
    const old = guide(false);
    old.hit(); old.run();
    assert.deepEqual(old.done, ["walk", "attack"], "the scripts alone: the whole way first");
    const now = guide(true);
    now.hit(); now.run();
    assert.deepEqual(now.done, ["attack", "look"]);
    assert.deepEqual([now.value("REASON"), now.value("WAITS")], [14, 3], "the function of the game gets what it was given");
});

test("in the fight nothing is ordered any more", () => {
    const g = guide(true);
    g.hit(); g.run();
    g.hit();
    assert.deepEqual(g.orders(), []);
});

test("scripts that begin a fight in another way stay as they are", () => {
    assert.deepEqual(attackScripts(dat(BASE)), []);
    assert.deepEqual(attackScripts(dat(BASE + "func void B_Attack(var C_NPC slf) { };")), []);
    assert.deepEqual(attackScripts(dat(BASE.replace("ZS_Attack", "ZS_Other") + "func void B_Attack(var C_NPC slf, var C_NPC oth, var int a, var int b) { };")), []);
});

test("the module uses it for every game, and the rule of the game asks for orders that are empty", () => {
    const index = fs.readFileSync(path.join(ROOT, "mods", "union", "index.js"), "utf8");
    assert.equal(index.split("...attackScripts(sc)").length - 1, 3);
    const npc = fs.readFileSync(path.join(ROOT, "common", "world", "objects", "npc.cpp"), "utf8");
    assert.match(npc, /act\.i1==0 && &queue==&aiQueue && queue\.size\(\)==0 && isInRoutine/);
});
