// The shots and the spells of the game as the engine has them, for the hooks of the plugins: the AI of an arrow in flight (oCAIArrow) with
// its item and its body, the report of its hit, the effect of a spell (oCVisualFX). And the other way: the effects and the sounds that a
// plugin makes itself with the objects of the engine, which the game plays.
"use strict";

const SITES = require("./sites.js");

// zCRigidBody: the bits after the last field (both games), bit 0: it falls
const BITS = 0x100, FALLS = 1, BODY_SIZE = 0x104;
const FLAGS = { G2: 0x104, G1: 0xE4 }, PHYSICS = 8;           // zCVob: showVisual, drawBBox3D, visualAlphaEnabled, physicsEnabled
const PLACE = [0x0C, 0x1C, 0x2C];                            // of a matrix
const LASTS = 15000;                                         // ms: an effect is over for the plugins by then (lib/scriptfx.js stops it)
const LONG = 180000, MUSIC = 20000, ENDLESS = 3600000;                          // ms: a sound whose length the game does not tell; one that is so long is a music
const SOUND_MS = 80;                                         // the same sound is not begun more often

function createShots({ union, gothic, objects, makeText, setText = makeText, textOf, log, effects = null }) {
    const site = SITES[gothic] || {}, L = site.objects || {}, trafo = objects.trafo;
    const u32 = union.u32, f32 = union.f32;
    const kept = new Map(), texts = new Set();
    /// an object of the class for a place of the hooks: made once, used again
    function object(cls, key, size = 0) {
        const id = `${key} ${cls}`;
        let p = kept.get(id);
        if (p === undefined) { p = union.alloc(Math.max(L[cls].size, size) + 0x40); kept.set(id, p); }
        if (L[cls].vtable) u32(p, L[cls].vtable);
        u32(p + 4, 1);
        return p;
    }
    const text = (at, value) => { if (texts.has(at)) setText(at, value); else { makeText(at, value); texts.add(at); } };
    const known = () => L.oCAIArrow !== undefined && L.zCVob !== undefined && trafo !== undefined;

    // --- the arrow
    /// The item of an arrow in the world, with its matrix (the length of it is the axis X, as in the original) and its body
    function arrowItem(key, thing, at, way) {
        const item = objects.itemObject(thing, `shot ${key}`, 1, true);
        if (item === 0) return 0;
        objects.freshItem(item);
        const l = Math.hypot(...way) || 1, [x, y, z] = way.map(v => v / l), flat = Math.hypot(x, z) || 1;
        // right (the way of the arrow is against it: New Balance goes back along it), up, front, place
        const right = [-x, -y, -z], front = [-z / flat, 0, x / flat];
        const up = [front[1] * right[2] - front[2] * right[1], front[2] * right[0] - front[0] * right[2], front[0] * right[1] - front[1] * right[0]];
        for (let i = 0; i < 3; ++i) [right[i], up[i], front[i], at[i]].forEach((v, k) => f32(item + trafo + i * 16 + k * 4, v));
        [0, 0, 0, 1].forEach((v, k) => f32(item + trafo + 48 + k * 4, v));
        const id = `${key} body`;
        let body = kept.get(id);
        if (body === undefined) { body = union.alloc(BODY_SIZE + 0x40); kept.set(id, body); f32(body, 1); f32(body + 4, 1); f32(body + 0xEC, 1); }
        u32(item + L.zCVob.rigidBody, body);
        objects.intoWorld(item);
        velocity(body, way);
        u32(body + BITS, u32(body + BITS) | FALLS);
        return item;
    }
    /// the velocity of a body in cm/s: read, or written
    function velocity(body, way) {
        if (way !== undefined) way.forEach((v, i) => f32(body + L.zCRigidBody.v + i * 4, v));
        return [0, 4, 8].map(i => f32(body + L.zCRigidBody.v + i));
    }
    const falls = body => (u32(body + BITS) & FALLS) !== 0;

    /// An oCAIArrow with all of it: `thing` {instance, count}, `at` its place, `way` its velocity, `owner` and `target` addresses (0: none)
    function arrow(key, thing, at, way, owner, target) {
        if (!known()) return null;
        const vob = arrowItem(key, thing, at, way);
        if (vob === 0) return null;
        const A = L.oCAIArrow, B = L.oCAIArrowBase, ai = object("oCAIArrow", key);
        for (let i = 0x2C; i < A.size; i += 4) u32(ai + i, 0);
        u32(ai + B.vob, vob); u32(ai + A.arrow, vob); u32(ai + A.owner, owner); u32(ai + A.targetNPC, target);
        return { ai, vob, body: u32(vob + L.zCVob.rigidBody) };
    }

    /// the report of the hit for oCAIArrow::ReportCollisionToAI: where it is, the arrow and what it has met (0: the world)
    function report(key, at, vob, other) {
        const R = L.zCCollisionReport, p = object("zCCollisionReport", key);
        at.forEach((v, i) => f32(p + R.m_oContactPoint + i * 4, v));
        [[R.m_poCollObject0, other, "other"], [R.m_poCollObject1, vob, "arrow"]].forEach(([to, who, name]) => {
            const c = who === 0 ? 0 : object("zCCollisionObject", `${key} ${name}`);
            if (c !== 0) u32(c + L.zCCollisionObject.m_pvClientData, who);
            u32(p + to, c);
        });
        return p;
    }
    /// what the original does with the arrow of a report: it has met something, and that takes its speed
    function landed(shot, npc) {
        const B = L.oCAIArrowBase;
        u32(shot.ai + B.collisionOccured, 1);
        if (npc && B.hasHit !== undefined) u32(shot.ai + B.hasHit, 1);
        velocity(shot.body, [0, 0, 0]);
    }
    /// zCVob::SetPhysicsEnabled is the one of the program, it changes a bit: a plugin that takes it from the arrow lets it stay where it is
    const moves = vob => { u32(vob + FLAGS[gothic], u32(vob + FLAGS[gothic]) | PHYSICS); };
    const isStill = vob => (u32(vob + FLAGS[gothic]) & PHYSICS) === 0;

    /// the effect of a spell in flight or at work: whose it is (the origin and the inflictor), its target and its name
    /// `more`: {spell, level, kinds, damage} what the effect tells of itself; `visible`: it has a picture (a hook asks for it before it gives the class of
    /// the collision)
    function spellEffect(key, name, caster, target, more = {}) {
        const V = L.oCVisualFX;
        if (V === undefined || trafo === undefined) return 0;
        const p = object("oCVisualFX", key);
        for (let i = 0; i < 64; i += 4) u32(p + trafo + i, u32(caster + trafo + i));
        u32(p + V.origin, caster); u32(p + V.inflictor, caster); u32(p + V.target, target);
        text(p + V.fxName, name);
        const s = state(p);
        s.name = name; s.from = s.inflictor = caster; s.to = target;
        s.values = { spell: more.spell || 0, level: more.level || 1, kind: more.kinds || 0, damage: more.damage ? bitsOf(more.damage) : 0 };
        met.delete(p);
        if (more.visible !== undefined) u32(p + L.zCVob.visual, more.visible ? object("oCVisualFX", "the picture of an effect") : 0);
        return p;
    }

    // --- the effects that a plugin makes: new oCVisualFX, SetByScript, Init, Cast. `effects`: {exists(name), play(name, from, to), playAt(name,
    // x, y, z), stop(name), sound(name, x, y, z)} of the game
    // What a newer app has too: length(name) in ms (undefined: it cannot tell, 0: no such sound), everywhere(name) a sound without a place,
    // silence() all the sounds end, zones(on) the music of the zones; and fly(flight) of lib/flights.js
    const met = new Map();
    const made = new Map(), names = new Map(), sounds = new Map(), soundAt = new Map(), told = new Set();
    let parser = 0, handle = 0;
    const state = self => {
        let s = made.get(self);
        if (s === undefined) {
            // an effect that is gone leaves its place in the memory to another one: only the last ones are kept
            if (made.size >= 200) made.delete(made.keys().next().value);
            made.set(self, s = { name: "", from: 0, inflictor: 0, to: 0, at: null, begun: 0, over: false, values: {} });
        }
        return s;
    };
    const place = vob => PLACE.map(o => f32(vob + trafo + o));
    const setName = (self, at) => {
        const s = { name: "", from: 0, inflictor: 0, to: 0, at: null, begun: 0, over: false, values: {} };
        made.delete(self); state(self); made.set(self, s);     // it is made now, whatever was there
        s.name = textOf(at).trim().toUpperCase();
        if (L.oCVisualFX !== undefined) makeText(self + L.oCVisualFX.fxName, s.name);
    };
    const field = (self, name, v) => { if (L.oCVisualFX !== undefined) u32(self + L.oCVisualFX[name], v); };
    const from = (self, vob) => { state(self).from = vob; field(self, "origin", vob); };
    const by = (self, vob) => { state(self).inflictor = vob; field(self, "inflictor", vob); };
    const to = (self, vob) => { const s = state(self); s.to = vob; s.at = null; field(self, "target", vob); };
    const toPlace = (self, at) => { const s = state(self); s.to = 0; s.at = at === 0 ? null : [0, 4, 8].map(i => f32(at + i)); };
    function cast(self) {
        const s = state(self);
        if (s.name === "" || effects === null || s.begun !== 0 && !s.over) return 0;
        s.begun = Date.now(); s.over = false;
        // whose it is: a character has it on its body, a thing or a place only where it is
        const who = objects.character(s.from), target = objects.character(s.to), near = s.at !== null ? s.at : s.to !== 0 && target === undefined ? place(s.to) : null;
        const goal = near !== null ? near : target !== undefined ? place(s.to) : null;
        // a projectile goes from its place to the other one and hurts there: the game does this for its own spells only
        if (goal !== null && effects.fly && (s.values.projectile || s.values.damage) && effects.fly({ name: s.name, from: place(s.from !== 0 ? s.from : s.inflictor), to: goal, owner: s.inflictor || s.from,
            damage: floatOf(s.values.damage || 0), kind: s.values.kind || 0, spell: s.values.spell || 0, done: () => { s.over = true; } })) return 0;
        const done = who !== undefined ? effects.play(s.name, who, target) : target !== undefined && s.from === 0 ? effects.play(s.name, target, target)
            : s.from !== 0 ? effects.playAt(s.name, ...place(s.from)) : near !== null ? effects.playAt(s.name, ...near) : false;
        if (!done) s.over = true;
        return 0;
    }
    /// oCVisualFX::CreateAndPlay with the sign of a projectile: from the matrix of the one (a plugin may have changed it for the moment) to the
    /// matrix of the other. false: the caller plays it as another effect
    const launch = (name, from, to, damage, kind) => effects !== null && effects.fly !== undefined && to !== 0 && to !== from
        && effects.fly({ name: name.trim().toUpperCase(), from: place(from), to: place(to), owner: from, damage, kind }) === true;
    const end = self => { const s = state(self); if (s.begun !== 0 && !s.over) { s.over = true; if (effects !== null) effects.stop(s.name); } return 0; };
    const over = self => { const s = state(self); return s.begun !== 0 && (s.over || Date.now() - s.begun >= LASTS) ? 1 : 0; };

    /// The parser of the effects (oCVisualFX::fxParser): a plugin asks it whether an effect is there before it makes one
    const isParser = self => parser !== 0 && self === parser;
    function symbolOf(name) {
        const n = name.trim().toUpperCase();
        if (!names.has(n)) {
            let p = 0;
            if (n !== "" && effects !== null && effects.exists(n)) { p = union.alloc(0x60); makeText(p, n); }
            names.set(n, p);
        }
        return names.get(n);
    }

    function soundOf(at) {
        const n = textOf(at).trim().toUpperCase();
        if (n === "") return 0;
        if (!sounds.has(n)) { const p = union.alloc(0x100); if (L.zCSndFX_MSS !== undefined) u32(p, L.zCSndFX_MSS.vtable); u32(p + 4, 0x10000); makeText(p + 0x10, n); sounds.set(n, p); sounds.set(p, n); }
        return sounds.get(n);
    }
    /// how long a sound is: a plugin counts with it when its music is over
    const lengths = new Map();
    function lengthOf(name) {
        if (typeof name !== "string" || name === "") return 0;
        if (!lengths.has(name)) {
            // the program counts the length of a long one (more than 48 s) wrong, it may come out as thousands of years
            const ms = effects !== null && effects.length ? effects.length(name) : undefined;
            lengths.set(name, ms > ENDLESS ? LONG : ms);
        }
        return lengths.get(name) || LONG;
    }
    /// Game_PlaySound: a sound that is heard everywhere, the music of a boss
    let ownMusic = false;
    function playEverywhere(name) {
        const n = name.trim().toUpperCase();
        if (n === "" || effects === null || !effects.everywhere) return false;
        lengthOf(n);
        const ms = lengths.get(n);
        if (ms === 0) { if (!told.has(n) && told.size < 40) { told.add(n); log(`the game has no sound ${n} of a plugin`); } if (!ownMusic && effects.zones) effects.zones(true); return true; }
        if (!effects.everywhere(n)) return false;
        if (ms >= MUSIC) { ownMusic = true; log(`[music] ${n}, ${Math.round(ms / 1000)} s`); }
        return true;
    }
    function silence() { ownMusic = false; if (effects !== null && effects.silence) effects.silence(); return 0; }
    /// another world: the music of a plugin ends with the old one
    function clear() { if (ownMusic) silence(); if (effects !== null && effects.zones) effects.zones(true); }

    function play(name, vob) {
        const now = Date.now();
        if (typeof name !== "string" || name === "" || effects === null || now - (soundAt.get(name) || 0) < SOUND_MS) return 0;
        soundAt.set(name, now);
        const c = vob === 0 ? undefined : objects.character(vob);
        const at = vob === 0 ? null : c !== undefined ? [c.x, c.y + 100, c.z] : place(vob);
        if (effects.sound(name, ...(at === null ? [] : at)) && !told.has(name) && told.size < 40) { told.add(name); log(`the game plays the sound ${name} of a plugin`); }
        return ++handle;
    }

    /// the answers for the functions above. `args` places on the stack
    function define() {
        const E = site.effects;
        if (E === undefined) return;
        parser = union.alloc(0x100);
        u32(E.fxParser, parser);
        const value = name => [(self, v) => { state(self).values[name] = v; return 0; }, self => state(self).values[name] || 0];
        const [setDamage, damage] = value("damage"), [setKind, kind] = value("kind"), [setSpell, spell] = value("spell"), [setCat, cat] = value("cat"),
            [setTypes, types] = value("types"), [setMagic, magic] = value("magic"), [setProjectile, projectile] = value("projectile"), [setLevel, level] = value("level");
        const nothing = () => 0;
        // zCBspBase::CollectVobsInBBox3D(list, box), a __fastcall: the characters, the things are not told
        if (E.inBox !== undefined && union.version >= 6) union.define(E.inBox, { args: 1, fastcall: true }, (self, list, box) => {
            if (list === 0 || box === 0) return 0;
            const all = objects.inBox([0, 4, 8].map(i => f32(box + i)), [12, 16, 20].map(i => f32(box + i))), n = u32(list + 8);
            if (all.length === 0) return 0;
            if (u32(list + 4) < n + all.length) union.call(E.room, list, n + all.length - u32(list + 4));
            all.forEach((p, i) => u32(u32(list) + (n + i) * 4, p));
            u32(list + 8, n + all.length);
            return 0;
        });
        // the class of the collision of an effect: the box of all the particles, or what the thing itself touches
        const setClass = (site.functions || {})["zCVob::SetCollisionClass"], classes = E.collision;
        if (setClass !== undefined && classes !== undefined) union.define(setClass[0], { args: setClass[1] }, (self, cls) => { met.set(self, cls === classes.box ? 1 : 0); return 0; });
        const V = {
            Open: nothing, SetOrigin: (self, vob) => { from(self, vob); return 0; }, SetInflictor: (self, vob) => { by(self, vob); return 0; },
            GetOrigin: self => state(self).from, GetTarget: self => state(self).to, GetInflictor: self => state(self).inflictor,
            InvestNext: nothing, SetLevel: setLevel, GetLevel: level, Cast: cast, Stop: end, Kill: end, Play: nothing, CanBeDeleted: over, IsFinished: over, IsLooping: nothing,
            SetByScript: (self, name) => { setName(self, name); return 0; }, SetDuration: nothing, Reset: nothing, SetCollisionEnabled: nothing, SetCollisionCandidates: nothing,
            SetDamage: setDamage, SetDamageType: setKind, GetDamageType: kind, GetDamage: self => floatOf(damage(self)),
            IsASpell: self => spell(self) > 0 ? 1 : 0, SetSpellType: setSpell, GetSpellType: spell, SetSpellCat: setCat, GetSpellCat: cat, GetSpellTargetTypes: types, SetSpellTargetTypes: setTypes,
            GetSendsAssessMagic: magic, SetSendsAssessMagic: setMagic, GetIsProjectile: projectile, SetIsProjectile: setProjectile,
            "SetTarget(zCVob": (self, vob) => { to(self, vob); return 0; }, "SetTarget(zVEC3": (self, at) => { toPlace(self, at); return 0; },
            "Init(zCVob const*,zVEC3": (self, vob, at) => { from(self, vob); toPlace(self, at); return 0; },
            "Init(zCVob const*,zCVob": (self, vob, target, who) => { from(self, vob); to(self, target); by(self, who === 0 ? vob : who); return 0; },
            // an array of vobs: the origin, the inflictor, the targets
            "Init(zCArray": (self, list) => {
                const n = Math.min(3, u32(list + 8)), all = n > 0 ? Array.from({ length: n }, (_, i) => u32(u32(list) + i * 4)) : [];
                from(self, all[0] || 0); by(self, all[1] || all[0] || 0); to(self, all[2] || 0);
                return 0;
            }
        };
        const M = {
            LoadSoundFX: (self, name) => soundOf(name), LoadSoundFXScript: (self, name) => soundOf(name),
            "PlaySound(": (self, fx) => play(sounds.get(fx), 0), "PlaySound3D(zCSoundFX": (self, fx, vob) => play(sounds.get(fx), vob),
            "PlaySound3D(zSTRING": (self, name, vob) => play(textOf(name).trim().toUpperCase(), vob), StopSound: nothing, StopAllSounds: silence, GetPlayingTimeMSEC: (self, name) => lengthOf(textOf(name).trim().toUpperCase()), IsSoundActive: nothing, UpdateSound3D: nothing
        };
        const X = { GetPlayingTimeMSEC: self => lengthOf(sounds.get(self)), IsLooping: nothing, GetIsFixed: nothing, SetVolume: nothing, SetLooping: nothing, SetIsFixed: nothing };
        for (const [functions, all] of [[E.oCVisualFX, V], [E.zCSndSys_MSS, M], [E.zCSndFX_MSS, X]])
            for (const [name, [address, args]] of Object.entries(functions || {})) {
                const key = Object.keys(all).filter(k => name.startsWith(k.includes("(") ? k : `${k}(`))[0];
                if (key !== undefined) union.define(address, { args, float: key === "GetDamage" || key === "GetPlayingTimeMSEC" }, all[key]);
            }
    }
    const bits = new DataView(new ArrayBuffer(4));
    const floatOf = v => { bits.setUint32(0, v >>> 0); return bits.getFloat32(0); };
    const bitsOf = v => { bits.setFloat32(0, v); return bits.getUint32(0); };

    /// what the last hook has made of the collision of the effect: 1 the box of the particles, 0 a projectile, undefined: nothing
    const meets = p => met.get(p);

    return { known, meets, arrow, velocity, falls, report, landed, isStill, moves, spellEffect, isParser, symbolOf, define, launch, playEverywhere, clear };
}

exports.createShots = createShots;
