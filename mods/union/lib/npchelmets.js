// The helmets of the others. OpenGothic has one place for an armor, so a helmet (an armor only for the head: WEAR_HEAD without WEAR_TORSO) that a
// script gives a character with AI_EquipArmor took its armor off: a skeleton of New Balance was a skull and a sword in the air, without the 250 of
// protection of its body. Here the helmet is a thing on the head, the armor stays. A character that wears a helmet in the place of the armor already
// (from an older savegame, or AI_EquipBestArmor has chosen it) gets the armor of its bag back. The hero has his own (lib/worn.js).
// Nothing here knows an item of a modification.
"use strict";

const ARMOR = 1 << 4, BODY = 1, HEAD = 2, BONES = ["ZS_HELMET", "BIP01 HEAD"];
const SAVED = "helmets", EVERY = 500, AROUND = 5000, MOST = 10, TOLD = 20;

const upper = name => String(name || "").toUpperCase();
const onlyHead = wear => (wear & (BODY | HEAD)) === HEAD;

/// `call(name, ...)`: a function of lib/scriptcalls.js. `itemData()`: {of(index)} of lib/itemdata.js or null. `world()`: the name of the world, "" while there is none
function createNpcHelmets({ npcs, call, scripts, savegame, itemData = () => null, world, log = () => { } }) {
    const wears = new Map(), drawn = new Map(), helpless = new Set(), told = new Set();
    let state = null, fresh = [], since = 0;
    const fieldsOf = (instance, field) => {
        const s = scripts.symbol(instance), data = itemData(), read = s && data !== null ? data.of(s.index) : null;
        return read ? read.fields.filter(f => upper(f.field) === field).map(f => f.number) : null;
    };
    const load = () => state === null ? state = savegame.get(SAVED, null) || {} : state;
    const here = () => load()[world()] || (state[world()] = {});
    const keep = () => savegame.set(SAVED, state);
    /// one line for a kind of character, not for every one of an army
    function tell(text) { if (told.size < TOLD && !told.has(text)) { told.add(text); log(`[helmet] ${text}`); } }

    function put(npc, instance) {
        const bone = BONES.find(b => npc.setDecor(b, instance) === true);
        drawn.set(npc.serial, instance);
        tell(`${upper(npc.instance)} wears ${instance} ${bone === undefined ? "(the model does not take it, it is not seen)" : `on ${bone}`} with the armor ${npc.armor || "-"}`);
    }
    /// what a helmet gives, as oCNpc::AddItemEffects
    function protect(npc, instance) {
        const now = npc.protection || [];
        (fieldsOf(instance, "PROTECTION") || []).forEach((v, i) => { if (v !== 0 && i < now.length) npc.setProtection(i, now[i] + v); });
    }
    function give(npc, instance) {
        const all = here(), before = all[npc.id];
        if (before === undefined || before[0] !== upper(npc.instance) || before[1] !== instance) {
            protect(npc, instance);
            all[npc.id] = [upper(npc.instance), instance];
            keep();
        }
        put(npc, instance);
    }
    /// the helmet goes from the place of the armor to the head
    function repair(npc) {
        const helmet = upper(npc.armor);
        for (let i = 1; i <= MOST; ++i) {
            const armor = call("UNION_BODY_ARMOR", npc, i);
            if (typeof armor !== "number" || armor === 0) break;
            if (armor < 0) continue;
            call("UNION_WEAR", npc, armor);
            if (upper(npc.armor) === helmet) break;
            tell(`${upper(npc.instance)} had only ${helmet} on, it gets ${npc.armor} back`);
            give(npc, helmet);
            return;
        }
        helpless.add(npc.serial);
        tell(`${upper(npc.instance)} has only ${helmet} on and no armor in its bag`);
    }

    return {
        /// the place oCNpc::EquipItem, the characters that are not the hero. Also while a game is made: the character gets it with the next look
        equipItem(self, args) {
            const item = args[0];
            if (self === null || typeof self !== "object" || self.isPlayer === true || item === null || typeof item !== "object") return undefined;
            if ((item.category & ARMOR) === 0 || !onlyHead(item.wear | 0) || typeof self.setDecor !== "function") return undefined;
            fresh.push([self, self.serial, upper(item.instance)]);
            return 1;
        },
        tick(dt) {
            since += dt;
            if (since < EVERY || world() === "") return;
            since = 0;
            const now = fresh;
            fresh = [];
            for (const [npc, serial, instance] of now) if (npc.valid !== false && npc.serial === serial) give(npc, instance);
            const all = here();
            for (const c of npcs.nearby(AROUND) || []) {
                if (c.isPlayer || typeof c.setDecor !== "function") continue;
                const mine = all[c.id], armor = upper(c.armor);
                if (armor !== "" && !wears.has(armor)) { const w = fieldsOf(armor, "WEAR"); if (w !== null) wears.set(armor, w[0] | 0); }
                if (armor !== "" && onlyHead(wears.get(armor)) && !c.dead && !helpless.has(c.serial)) repair(c);
                // the decoration is not in the savegame
                else if (mine !== undefined && mine[0] === upper(c.instance) && drawn.get(c.serial) !== mine[1]) put(c, mine[1]);
            }
        },
        /// another world or another game. What came while it was made stays
        enter() {
            state = null; since = EVERY;
            drawn.clear(); helpless.clear(); told.clear();
            const all = world() === "" ? {} : here(), gone = Object.entries(all).filter(([id, [instance]]) => { const c = npcs.byId(Number(id)); return c === null || c === undefined || upper(c.instance) !== instance; });
            for (const [id] of gone) delete all[id];
            if (gone.length > 0) keep();
        }
    };
}

module.exports = { createNpcHelmets };
