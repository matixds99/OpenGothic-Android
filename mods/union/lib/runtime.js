// The engine that the plugins see: the answers for the functions of the engine and the places that OpenGothic runs.
"use strict";

const { createViews } = require("./views.js");
const { createOptions } = require("./options.js");

const ATR_STRENGTH = 4, ATR_DEXTERITY = 5;
const POINT = 64;                       // DAM_POINT

/// npc.weaponState -> the weapon mode of the engine, which has a dagger at 2
const weaponMode = who => who.weaponState < 2 ? who.weaponState : who.weaponState + 1;

/// `symbol(name)` looks into the scripts of the game: {index, value} or null
function createRuntime({ union, engine, log, symbol, display, store, suggest }) {
    // the characters that the plugins have seen: they remember the addresses, so a character keeps its own
    const objects = new Map();          // id -> address
    const characters = new Map();       // address -> the character of the last call
    // the hit with a weapon that runs now (attributeBonus)
    let attacker = null, attackerPtr = 0, victimPtr = 0, weaponPtr = 0, damagePtr = 0;
    // the hit of OnDamage: true when the original function was reached
    let reached = false;
    let hero = null, gamePtr = 0, inputPtr = 0;
    const symbols = new Map();          // address of a zCPar_Symbol -> value
    const symbolPtr = new Map();        // name -> address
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
    const views = createViews({ union, view: engine.view, text: zstring, makeText, display });
    const options = createOptions({ union, option: engine.option, text: zstring, makeText, store, suggest });

    function define() {
        const { npc, parser, game } = engine;
        for (const address of engine.zstring.methods) union.allow(address);
        for (const [begin, end] of engine.ranges) union.allow(begin, end);

        union.define(npc.getAttribute, { args: 1 }, (self, id) => {
            const who = isAttacker(self) ? attacker : characters.get(self);
            if (!who) return 0;
            return isAttacker(self) ? (id === ATR_STRENGTH ? who.strength : id === ATR_DEXTERITY ? who.dexterity : 0) : attributesOf(who)[id] || 0;
        });
        union.define(npc.getWeaponMode, {}, self => isAttacker(self) ? attacker.weaponMode : characters.has(self) ? weaponMode(characters.get(self)) : 0);
        for (const address of [npc.getWeapon, npc.getEquippedMelee, npc.getEquippedRanged])
            union.define(address, {}, self => isAttacker(self) && attacker.weapon ? weaponPtr : 0);
        union.define(npc.getAttitude, { args: 1 }, (self, other) => {
            const a = characters.get(self), b = characters.get(other);
            const attitude = a && b ? a.attitude(b) : undefined;
            return attitude === undefined ? 2 : attitude;       // neutral
        });
        union.define(npc.isAPlayer, {}, self => characters.has(self) && characters.get(self).isPlayer);
        union.define(npc.onDamage, { args: 1 }, () => { reached = true; return 0; });

        union.define(npc.getInstance, {}, self => characters.has(self) ? characters.get(self).instanceId : 0);
        // nothing is drawn over the inventory, see screen.draw
        union.define(npc.isInventoryOpen, {}, () => 0);

        options.define();
        views.define();

        // the game itself: zeros, and only while a world is there
        gamePtr = union.alloc(0x400);
        for (let i = 0; i < 0x400; i += 4) union.u32(gamePtr + i, 0);
        const information = union.alloc(0x100);
        union.define(game.information, { cdecl: true }, () => information);
        union.define(game.informationFinished, {}, () => !(hero && hero.talking));
        union.define(game.slotDir, { args: 2 }, (self, result) => { makeText(result, "current\\"); return result; });
        // the keys: there is no keyboard on a phone
        inputPtr = union.alloc(0x1000);
        union.u32(inputPtr, game.inputVtable);
        union.u32(game.input, inputPtr);
        union.define(game.keyPressed, { args: 1 }, () => 0);
        union.define(game.keyToggled, { args: 1 }, () => 0);

        // the scripts of the game
        union.define(parser.getIndex, { args: 1 }, (self, name) => {
            const s = symbol(zstring(name));
            return s === null ? -1 : s.index;
        });
        union.define(parser.getSymbol, { args: 1 }, (self, name) => {
            const text = zstring(name).toUpperCase();
            const s = symbol(text);
            if (s === null) return 0;
            if (!symbolPtr.has(text)) symbolPtr.set(text, union.alloc(0x40));
            symbols.set(symbolPtr.get(text), s.value === null ? 0 : s.value);
            return symbolPtr.get(text);
        });
        union.define(parser.getValue, { args: 2 }, (self, result) => { union.u32(result, symbols.get(self) || 0); return 0; });
        union.define(parser.defineExternal, { args: 1, cdecl: true }, () => 0);

        attackerPtr = union.alloc(npc.size);
        victimPtr = union.alloc(npc.size);
        weaponPtr = union.alloc(engine.item.size);
        damagePtr = union.alloc(engine.damage.size);
        union.u32(attackerPtr, npc.vtable);
        union.u32(victimPtr, npc.vtable);
    }

    /// the program of the player is the one that the plugins and the table of the addresses know
    const matches = () => engine.attributes.calls.every(a => union.u8(a) === 0xE8 && ((a + 5 + union.i32(a + 1)) >>> 0) === engine.npc.getAttribute) &&
        union.u32(engine.npc.vtable + engine.npc.onDamageSlot) === engine.npc.onDamage;

    /// a plugin works at the places that OpenGothic runs (then it has an effect in the game)
    const onDamageEntry = engine.npc.vtable + engine.npc.onDamageSlot;
    const damageCode = [[engine.attributes.begin, engine.attributes.dexterity], [engine.npc.getAttribute, engine.npc.getAttribute + 5]];
    const served = [
        ...damageCode,
        [onDamageEntry, onDamageEntry + 4],
        [engine.npc.onDamage, engine.npc.onDamage + 5]
    ];
    const isServed = ([address, size]) => served.some(([b, e]) => address < e && address + size > b);

    /// the character in the memory of the plugins, with the fields that they read
    function object(who) {
        const { npc } = engine;
        let ptr = objects.get(who.id);
        if (ptr === undefined) {
            ptr = union.alloc(npc.size);
            objects.set(who.id, ptr);
            union.u32(ptr, npc.vtable);
            union.u32(ptr + npc.inventory, npc.inventoryVtable);
        }
        characters.set(ptr, who);
        return ptr;
    }

    function update(who) {
        const { npc } = engine;
        const ptr = object(who);
        const target = who.target;
        union.u32(ptr + npc.fightMode, weaponMode(who));
        union.u32(ptr + npc.instance, who.instanceId);
        union.u32(ptr + npc.enemy, target ? object(target) : 0);
        for (let i = 0; i < npc.aiVarCount; ++i) union.u32(ptr + npc.aiVars + i * 4, who.aiVar(i) || 0);
        if (who.isPlayer) union.u32(npc.player, ptr);
        return ptr;
    }

    /// what the plugins read of the player in every frame
    function updatePlayer(who) {
        const { npc } = engine;
        hero = who;
        if (who === null) { union.u32(npc.player, 0); return; }
        const ptr = object(who);
        attributesOf(who).forEach((v, i) => union.u32(ptr + npc.attributes + i * 4, v));
        for (const [field, v] of [["level", who.level], ["experience", who.experience], ["experienceNext", who.experienceNext], ["learningPoints", who.learningPoints],
                                  ["instance", who.instanceId], ["fightMode", weaponMode(who)]])
            union.u32(ptr + npc[field], v);
        union.u32(npc.player, ptr);
    }

    /// a world is there or not: the plugins look at the pointer of the game
    function setGame(on) { union.u32(engine.game.pointer, on ? gamePtr : 0); }

    /// another world has other characters
    function forget() {
        objects.clear();
        characters.clear();
        hero = null;
        union.u32(engine.npc.player, 0);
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
        if (!union.isPatched(onDamageEntry, 4) && !union.isPatched(engine.npc.onDamage, 5)) return true;
        return guarded("the hits", true, () => {
            if (player) update(player);
            const from = update(hit.attacker), to = update(hit.victim);
            fillDamage(from, to, hit.type);
            reached = false;
            union.call(union.u32(onDamageEntry), to, damagePtr);
            return reached;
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

    return { define, matches, isServed, attributeBonus, isHitAllowed, forget, updatePlayer, setGame, views, options };
}

exports.createRuntime = createRuntime;
