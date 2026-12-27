// The things that a plugin itself puts into the world: a zCVob with a mesh (the stone in the air that a troll has thrown). The plugin makes
// it, moves it in its own loop, looks with rays for what it meets and does the damage with oCNpc::OnDamage, all with its own code. Here
// are the functions of the engine that it needs for it: the mesh by its name, the turning of a vob, a ray. The game only shows the mesh
// (effects.mesh, effects.place). Nothing here knows a plugin or a modification.
"use strict";

const SITES = require("./sites.js");
const { meets } = require("./flights.js");
const PLACE = [0x0C, 0x1C, 0x2C];                            // of a matrix
const FLAGS = { G2: 0x104, G1: 0xE4 }, SHOWN = 1, FADES = 4;  // zCVob: showVisual, drawBBox3D, visualAlphaEnabled
const MOST = 40, LASTS = 60000;                              // things at once; ms that one is there at most
const RAYS = 400, NEAR_MS = 100;                             // rays in a frame; ms: who is around is asked again
const MIDDLE = 90, FEET = 3;                                 // cm: the middle of a man; a ray that begins so near to the place of a character begins there
const POLYGONS = 64, WIDE = 50;                              // the last ones that were met; the side of one
const NO_VOBS = 1 << 1 | 1 << 11, NO_WORLD = 1 << 4;         // zTRACERAY_VOB_IGNORE, _VOB_IGNORE_CHARACTER, _STAT_IGNORE
const MESH = /\.(3DS|MRM|MDS|ASC|MMB|MMS|MDL)$/;

/// `show` {mesh(name, matrix), place(id, matrix), remove(id)}, `ray(x, y, z, x, y, z)` {x, y, z, nx, ny, nz} or null: of the game, both
/// may be missing in an older app. `near(cm)`: the characters around the hero
function createThings({ union, gothic, objects, answers, makeText, textOf, log, show = null, ray = null, near = () => [] }) {
    const site = SITES[gothic] || {}, functions = site.functions || {}, V = (site.objects || {}).zCVob || {}, NAME = ((site.objects || {}).zCObject || {}).objectName;
    const M = (site.objects || {}).zCMaterial || {}, P = (site.objects || {}).zCPolygon || {};
    const report = ((site.objects || {}).zCWorld || {}).traceRayReport, trafo = objects.trafo;
    const u32 = union.u32, f32 = union.f32;
    const visuals = new Map(), names = new Map();            // the name of a mesh -> its object, and back
    const things = new Map();                                // a vob in the world -> {name, id, told, since}
    const bits = new DataView(new ArrayBuffer(4)), floatOf = v => { bits.setUint32(0, v >>> 0); return bits.getFloat32(0); };
    const matrix = vob => Array.from({ length: 16 }, (_, i) => f32(vob + trafo + i * 4));
    const placeOf = p => PLACE.map(o => f32(p + trafo + o)), vec = p => [0, 4, 8].map(o => f32(p + o));
    const missing = new Set();                               // the meshes that the game does not have
    let told = 0;

    /// the constructor of a vob leaves its matrix as zeros here
    function upright(vob) {
        if (PLACE.some((_, i) => f32(vob + trafo + i * 0x14) !== 0)) return;
        for (const i of [0, 5, 10, 15]) f32(vob + trafo + i * 4, 1);
    }
    /// zCVisual::LoadVisual: a mesh is known by its name only
    function load(text, before) {
        const name = textOf(text).toUpperCase();
        if (/\.PFX$/.test(name)) { const p = functions["zCParticleFX::Load"], known = p && answers.get(p[0]); return known ? known.fn(text) : 0; }
        if (!MESH.test(name)) return before(text);
        let p = visuals.get(name);
        if (p === undefined) {
            p = union.alloc(0x100);
            u32(p, V.vtable); u32(p + 4, 0x10000);
            makeText(p + NAME, name);
            visuals.set(name, p); names.set(p, name);
        }
        return p;
    }
    // a plugin may give the mesh before it puts the vob into the world, or after it
    function add(world, vob, before) {
        const r = before(world, vob);
        if (vob !== 0) { u32(vob + V.homeWorld, world); enter(vob); }
        return r;
    }
    function dress(vob, visual) { u32(vob + V.visual, visual); if (names.has(visual)) enter(vob); }
    function enter(vob) {
        const name = names.get(u32(vob + V.visual));
        if (name === undefined || u32(vob + V.homeWorld) === 0 || things.has(vob) || things.size >= MOST) return;
        upright(vob);
        u32(vob + FLAGS[gothic], u32(vob + FLAGS[gothic]) | SHOWN);
        things.set(vob, { name, id: 0, since: Date.now(), at: "" });
        if (told < 20) { ++told; log(`a plugin puts ${name} into the world`); }
    }
    function remove(vob) {
        const t = things.get(vob);
        if (t === undefined) return;
        things.delete(vob);
        if (t.id !== 0 && show !== null) show.remove(t.id);
    }
    /// zCVob::RotateWorld(axis, degrees)
    function rotate(vob, axis, angle) {
        upright(vob);
        const a = vec(axis), l = Math.hypot(...a), w = floatOf(angle) * Math.PI / 180;
        if (!(l > 0) || !Number.isFinite(w)) return 0;
        const [x, y, z] = a.map(v => v / l), c = Math.cos(w), s = Math.sin(w), t = 1 - c, m = matrix(vob);
        const R = [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
        for (let i = 0; i < 3; ++i) for (let k = 0; k < 3; ++k) f32(vob + trafo + i * 16 + k * 4, R[i][0] * m[k] + R[i][1] * m[4 + k] + R[i][2] * m[8 + k]);
        return 0;
    }

    let people = [], peopleAt = 0, rays = 0;
    function around() {
        const now = Date.now();
        if (now - peopleAt >= NEAR_MS || now < peopleAt) { peopleAt = now; people = near(5000); }
        return people.filter(c => c.valid !== false);
    }
    /// The place of a character is its middle in the original and between its feet here: a ray from it or to it goes from the middle, on the
    /// ground every stone would be in its way
    const middle = p => around().some(c => Math.abs(p[0] - c.x) <= FEET && Math.abs(p[1] - c.y) <= FEET && Math.abs(p[2] - c.z) <= FEET) ? [p[0], p[1] + MIDDLE, p[2]] : p;

    /// the same for a ray that looks straight down for the ground around a character, at the height of its place
    const down = (p, end) => end[1] < p[1] && Math.abs(end[0] - p[0]) < 1 && Math.abs(end[2] - p[2]) < 1 && around().some(c => Math.abs(p[1] - c.y) <= FEET) ? [p[0], p[1] + MIDDLE, p[2]] : p;

    /// a polygon of the world that a ray has met: three corners in its plane and a material. A plugin compares the addresses (it does not look
    /// at the same one twice), so the last ones have their own
    const polygons = [];
    let nextPolygon = 0, material = 0;
    function polygon(at, normal) {
        if (P.vertex === undefined) return 0;
        if (material === 0) material = union.alloc((M.size || 0x100) + 0x40);
        let p = polygons[nextPolygon % POLYGONS];
        if (p === undefined) {
            const corners = union.alloc(0x10), points = [0, 1, 2].map(() => union.alloc(0x40));
            p = { ptr: union.alloc(P.size + 0x20), points };
            points.forEach((v, i) => u32(corners + i * 4, v));
            u32(p.ptr + P.vertex, corners); u32(p.ptr + P.material, material); u32(p.ptr + P.polyNumVert, 3);
            polygons.push(p);
        }
        ++nextPolygon;
        const l = Math.hypot(...normal) || 1, n = normal.map(v => v / l), side = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const one = cross(side, n), k = Math.hypot(...one) || 1, u = one.map(v => v / k), w = cross(n, u);
        // the order of the corners as in the engine, its axes are left-handed: (v2 - v0) x (v1 - v0) is the normal. The other way round the ground is a ceiling
        [at, at.map((v, i) => v + w[i] * WIDE), at.map((v, i) => v + u[i] * WIDE)].forEach((c, i) => c.forEach((v, j) => f32(p.points[i] + j * 4, v)));
        return p.ptr;
    }

    /// zCWorld::TraceRayNearestHit(from, way, the vobs to be left out, flags), for the things of a plugin: the answer is in the report of the
    /// world. A plugin looks so for the ground under a place, for a free way to it and for what its thing meets
    function trace(world, fromPtr, wayPtr, left, flags) {
        return look(world, fromPtr, wayPtr, left === 0 ? [] : Array.from({ length: Math.min(256, u32(left + 8)) }, (_, i) => u32(u32(left) + i * 4)), flags);
    }
    function look(world, fromPtr, wayPtr, left, flags) {
        if (report === undefined || ray === null && things.size === 0 || ++rays > RAYS) return 0;
        const begin = vec(fromPtr), end = vec(wayPtr).map((v, i) => v + begin[i]);
        if (![...begin, ...end].every(Number.isFinite)) return 0;
        const from = down(middle(begin), end), way = middle(end).map((v, i) => v - from[i]);
        const out = new Set(left);
        let best = 1.0001, who = 0, normal = [0, 1, 0];
        const ground = ray === null || (flags & NO_WORLD) !== 0 ? null : ray(...from, ...from.map((v, i) => v + way[i]));
        const long = Math.hypot(...way) || 1;
        if (ground) { best = Math.hypot(ground.x - from[0], ground.y - from[1], ground.z - from[2]) / long; normal = [ground.nx, ground.ny, ground.nz]; }
        if ((flags & NO_VOBS) === 0)
            for (const c of around()) {
                if (c.dead === true) continue;
                const ptr = objects.npcObject(c);
                if (ptr === 0 || out.has(ptr)) continue;
                const t = meets(from, way, c, objects.heightOf(ptr));
                if (t !== null && t < best) { best = t; who = ptr; normal = way.map(v => -v / long); }
            }
        const hit = best <= 1, at = world + report;
        u32(at, hit ? 1 : 0); u32(at + 4, who); u32(at + 8, hit && who === 0 ? polygon(from.map((v, i) => v + way[i] * best), normal) : 0);
        from.forEach((v, i) => { f32(at + 0xC + i * 4, hit ? v + way[i] * best : v + way[i]); f32(at + 0x18 + i * 4, normal[i]); });
        return hit ? 1 : 0;
    }

    /// oCVob::SearchNpcPosition(place): is there room for a character on the ground at the place, which goes down (or up) to it then
    const STEP = 100, DEEP = 600, HIGH = 170, ROOM = 40, FLAT = 0.6;
    function searchPlace(vob, at) {
        if (ray === null || at === 0) return 1;
        const [x, y, z] = vec(at), ground = ray(x, y + STEP, z, x, y - DEEP, z);
        if (!ground || !(ground.ny > FLAT)) return 0;
        const b = ground.y + MIDDLE;
        if (ray(x, b, z, x, ground.y + HIGH, z) || [[ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].some(([a, c]) => ray(x, b, z, x + a, b, z + c))) return 0;
        f32(at + 4, ground.y);
        return 1;
    }

    /// what the engine answers: after the ones of lib/objects.js, which go on for the rest
    function define() {
        if (trafo === undefined || V.visual === undefined) return;
        const over = (name, fn, part) => {
            const f = functions[name];
            if (f === undefined || part !== undefined && !f[2].includes(part)) return;
            const [address, args, , fast] = f, known = answers.get(address), before = known ? known.fn : () => 0;
            const how = fast ? { args: Math.max(0, args - 1), fastcall: true } : known ? known.how : /^zCVisual::LoadVisual$/.test(name) ? { args: 1, cdecl: true } : { args };
            if (!fast || union.version >= 6) union.define(address, how, (...a) => fn(...a, before));
        };
        over("zCVisual::LoadVisual", load);
        over("zCWorld::AddVob", add);
        over("zCVob::RemoveVobFromWorld", (vob, before) => { remove(vob); return before(vob); });
        over("zCVob::RotateWorld", rotate);
        over("zCVob::SetVisual", (vob, visual, before) => { dress(vob, visual); return before(vob, visual); });
        over("zCVob::SetVisual#text", (vob, text, before) => { dress(vob, load(text, () => 0)); return before(vob, text); });
        over("zCWorld::TraceRayNearestHit", trace);
        over("zCWorld::TraceRayNearestHit#vob", (world, from, way, vob, flags) => look(world, from, way, vob === 0 ? [] : [vob], flags));     // one vob to be left out
        over("oCVob::SearchNpcPosition", searchPlace);
    }
    /// after the plugins in every frame: the game shows the things where they are now
    function frame() {
        rays = 0;
        for (const [vob, t] of [...things]) {
            const flags = u32(vob + FLAGS[gothic]), gone = (flags & SHOWN) === 0 || (flags & FADES) !== 0 && !(f32(vob + V.visualAlpha) > 0);
            if (gone || Date.now() - t.since > LASTS) { remove(vob); continue; }
            if (show === null) continue;
            const m = matrix(vob), at = m.join();
            // (it has no place yet in its first frame)
            if (at === t.at || !m.every(Number.isFinite) || t.id === 0 && m[3] === 0 && m[7] === 0 && m[11] === 0) continue;
            t.at = at;
            try {
                if (t.id !== 0) { if (!show.place(t.id, m)) things.delete(vob); continue; }
                t.id = show.mesh(t.name, m);
                if (t.id === 0 && !missing.has(t.name)) { missing.add(t.name); log(`the game has no mesh ${t.name}`); }
            } catch (e) { things.delete(vob); log(`${t.name} of a plugin is not shown: ${e.message}`); }
        }
    }
    /// another world
    function clear() { peopleAt = 0; people = []; for (const vob of [...things.keys()]) remove(vob); }
    return { define, frame, clear, count: () => things.size };
}
exports.createThings = createThings;
