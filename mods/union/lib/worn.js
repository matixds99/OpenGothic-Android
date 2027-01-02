// What the hero wears at a place that OpenGothic does not have: a helmet (an armor with WEAR_HEAD: a crown), and with a modification a trophy
// (ITEM_TROPHY) or another magic thing with ON_EQUIP and no place of its own (a sceptre). The game has one place for an armor, so a helmet took
// the armor of the body off or the hooks of a plugin kept it from doing it, and a trophy had no place at all. Here each kind has one place, the
// scripts of the item run (ON_EQUIP, ON_UNEQUIP), and what it gives (protection, CHANGE_ATR) is added as oCNpc::AddItemEffects does it.
// What he wears is kept in the savegame. Nothing here knows an item of a modification.
"use strict";

const { isNative } = require("./wornlight.js");

const CAT = { NF: 1 << 1, FF: 1 << 2, ARMOR: 1 << 4, RUNE: 1 << 9, MAGIC: 0x80000000 };
const FLAG = { RING: 1 << 11, SHIELD: 1 << 18, AMULET: 1 << 22, BELT: 1 << 24, TROPHY: 1 << 25 };
const PLACED = FLAG.RING | FLAG.SHIELD | FLAG.AMULET | FLAG.BELT;
const WEAR_HEAD = 2, HEAD = ["ZS_HELMET", "BIP01 HEAD"];
const ASK = "UNION_ITEM_FUNCTION", ON = 0, OFF = 1, USE = 2;
const HANDS = ["ZS_RIGHTHAND", "ZS_LEFTHAND"];             // what a plugin puts there is not for the next game: an arrow of 0.9.86 to 0.9.88 stayed in it
const SAVED = "worn", EVERY = 500, ATTRIBUTES = 6;
const EQUIPPED = "INV_SLOT_EQUIPPED.TGA";
const FAR = 2000;                                           // cm between two looks: the hero did not walk, he was put to another place
const TOLD = "WARNNAKEDDAY", DRESSED = "UNION_NAKED_TOLD", INT = 2, CONST = 1;

const has = (value, bits) => ((value >>> 0) & (bits >>> 0)) !== 0;
const upper = name => String(name || "").toUpperCase();

/// New Balance warns a hero without an armor once ("do not run around naked"), and a creature has none. This function for the scripts that are being
/// loaded (lib/autorun.js) says that he was warned; the script forgets it by itself as soon as he wears an armor again
function nakedScript(sc) {
    const s = sc.find(TOLD);
    return s === null || s.type !== INT || s.count !== 1 || (s.flags & CONST) !== 0 || sc.find(DRESSED) !== null ? "" : `func void ${DRESSED}() { ${TOLD} = 1; };`;
}

/// `hero()`: the player or null. `call(name, ...)`: a function of lib/scriptcalls.js. `scripts`: the object of the game. `itemData()`: {of(index)} of
/// lib/itemdata.js or null. `pictures(list)`: the pictures of the inventory (inventory.icons). `trophy()`: ITEM_TROPHY of the scripts or null. `settled()`: the game is
/// made and the hero is in the world: before it the savegame is not the one of this hero. `creature(h)`: a spell has made a creature of him: his things are not
/// with him then, he wears them again when it ends. `variable(name)`: a number of the scripts or null. `light`: lib/wornlight.js or null
function createWorn({ hero, call, scripts, itemData, savegame, pictures = () => { }, exists = () => true, trophy = () => null, settled = () => true, creature = () => false, variable = () => null, light = null, log = () => { } }) {
    let state = null, imported = "", early = {}, since = 0, shown = "", drawn = "", busy = 0, was = null, changed = false;
    const indexOf = instance => { const s = scripts.symbol(instance); return s === null || s === undefined ? -1 : s.index; };
    const functionOf = (index, which) => { const f = call(ASK, index, which); return typeof f === "number" && f > 0 ? f : 0; };

    function load() {
        if (state !== null) return state;
        const s = savegame.get(SAVED, null) || {};
        state = { places: { ...s.places }, marks: [...(s.marks || [])], decor: { ...s.decor } };
        for (const slot of HANDS) delete state.decor[slot];
        // a savegame of the original: its hero has the attributes with the helmet already
        if (imported !== "" && state.places.helmet === undefined) { state.places.helmet = imported; imported = ""; onHead(state.places.helmet); }
        imported = "";
        // what a plugin has put on his bones before he was in the world
        for (const [slot, instance] of Object.entries(early)) if (instance === "") delete state.decor[slot]; else state.decor[slot] = instance;
        early = {};
        return state;
    }
    function keep() { savegame.set(SAVED, state); show(); }
    const wornNames = () => [...Object.values(load().places), ...load().marks];

    /// the frame of a worn thing in the bag
    function show() {
        const list = [...new Set(wornNames())], now = list.join(" ");
        if (now === shown) return;
        shown = now;
        pictures(list.length === 0 || !exists(EQUIPPED) ? [] : [{ image: EQUIPPED, instances: list, box: [0, 0, 8192, 8192], alpha: 1, own: true, behind: true }]);
    }

    /// "helmet", "trophy", "artifact", or null: the game has a place for it, or it is not worn
    function kindOf(item) {
        if (item === null || typeof item !== "object") return null;
        if (has(item.category, CAT.ARMOR)) return has(item.wear, WEAR_HEAD) ? "helmet" : null;
        if (has(item.flags, PLACED) || has(item.category, CAT.NF | CAT.FF | CAT.RUNE)) return null;
        const mark = trophy(), flagged = has(item.flags, mark === null ? FLAG.TROPHY : mark);
        if (!flagged && !has(item.category, CAT.MAGIC)) return null;
        const index = indexOf(item.instance);
        if (index < 0 || functionOf(index, ON) === 0) return null;
        return flagged ? "trophy" : functionOf(index, USE) === 0 ? "artifact" : null;
    }

    /// a function of the scripts with the hero as SELF; ITEM is the thing that UNION_ITEM_FUNCTION has found
    function withHero(fn) {
        const before = scripts.instance("SELF");
        scripts.instance("SELF", hero());
        try { return fn(); } finally { scripts.instance("SELF", before); }
    }

    /// what the item gives, `sign` 1 or -1
    function effects(instance, sign) {
        const h = hero(), index = indexOf(instance), data = itemData();
        if (index < 0) return;
        // a thing that has just gone away is there for its last function
        const gone = h.itemCount(instance) <= 0 && h.addItem(instance, 1);
        ++busy;
        try {
            const read = data === null ? null : data.of(index), values = name => read === null ? [] : read.fields.filter(f => upper(f.field) === name).map(f => f.number);
            const protection = h.protection || [], atr = values("CHANGE_ATR"), change = values("CHANGE_VALUE");
            values("PROTECTION").forEach((v, i) => { if (v !== 0 && i < protection.length) h.setProtection(i, protection[i] + v * sign); });
            atr.forEach((a, i) => {
                const v = change[i] | 0, now = [h.health, h.maxHealth, h.mana, h.maxMana, h.strength, h.dexterity][a];
                if (a > 0 && a < ATTRIBUTES && v !== 0) h.setAttribute(a, now + v * sign);
            });
            if (h.health > h.maxHealth) h.setAttribute(0, h.maxHealth);
            if (h.mana > h.maxMana) h.setAttribute(2, h.maxMana);
            const f = functionOf(index, sign > 0 ? ON : OFF);
            if (f !== 0) withHero(() => scripts.call(f));
        } catch (e) { log(`${instance}: its ${sign > 0 ? "ON_EQUIP" : "ON_UNEQUIP"} has failed: ${e.message}`); }
        finally { --busy; if (gone) h.removeItem(instance, 1); }
    }

    /// a thing on a bone of the model, "" takes it away. An older app cannot (npc.setDecor)
    function decorate(slot, instance) {
        const h = hero();
        if (h === null || typeof h.setDecor !== "function") return false;
        const done = h.setDecor(slot, instance, true) === true;
        if (light !== null && !isNative(h)) light.set(slot, done ? instance : "");
        return done;
    }
    function decor(slot, instance) {
        if (!settled()) { early[slot] = instance; return decorate(slot, instance); }
        load();
        if (instance === "") delete state.decor[slot]; else state.decor[slot] = instance;
        // the bones of a creature are not the ones of the hero: it is drawn when he is himself again
        const h = hero(), done = h !== null && creature(h) ? true : decorate(slot, instance);
        savegame.set(SAVED, state);
        return done;
    }
    function onHead(instance) { if (instance === "") { for (const s of HEAD) decor(s, ""); } else if (!decor(HEAD[0], instance)) { delete state.decor[HEAD[0]]; decor(HEAD[1], instance); } }

    /// what is on the bones now, `why` it is put there again: a new model has nothing, and a teleport has taken the crown away
    function draw(why) {
        const all = Object.entries(state.decor);
        if (all.length === 0) return;
        const failed = all.filter(([slot, instance]) => !decorate(slot, instance));
        log(`[worn] ${why}: ${all.map(([slot, instance]) => `${instance} on ${slot}`).join(", ")}${failed.length > 0 ? `; the model does not take ${failed.map(f => f[1]).join(", ")}` : ""}`);
    }
    /// the warning is for a hero without an armor, not for a creature
    function dressed() {
        if (variable(TOLD) !== 0 || !scripts.symbol(DRESSED)) return;
        try { scripts.call(DRESSED); } catch (e) { log(`${DRESSED}: ${e.message}`); }
    }

    function takeOff(kind) {
        const instance = load().places[kind];
        if (instance === undefined) return;
        delete state.places[kind];
        if (kind === "helmet") onHead("");
        effects(instance, -1);
        keep();
        log(`the hero takes off ${instance} (${kind})`);
    }
    function putOn(kind, instance) {
        takeOff(kind);
        state.places[kind] = instance;
        if (kind === "helmet") onHead(instance);
        effects(instance, 1);
        keep();
        log(`the hero puts on ${instance} (${kind})`);
    }

    /// the conditions of the item; the scripts tell the player what is missing, as for the things of the game
    function allowed(item) {
        const h = hero(), values = [h.health, h.maxHealth, h.mana, h.maxMana, h.strength, h.dexterity];
        for (let i = 0; i < 3; ++i) {
            const a = (item.condAtr || [])[i] | 0, need = (item.condValue || [])[i] | 0;
            if (a <= 0 || a >= ATTRIBUTES || need === 0 || values[a] >= need) continue;
            try { withHero(() => scripts.call("G_CANNOTUSE", 1, a, need)); } catch (e) { log(`${item.instance} needs ${need} of the attribute ${a}`); }
            return false;
        }
        return true;
    }
    const ours = self => self !== null && typeof self === "object" && self.isPlayer === true && busy === 0 && !creature(self) && scripts.symbol(ASK) !== null;

    return {
        /// the place oCNpc::Equip: the player has chosen the thing in his bag. undefined: it is not one of these
        equip(self, args) {
            if (!ours(self)) return undefined;
            const item = args[0], kind = kindOf(item);
            if (kind === null) return undefined;
            const instance = upper(item.instance);
            if (load().places[kind] === instance) takeOff(kind);
            else if (allowed(item)) putOn(kind, instance);
            return 0;
        },
        /// the place oCNpc::EquipItem: a script or a plugin puts a helmet on (AI_EquipArmor). It never goes to the place of the armor
        equipItem(self, args) {
            if (!ours(self) || args[0] === null || typeof args[0] !== "object" || !has(args[0].category, CAT.ARMOR) || kindOf(args[0]) !== "helmet") return undefined;
            const instance = upper(args[0].instance);
            if (load().places.helmet !== instance) putOn("helmet", instance);
            return 1;
        },
        /// the same while a game is made: the helmet is remembered, what it gives is in the attributes that come later
        making(self, args) {
            if (self === null || typeof self !== "object" || self.isPlayer !== true || kindOf(args[0]) !== "helmet") return undefined;
            imported = upper(args[0].instance);
            return 1;
        },
        /// a script says itself that its thing is worn (a plugin has a function for ITEM_ACTIVE): only the frame in the bag
        mark(instance, on) {
            if (!settled()) return;
            const name = upper(instance), at = load().marks.indexOf(name);
            if (name === "" || on === at >= 0) return;
            if (on) state.marks.push(name); else state.marks.splice(at, 1);
            keep();
        },
        /// a plugin puts a thing on a bone of the model (oCNpc::PutInSlot)
        decor: (slot, instance) => decor(upper(slot), upper(instance)),
        isWorn: instance => settled() && wornNames().includes(upper(instance)),
        helmet: () => settled() && load().places.helmet || "",
        tick(dt) {
            if (light !== null) light.tick();
            since += dt;
            const h = hero();
            if (since < EVERY || h === null || h.dead) return;
            since = 0;
            load();
            show();
            // a creature: the bag is empty until the spell ends, and nothing of it is sold
            if (creature(h)) {
                if (!changed) { changed = true; drawn = ""; log(`[worn] the hero is a creature (${h.instance}): ${wornNames().join(", ") || "nothing"} waits for him`); call("UNION_SILENT", h); }
                was = null;
                dressed();
                return;
            }
            changed = false;
            // what he has sold or given away is not worn any more
            for (const [kind, instance] of Object.entries(state.places)) if (h.itemCount(instance) <= 0) takeOff(kind);
            if (state.marks.some(m => h.itemCount(m) <= 0)) { state.marks = state.marks.filter(m => h.itemCount(m) > 0); keep(); }
            // a new model (another world, a savegame, the end of a transformation) has nothing on its bones
            const body = `${h.serial} ${h.instance} ${h.armor}`;
            const moved = was !== null && Math.hypot(h.x - was.x, h.y - was.y, h.z - was.z) > FAR;
            was = { x: h.x, y: h.y, z: h.z };
            if (body !== drawn || moved) { const why = body !== drawn ? "a new model" : "another place"; drawn = body; draw(why); }
        },
        /// the place oCNpc::CopyTransformSpellInvariantValuesTo: the hero becomes a creature now, he still has his own model. What is on its bones would
        /// stay (the crown was at the tail of a bloodfly): the game knows a bone by its name, and the creature does not have it
        turns() {
            const h = hero();
            if (h === null || !settled() || creature(h)) return;
            for (const slot of Object.keys(load().decor)) decorate(slot, "");
            drawn = "";
            dressed();
        },
        /// another world or another game
        enter() { if (light !== null) light.enter(); state = null; drawn = ""; shown = "?"; since = 0; was = null; changed = false; }
    };
}

module.exports = { createWorn, nakedScript };
