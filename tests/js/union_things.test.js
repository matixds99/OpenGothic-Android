// The things that a plugin puts into the world itself (mods/union/lib/things.js, 0.9.72): the stone of a troll
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createThings } = require("../../mods/union/lib/things.js");
const SITES = require("../../mods/union/lib/sites.js");
const TRAFO = 0x3C, FLAGS = { G2: 0x104, G1: 0xE4 }, WORLD = 0x900000;

function stage(gothic, more = {}) {
    const S = SITES[gothic], V = S.objects.zCVob, words = new Map(), texts = new Map(), answers = new Map(), bits = new DataView(new ArrayBuffer(4)), shown = [], log = [], people = more.people || [];
    let next = 0x1000;
    const union = {
        version: 6, alloc(n) { const p = next; next += (n + 15) & ~15; return p; },
        u32(a, v) { if (v === undefined) return words.get(a) || 0; words.set(a, v >>> 0); return v; },
        f32(a, v) { if (v === undefined) { bits.setUint32(0, words.get(a) || 0); return bits.getFloat32(0); } bits.setFloat32(0, v); words.set(a, bits.getUint32(0)); return v; },
        define: (a, how, fn) => answers.set(a, { how, fn })
    };
    const show = more.show === undefined ? { mesh: (n, m) => { shown.push(["mesh", n, m[3], m[7], m[11]]); return 7; }, place: (id, m) => { shown.push(["place", id, m[3], m[7], m[11]]); return true; }, remove: id => { shown.push(["gone", id]); return true; } } : more.show;
    const t = createThings({ union, gothic, answers, makeText: (p, v) => texts.set(p, v), textOf: p => texts.get(p) || "", log: l => log.push(l), show, ray: more.ray || null, near: () => people,
        objects: { trafo: TRAFO, npcObject: c => c.ptr, heightOf: () => 180 } });
    t.define();
    const call = (name, ...a) => answers.get(S.functions[name][0]).fn(...a), text = v => { const p = union.alloc(0x14); texts.set(p, v); return p; }, vec = (...v) => { const p = union.alloc(12); v.forEach((x, i) => union.f32(p + i * 4, x)); return p; };
    const move = (vob, ...at) => at.forEach((v, i) => union.f32(vob + TRAFO + 0xC + i * 0x10, v));
    const angle = v => { bits.setFloat32(0, v); return bits.getUint32(0); };
    return { t, S, V, union, call, text, vec, move, angle, shown, log, flags: vob => vob + FLAGS[gothic], report: WORLD + S.objects.zCWorld.traceRayReport };
}
function stone(g) {
    const vob = g.union.alloc(0x400);
    g.call("zCWorld::AddVob", WORLD, vob);
    g.call("zCVob::SetVisual#text", vob, g.text("STONE.3DS"));
    return vob;
}

for (const gothic of ["G2", "G1"]) {
    test(`a mesh of a plugin is shown where it is, turned, and goes away with its flag, ${gothic}`, () => {
        const g = stage(gothic), vob = stone(g);
        g.t.frame();
        assert.deepEqual(g.shown, [], "it has no place yet");
        g.move(vob, 10, 20, 30); g.t.frame(); g.t.frame();
        g.move(vob, 11, 20, 30); g.t.frame();
        assert.deepEqual(g.shown, [["mesh", "STONE.3DS", 10, 20, 30], ["place", 7, 11, 20, 30]]);
        // a quarter of a turn around the vertical axis: what was in front is at the right
        g.call("zCVob::RotateWorld", vob, g.vec(0, 2, 0), g.angle(90));
        const m = [0, 4, 8, 0x10, 0x14, 0x18, 0x20, 0x24, 0x28].map(o => Math.round(g.union.f32(vob + TRAFO + o)) + 0);
        assert.deepEqual(m, [0, 0, 1, 0, 1, 0, -1, 0, 0]);
        g.union.u32(g.flags(vob), g.union.u32(g.flags(vob)) & ~1); g.t.frame();
        assert.deepEqual(g.shown.at(-1), ["gone", 7]);
        assert.equal(g.t.count(), 0);
    });

    test(`a ray of a thing meets a man, not the one who has thrown it, and the ground, ${gothic}`, () => {
        const thrower = { ptr: 0x700000, x: 0, y: 0, z: 0 }, man = { ptr: 0x710000, x: 100, y: 0, z: 0 }, g = stage(gothic, { people: [thrower, man], ray: (x, y, z, a, b, c) => b <= 0 ? { x: a, y: 0, z: c, nx: 0, ny: 1, nz: 0 } : null });
        const left = g.vec(0, 0, 0), list = g.union.alloc(0x20);
        g.union.u32(left, list); g.union.u32(left + 8, 1); g.union.u32(list, thrower.ptr);
        const from = g.vec(0, 90, 0), way = g.vec(200, 0, 0);
        assert.equal(g.call("zCWorld::TraceRayNearestHit", WORLD, from, way, left, 0x15), 0, "nothing of a plugin is there: as before");
        const vob = stone(g); g.move(vob, 0, 90, 0);
        assert.equal(g.call("zCWorld::TraceRayNearestHit", WORLD, from, way, left, 0x15), 1);
        assert.equal(g.union.u32(g.report + 4), man.ptr);
        assert.ok(Math.abs(g.union.f32(g.report + 0xC) - 55) < 1);
        assert.equal(g.call("zCWorld::TraceRayNearestHit", WORLD, from, way, left, 0x881), 0, "only the ground is asked for");
        assert.equal(g.call("zCWorld::TraceRayNearestHit", WORLD, from, g.vec(50, -90, 0), left, 0x881), 1);
        assert.equal(g.union.u32(g.report + 4), 0);
        assert.equal(g.union.f32(g.report + 0x1C), 1);
        assert.equal(g.call("zCWorld::TraceRayNearestHit", WORLD, g.vec(5000, 90, 0), way, left, 0x15), 0, "the ray of something else");
    });
}

test("a thing that is not shown stops nothing: no mesh, an error of the game, an older app", () => {
    for (const show of [{ mesh: () => 0 }, { mesh() { throw new Error("no"); } }, null]) {
        const g = stage("G2", { show }), vob = stone(g);
        g.move(vob, 1, 2, 3); g.t.frame(); g.move(vob, 2, 2, 3); g.t.frame();
        assert.ok(g.log.filter(l => /no mesh|not shown/.test(l)).length <= 1);
        g.t.clear();
        assert.equal(g.t.count(), 0);
    }
});

test("a picture is no mesh, and a vob without a mesh is no thing", () => {
    const g = stage("G2"), vob = g.union.alloc(0x400);
    assert.equal(g.call("zCVisual::LoadVisual", g.text("BLOOD.TGA")), 0);
    g.call("zCWorld::AddVob", WORLD, vob);
    assert.equal(g.t.count(), 0);
});
