// The engine that the plugins see: the answers for the functions of the engine and the places that OpenGothic runs.
"use strict";

const { createViews } = require("./views.js");
const { createOptions } = require("./options.js");
const { createPointer, LEFT } = require("./pointer.js");
const { createObjects } = require("./objects.js");
const { createRemembered } = require("./remembered.js");
const { createItemData } = require("./itemdata.js");
const { createExternals } = require("./externals.js");
const { createSymbols } = require("./symbols.js");
const { createHooks } = require("./hooks.js");
const { createEffects } = require("./scriptfx.js");
const { createShots } = require("./shots.js");
const { createThings } = require("./things.js");
const { defineDialogs } = require("./dialogs.js");
const sites = require("./sites.js");
const { createFlights } = require("./flights.js");
const { createBeasts } = require("./beasts.js");
const { createStandoff } = require("./standoff.js");
const { createScriptCalls } = require("./scriptcalls.js");
const { createFiles } = require("./files.js");
const { defineKeyNames } = require("./keynames.js");
const { setColors } = require("./colors.js");
const tables = require("./tables.js");

const ATR_STRENGTH = 4, ATR_DEXTERITY = 5;
const POINT = 64;                       // DAM_POINT

/// where the fields of the scripts begin in an object of the engine (lib/members.js)
const classBases = gothic => { const f = (tables[gothic] || {}).fields; return f === undefined ? {} : { C_NPC: f.oCNpc.idx, C_ITEM: f.oCItem.idx }; };

/// npc.weaponState -> the weapon mode of the engine, which has a dagger at 2
const weaponMode = who => who.weaponState < 2 ? who.weaponState : who.weaponState + 1;

/// CGameManager::ExitSession of a plugin: after the credits the game goes back to the main menu. The plugin of New Balance calls it for a second "New
/// game" too, where the original has to be started again and this game does not: nothing happens then
function endOfCredits({ symbol, call, log }) {
    return () => {
        const titles = symbol("RX_TITLESSTARTED");
        if (!titles || titles.value !== 1) return false;
        log("the credits are over: back to the main menu");
        call("UNION_EXIT_SESSION");
        return true;
    };
}

/// `symbol(name)` looks into the scripts of the game: {index, value} or null. `watch(name, fn)` is scripts.watch, `wrap(name, fn)`
/// places.wrap (false without them).
/// `exists(name)`: the game has a file of the name, in its volumes or its folders (the files of the engine, lib/files.js)
function createRuntime({ union: process, engine, log, symbol, display, store, gothic, game: world, scripts, owner, failed, watch = () => false, wrap = () => false, first = () => false, exists = () => false, touch = false, instead = {}, opened = () => false, falls = null, made = {} }) {
    // what is answered for a function of the engine, by its address: lib/hooks.js gives it to a hook as the original
    const answers = new Map();
    // the functions of the engine that the hooks call while `trace.list` is an array: [address, result] (lib/hooks.js tells them in the log)
    const trace = { list: null };
    const kept = (address, r) => { if (trace.list !== null && trace.list.length < 64) trace.list.push([address, r]); return r; };
    /// the plugins call thousands of them in a second: the usual numbers of arguments without a list of them
    function traced(address, how, fn) {
        // a __fastcall has edx too
        switch (how.fastcall ? -1 : (how.cdecl ? 0 : 1) + (how.args || 0)) {
            case 0: return () => kept(address, fn());
            case 1: return a => kept(address, fn(a));
            case 2: return (a, b) => kept(address, fn(a, b));
            case 3: return (a, b, c) => kept(address, fn(a, b, c));
            default: return (...a) => kept(address, fn(...a));
        }
    }
    const union = Object.assign(Object.create(process), { define(address, how, fn) { answers.set(address, { how, fn }); return process.define(address, how, traced(address, how, fn)); } });
    // the hit with a weapon that runs now (attributeBonus)
    let attacker = null, attackerPtr = 0, victimPtr = 0, weaponPtr = 0, damagePtr = 0;
    let hero = null, inputPtr = 0;
    const off = new Set();              // the places where a plugin has failed

    /// health, its maximum, mana, its maximum, strength, dexterity: the order of the engine
    const attributesOf = who => [who.health, who.maxHealth, who.mana, who.maxMana, who.strength, who.dexterity];
    const isAttacker = ptr => attacker !== null && ptr === attackerPtr;
    const zstring = ptr => { const text = union.u32(ptr + 8); return text === 0 ? "" : union.str(text); };
    let textPtr = 0, textSize = 0;
    const makeText = (ptr, value) => {
        const need = value.length * 4 + 1;
        if (need > textSize) { textSize = need + 256; textPtr = union.alloc(textSize); }
        union.str(textPtr, value);
        union.call(engine.zstring.create, ptr, textPtr);
    };
    /// the same for a zSTRING that is made already
    const setText = (ptr, value) => {
        const need = value.length * 4 + 1;
        if (need > textSize) { textSize = need + 256; textPtr = union.alloc(textSize); }
        union.str(textPtr, value);
        union.call(engine.zstring.assign, ptr, textPtr);
    };
    const views = createViews({ union, view: engine.view, text: zstring, makeText, display, textures: { of: name => objects.textures.of(name), name: at => objects.textures.name(at) }, fonts: { of: name => objects.fonts.of(name), name: at => objects.fonts.name(at) } });
    // the characters, their things and the world: a character keeps its address, because the plugins remember it
    const itemData = createItemData({ scripts, hero: () => world.player && world.player.valid !== false ? world.player : null, log });
    const world3d = typeof effects !== "undefined" ? effects : {};
    const played = createEffects({ scripts, log, visual: typeof world3d.visual === "function" ? (...a) => world3d.visual(...a) : null });
    /// a sound at a place, without one at the hero
    const sound = typeof world3d.sound !== "function" ? null : (name, ...at) => {
        const h = world.player;
        return world3d.sound(name, ...(at.length === 3 ? at : h && typeof h.x === "number" ? [h.x, h.y + 100, h.z] : []));
    };
    const scriptCall = createScriptCalls({ scripts, log });
    const objects = createObjects({ faint: c => typeof debug !== "undefined" && typeof debug.faint === "function" && debug.faint(c, true), effect: played.play, effectAt: played.playAt, particles: (name, x, y, z) => typeof effects !== "undefined" && typeof effects.add === "function" ? effects.add(name, x, y, z, { loop: false }) : 0, script: scriptCall, spawn: (...a) => typeof npcs !== "undefined" && typeof npcs.spawn === "function" ? npcs.spawn(...a) : null, itemData, setText, union, gothic, engine, game: world, makeText, textOf: zstring, symbol, weaponMode, log, nameOf: index => { const s = scripts.symbol(index); return s === null ? "" : s.name; }, sound });
    /// what the plugins keep with the characters is in the savegame
    const remembered = createRemembered({ union, archive: engine.archive, objects, savegame: typeof savegame === "undefined" ? null : savegame, textOf: zstring, setText, log,
        worldName: () => globalThis.world && typeof globalThis.world.name === "function" ? globalThis.world.name() : "",
        everyone: () => [...(world.npcs && world.npcs.nearby ? world.npcs.nearby(1e9) : []), ...(world.player ? [world.player] : [])] });
    objects.settings.born = remembered.born;
    const characters = { get: ptr => objects.character(ptr), has: ptr => objects.character(ptr) !== undefined };
    const shots = createShots({ union, gothic, objects, makeText, setText, textOf: zstring, log, effects: {
        exists: played.exists, play: played.play, playAt: played.playAt, stop: played.stop, sound: (...a) => sound !== null && sound(...a) !== false,
        // of a newer app
        ...(typeof world3d.play === "function" ? { length: name => Number(world3d.sound(name)) || 0, everywhere: name => world3d.play(name) !== false, silence: () => world3d.silence(), zones: on => world3d.music(on) } : {}),
        fly: flight => flights.begin(flight) } });
    objects.settings.launch = shots.launch;
    objects.settings.sound = sound;
    objects.settings.exit = endOfCredits({ symbol, call: scriptCall, log });
    objects.settings.playEverywhere = shots.playEverywhere;
    /// the characters around the hero with him, and the ray of the game
    const around = cm => world.npcs && world.npcs.nearby ? [...world.npcs.nearby(cm), ...(hero ? [hero] : [])] : [];
    // `world` is the game here, the ray is of the global one
    const ray = globalThis.world && typeof globalThis.world.ray === "function" ? (...a) => globalThis.world.ray(...a) : null;
    const flights = createFlights({ fx: world3d, ray, near: around, objects, log, bang: played.playAt, sound: (...a) => sound !== null && sound(...a), hurt: (...a) => hooks.hurt(...a) });
    const things = createThings({ union, gothic, objects, answers, makeText, textOf: zstring, log, near: around,
        show: typeof effects !== "undefined" && typeof effects.mesh === "function" ? effects : null, ray });
    const symbols = createSymbols({ shots, union, scripts, answer: objects.answer, objects, makeText, setText, textOf: zstring, parserPtr: engine.parser.object, callFunc: engine.parser.callFunc, bases: classBases(gothic), log });
    const externals = createExternals({ instead, union, parser: engine.parser, objects, symbols, textOf: zstring, setText, owner, failed, asScript: (name, fn) => pointer.script(name, fn), log });
    const options = createOptions({ union, option: engine.option, text: zstring, makeText, store, log, touch, size: () => display.size(), music: on => { if (typeof world3d.music === "function") world3d.music(on); } });
    objects.settings.find = options.find;
    objects.settings.watch = options.watch;
    /// the settings that the player has changed while the plugins run: their functions are called as the menu of the original does
    function tellSettings() {
        const o = ((tables[gothic] || {}).fields || {}).zCOptionEntry, entry = { ptr: 0 };
        return options.tell((fn, section, key, value) => guarded(`the change of ${section}.${key}`, 0, () => {
            if (o) {
                if (entry.ptr === 0) { entry.ptr = union.alloc(o.size); for (const at of [o.varName, o.varValue, o.varValueTemp]) makeText(entry.ptr + at, ""); }
                union.u32(entry.ptr + o.changed, 1);
                setText(entry.ptr + o.varName, key);
                for (const at of [o.varValue, o.varValueTemp]) setText(entry.ptr + at, value);
            }
            try {
                symbols.pull();
                union.call(fn, 0, entry.ptr);
                symbols.push();
            } catch (e) { symbols.restore(); throw e; }
            return 0;
        }));
    }
    objects.settings.damage = (ptr, damage) => hooks.damaged(ptr, damage);
    objects.settings.felt = (by, c) => hooks.feels(by, c);
    let toldModels = false;
    objects.settings.showItem = (view, item) => {
        if (display.models === true) return views.model(view, item);
        if (!toldModels) { toldModels = true; log("the pictures of the things in the windows of the plugins need a newer app (screen.models)"); }
    };
    // the bytes of the keys are read by zCInput::KeyPressed itself: movzx eax, byte [eax + keys]
    const keysAt = union.u8(engine.game.keyPressed + 4) === 0x0F && union.u8(engine.game.keyPressed + 5) === 0xB6 ? union.u32(engine.game.keyPressed + 7) : 0;
    const keyState = keysAt === 0 ? null : (key, value) => key < 0 || key > 0x240 ? 1 : value === undefined ? union.u8(keysAt + key) : union.u8(keysAt + key, value);
    const pointer = createPointer({ union, display, views, busy: () => objects.heroUsesMob(), opened, state: keyState,
        amounts: () => views.shows(/^SNC_PLUS/), say: text => { if (typeof screen !== "undefined" && typeof screen.print === "function") screen.print(text); } });
    const beasts = createBeasts({ symbol, log });
    const hooks = createHooks({ made, symbols, beasts, shots, union, gothic, falls, slots: { "oCNpc::OnDamage": engine.npc.vtable + engine.npc.onDamageSlot }, objects, views, makeText, setText, textOf: zstring, answers, trace, nameOf: address => nameOf(address) || `0x${address.toString(16).toUpperCase()}`, watch, wrap, first, guarded: (place, value, fn) => guarded(place, value, fn), log,
        withKey: (key, fn) => pointer.withKey(key, fn), withActions: (actions, left, fn) => pointer.withActions(actions, left, fn), strictSaves: () => options.own("Union", "bPluginMayStopSaving", 0) !== 0,
        originalReach: () => options.own("Union", "bOriginalReach", 1) !== 0,
        say: text => { if (typeof screen !== "undefined" && typeof screen.print === "function") screen.print(text); } });
    const files = createFiles({ union, gothic, makeText, setText, textOf: zstring, exists, own: new Set((tables[gothic] || {}).own || []), log });
    const countFrame = objects.countFrame;
    /// a character that hangs in a fight (lib/standoff.js), [Union] bNewOrders=0 turns it off
    const standoff = createStandoff({ nearby: cm => world.npcs && world.npcs.nearby ? world.npcs.nearby(cm) : [], moveOf: hooks.moveOf, reachOf: (a, b) => objects.reachOf(a, b, false), script: scriptCall, log });
    /// the characters near the hero have their turn (oCNpc::ProcessNpc), [Union] iProcessNpcMs: 0 turns it off
    const turns = () => { played.nextFrame(); hooks.turns(every("iProcessNpcMs", 100)); if (every("bNewOrders", 1) !== 0) standoff.frame(); };
    /// a setting that every frame asks for is looked up twice in a second
    const lookedUp = new Map();
    function every(key, normal) {
        const now = Date.now(), was = lookedUp.get(key);
        if (was !== undefined && now - was.at < 500 && now >= was.at) return was.value;
        const value = options.own("Union", key, normal);
        lookedUp.set(key, { at: now, value });
        return value;
    }

    function define() {
        const { npc, game } = engine;
        for (const address of engine.zstring.methods) union.allow(address);
        for (const [begin, end] of engine.ranges) union.allow(begin, end);
        objects.define();
        remembered.define();
        // after the objects: the makers of the files are answered there as not done
        files.define();

        union.define(npc.getAttribute, { args: 1 }, (self, id) => {
            const who = isAttacker(self) ? attacker : characters.get(self);
            if (!who) return 0;
            return isAttacker(self) ? (id === ATR_STRENGTH ? who.strength : id === ATR_DEXTERITY ? who.dexterity : 0) : objects.changedAttribute(self, id) ?? (attributesOf(who)[id] || 0);
        });
        union.define(npc.getWeaponMode, {}, self => isAttacker(self) ? attacker.weaponMode : characters.has(self) ? weaponMode(characters.get(self)) : 0);
        union.define(npc.getWeapon, {}, self => isAttacker(self) ? (attacker.weapon ? weaponPtr : 0) : objects.weaponOf(self));
        for (const [address, worn] of [[npc.getEquippedMelee, objects.wornMelee], [npc.getEquippedRanged, objects.wornRanged]])
            union.define(address, {}, self => isAttacker(self) ? (attacker.weapon ? weaponPtr : 0) : worn(self));
        union.define(npc.getAttitude, { args: 1 }, (self, other) => {
            const a = characters.get(self), b = characters.get(other);
            const attitude = a && b ? a.attitude(b) : undefined;
            return attitude === undefined ? 2 : attitude;       // neutral
        });
        union.define(npc.isAPlayer, {}, self => characters.has(self) && characters.get(self).isPlayer);

        union.define(npc.getInstance, {}, self => characters.has(self) ? characters.get(self).instanceId : 0);
        // nothing is drawn over the inventory, see screen.draw
        union.define(npc.isInventoryOpen, {}, () => 0);

        options.define();
        views.define();
        setColors({ gothic, read: at => union.u32(at), write: (at, v) => union.u32(at, v) });
        try { objects.makeBars(); } catch (e) { log(`the bars of the screen are not made: ${e.message}`); }

        union.define(game.information, { cdecl: true }, () => objects.infoPtr());
        union.define(game.informationFinished, {}, () => !(hero && hero.talking));
        union.define(game.slotDir, { args: 2 }, (self, result) => { makeText(result, "current\\"); return result; });
        // the keys and the mouse: a finger on a window of a plugin (lib/pointer.js)
        inputPtr = union.alloc(0x1000);
        union.u32(inputPtr, game.inputVtable);
        union.u32(game.input, inputPtr);
        union.define(game.keyPressed, { args: 1 }, (self, key) => pointer.isDown(key) ? 1 : 0);
        union.define(game.keyToggled, { args: 1 }, (self, key) => pointer.isToggled(key) ? 1 : 0);
        objects.answer("zCInput_Win32::GetMouseButtonPressedLeft", "", () => pointer.isDown(LEFT) ? 1 : 0);
        objects.answer("zCInput_Win32::GetMouseButtonPressedRight", "", () => 0);
        defineKeyNames({ union, answer: objects.answer, text: zstring, makeText, touch });
        // zCInput::GetMousePos(x, y, wheel): how far the mouse has moved, the finger on the window of a plugin
        objects.answer("zCInput_Win32::GetMousePos", "", (self, x, y, z) => {
            const [dx, dy] = pointer.move();
            if (x !== 0) union.f32(x, dx);
            if (y !== 0) union.f32(y, dy);
            if (z !== 0) union.f32(z, 0);
            return 0;
        });
        // zCInput::GetState(action): how much the key of an action of the game (GAME_*) is pressed, 1 or 0 for the keys of the keyboard
        objects.answer("zCInput_Win32::GetState", "", (self, action) => pointer.isActive(action & 0xFFFF) ? 1 : 0, true);

        // the menu that is open now, while its hooks run
        objects.answer("zCMenu::GetActive", "", () => hooks.activeMenu());

        // the scripts of the game
        symbols.define();
        shots.define();
        things.define();
        defineDialogs({ union, gothic, layout: (((sites[gothic] || {}).objects) || {}).oCInfo, scripts, log });
        externals.define();

        attackerPtr = union.alloc(npc.size);
        victimPtr = union.alloc(npc.size);
        weaponPtr = union.alloc(engine.item.size);
        damagePtr = union.alloc(engine.damage.size);
        union.u32(attackerPtr, npc.vtable);
        union.u32(victimPtr, npc.vtable);
        // the last ones: the places that the game asks take the answers above as their original
        hooks.define();
    }

    /// the program of the player is the one that the plugins and the table of the addresses know
    const matches = () => engine.attributes.calls.every(a => union.u8(a) === 0xE8 && ((a + 5 + union.i32(a + 1)) >>> 0) === engine.npc.getAttribute) &&
        union.u32(engine.npc.vtable + engine.npc.onDamageSlot) === engine.npc.onDamage;

    /// the name of the function of the engine that begins at the address, null when it is not known
    let names = null;
    function nameOf(address) {
        if (names === null) {
            names = new Map();
            const t = tables[gothic] || { functions: {}, empty: [] };
            for (const [name, all] of Object.entries(t.functions)) for (const [a] of all) names.set(a, name);
            for (const [a, , name] of t.empty) names.set(a, name);
        }
        return hooks.nameOf(address) || names.get(address) || null;
    }

    /// a plugin works at the places that OpenGothic runs (then it has an effect in the game)
    const onDamageEntry = engine.npc.vtable + engine.npc.onDamageSlot;
    const damageCode = [[engine.attributes.begin, engine.attributes.dexterity], [engine.npc.getAttribute, engine.npc.getAttribute + 5]];
    const served = [
        ...damageCode,
        [onDamageEntry, onDamageEntry + 4],
        [engine.npc.onDamage, engine.npc.onDamage + 5]
    ];
    const isServed = ([address, size]) => served.some(([b, e]) => address < e && address + size > b) || hooks.isServed([address, size]);

    /// what the plugins find in the memory in this frame
    function refresh(dt, who) {
        hero = who;
        objects.refresh(dt);
        things.frame();
        flights.frame();
        remembered.frame();
    }

    /// a world is there or not: the plugins look at the pointer of the game
    function setGame(on) { union.u32(engine.game.pointer, on ? objects.gamePtr() : 0); }

    /// another world has other characters
    function forget() {
        objects.forget();
        itemData.forget();
        hero = null;
        union.u32(engine.npc.player, 0);
    }

    /// another world, `there`: it is loaded. The hero is found again in the next frame
    function leave(there) {
        objects.leave(there);
        beasts.newGame();
        standoff.newGame();
        played.forget();
        things.clear();
        flights.clear();
        shots.clear();
        options.changed("SOUND.MUSICENABLED");
        hero = null;
        union.u32(engine.npc.player, 0);
    }

    /// after the start of the plugins: the characters of a modification may be of another class
    function renew() {
        if (!objects.renewed()) return;
        const who = hero;
        forget();
        if (who !== null) refresh(0, who);
    }

    function fillDamage(from, to, type) {
        const { damage } = engine;
        for (let i = 0; i < damage.size; i += 4) union.u32(damagePtr + i, 0);
        union.u32(damagePtr + damage.attacker, from);
        union.u32(damagePtr + damage.victim, to);
        union.u32(damagePtr + damage.type, type);
    }

    /// a place where a plugin fails is off until the mod starts again: the game goes on as without the plugins
    function guarded(place, value, fn) {
        if (off.has(place)) return value;
        try {
            return fn();
        } catch (e) {
            off.add(place);
            log(`the hook of ${place} is off: ${e.message}`);
            return value;
        }
    }

    /// oCNpc::OnDamage: false when a plugin does not let the attacker hurt the victim
    function isHitAllowed(hit, player) {
        // the game asks the hooks in the hit itself (the place oCNpc::OnDamage)
        if (hooks.isOn("oCNpc::OnDamage")) return true;
        if (!union.isPatched(onDamageEntry, 4) && !union.isPatched(engine.npc.onDamage, 5)) return true;
        return guarded("the hits", true, () => {
            if (player) union.u32(engine.npc.player, objects.paint(player, true));
            const from = objects.paint(hit.attacker, true), to = objects.paint(hit.victim, true);
            fillDamage(from, to, hit.type);
            const asked = hooks.askedHit;
            asked.reached = false;
            asked.on = true;
            try { union.call(union.u32(onDamageEntry), to, damagePtr); } finally { asked.on = false; }
            return asked.reached;
        });
    }

    /// The bonus of the attributes for a hit with a weapon, null when the plugins do not change it
    function attributeBonus(hit) {
        const site = engine.attributes;
        if (!damageCode.some(([b, e]) => union.isPatched(b, e - b))) return null;
        return guarded("the damage", null, () => {
            attacker = hit;
            try {
                const { item } = engine;
                for (let i = 0; i < 3; ++i) {
                    union.u32(weaponPtr + item.condAtr + i * 4, hit.weapon ? hit.weapon.condAtr[i] : 0);
                    union.u32(weaponPtr + item.condValue + i * 4, hit.weapon ? hit.weapon.condValue[i] : 0);
                }
                fillDamage(attackerPtr, victimPtr, hit.type);
                const first = union.run(site.begin, site.strength, { [site.descriptor]: damagePtr });
                const second = union.run(site.strength, site.dexterity, first);
                // blunt and edge take the first value, only a point takes the second one
                return ((hit.type & 6) === 0 && (hit.type & POINT) !== 0 ? second.eax : first.eax) | 0;
            } finally {
                attacker = null;
            }
        });
    }

    return { remembered, tellSettings, isBusy: () => flights.count() > 0, savesPower: () => every("bSavePower", 1) !== 0, itemData, wears: w => { objects.settings.worn = w; }, healed: fn => { objects.settings.healed = fn; }, apart: fn => { objects.settings.apart = fn; }, pointer, countFrame, turns, define, matches, isServed, attributeBonus, isHitAllowed, leave, hooks, beasts, nameOf, loading: objects.next, refresh, renew, collect: objects.collectAll, acts: objects.acts, gameState: objects.gameState, setGame, views, options, externals, symbols };
}

exports.createRuntime = createRuntime;
exports.endOfCredits = endOfCredits;
