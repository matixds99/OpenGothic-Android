// The signs of a plugin on the things in the bags (oCItem::RenderItem): the kind of a weapon in the corner of its slot, a letter that is not read, a
// weapon of a quest, and a frame behind the things that are new. The game draws them (hud:label, inventory.icons), the pictures are the ones
// of the plugin (its volume), and they are chosen here as its hook does it.
"use strict";

const { createReadTexts } = require("./addons/common.js");

const K = { NF: 2, FF: 4, MUN: 8, DOCS: 64 }, F = { SWD: 1 << 14, AXE: 1 << 15, SWD2: 1 << 16, AXE2: 1 << 17, SHIELD: 1 << 18, BOW: 1 << 19, CROSSBOW: 1 << 20 };
// a plugin marks the kinds that the engine does not know with bits of C_Item.hp
const HP = { RAPIER: 1 << 1, SPEAR: 1 << 10, ORC: 1 << 15, UNDEAD: 1 << 16, HALBERD: 1 << 17, MAGIC: 1 << 18, QUEST: 1 << 19, DEX: 1 << 26 };
const BLUNT = 2, MANA_MAX = 3, DUAL = [0x10003, 0x40003];
const NEW = "INV_SLOT_MY.TGA", NEW_ALPHA = 0x46 / 255, UNREAD = "DOC_NEW.TGA";
const SETTINGS = { quest: ["AST", "bInvShowQuestItems", 1], kinds: ["AST", "bToggleInventoryLabels", 0], unread: ["AST", "bInvShowDocNewItems", 1], fresh: ["AST", "bShowNewItems", 1] };

/// the picture of the kind of a weapon, "" without one. {category, flags, damageType, hp, condition}
function kindOf(i) {
    const all = (i.category | i.flags) >>> 0, hp = i.hp | 0, has = bits => (all & bits) !== 0, is = bits => (hp & bits) !== 0, both = bits => (all & bits) === bits;
    if (has(K.NF)) {
        if (is(HP.UNDEAD)) return "INV_UNDEADWEAPON";
        if (is(HP.ORC)) return "INV_ORCWEAPON";
        if (DUAL.some(both)) return "INV_DUAL";
        if (is(HP.SPEAR)) return "INV_2H_SPEAR";
        if (is(HP.HALBERD)) return "INV_2H_HELLEBARDE";
        if (has(F.AXE2) && (i.condition | 0) === MANA_MAX) return "INV_2H_STAFF";
        if (has(F.SWD2)) return "INV_2H_SWORD";
        if (has(F.AXE2)) return i.damageType === BLUNT ? "INV_2H_HAMMER" : "INV_2H_AXE";
        if (is(HP.RAPIER)) return "INV_RAPIER";
        if (is(HP.DEX)) return "INV_DEXSWORD";
        if (is(HP.MAGIC)) return "INV_MAG_SWORD";
        if (has(F.SWD)) return "INV_SWORD";
        if (has(F.AXE)) return i.damageType === BLUNT ? "INV_MACE" : "INV_AXE";
        return has(F.SHIELD) ? "INV_SHIELD" : "";
    }
    if (has(K.FF)) return has(F.BOW) ? "INV_BOW" : has(F.CROSSBOW) ? "INV_CROSSBOW" : "";
    return has(K.MUN) ? "INV_AMMO" : "";
}

/// `game`: {hud, inventory, savegame, screen, focus, player}; `setting(section, key, normal)` a number;
/// `others()`: {labels, frames} that another plugin of this mod draws already
function createItemSigns({ game, setting, others = () => ({}), log = () => { } }) {
    const read = createReadTexts(game.savegame);
    let on = false, fresh = new Set(), known = null, shown = "", configured = false;
    const wants = what => on && setting(...SETTINGS[what]) !== 0;
    const has = picture => game.screen.hasImage(picture);

    function keep() { game.savegame.set("known items", [...known]); }
    function frames() {
        if (others().frames) return;
        const list = wants("fresh") && has(NEW) ? [...fresh] : [], now = list.join(" ");
        if (now === shown) return;
        shown = now;
        game.inventory.icons(list.length === 0 ? [] : [{ image: NEW, instances: list, box: [0, 0, 8192, 8192], alpha: NEW_ALPHA, own: true, behind: true }]);
    }
    function apply() {
        if (on && !configured && !others().labels && (wants("quest") || wants("kinds") || wants("unread"))) { configured = true; game.hud.configure({ labels: true }); }
        if (configured) game.hud.refreshLabels();
        frames();
    }
    return {
        hooked(is) { on = is; apply(); if (is) log("the game draws the signs of the items of a plugin"); },
        apply,
        /// hud:label: another mod of the labels has chosen already
        label(e) {
            if (!on || e.image) return;
            let name = "";
            if (wants("unread") && ((e.category | e.flags) & K.DOCS) !== 0 && e.useFunction && !read.has(String(e.useFunction).toUpperCase())) name = UNREAD;
            else if (wants("quest") && ((e.hp | 0) & HP.QUEST) !== 0) name = "INV_QUESTWEAPON.TGA";
            else if (wants("kinds")) { const k = kindOf(e); name = k === "" ? "" : `${k}.TGA`; }
            if (name === "" || !has(name)) return;
            e.image = name;
            e.color = 0xFFFFFF;
        },
        /// player:use: he has read it (the first state of a text)
        used(fn) { if (on && fn && (!/_S\d+$/i.test(fn) || /_S1$/i.test(fn)) && read.add(String(fn).toUpperCase())) game.hud.refreshLabels(); },
        /// inventory:change: what is new to him
        changed(e) {
            if (!on || known === null) return;
            for (const i of e.items || []) {
                const name = String(i.instance).toUpperCase();
                if (i.count > 0 && !i.gold && !known.has(name)) fresh.add(name);
                else if (i.count < 0) fresh.delete(name);
            }
            frames();
        },
        /// inventory:select: he looks at it
        selected(e) {
            const name = String(e.instance || "").toUpperCase();
            if (!on || known === null || name === "" || !fresh.delete(name)) return;
            known.add(name); keep(); frames();
        },
        /// a frame of a game: what he has when it begins is not new
        tick() {
            if (!on || known !== null || !game.player || !game.player.valid) return;
            const before = game.savegame.get("known items", null), bag = game.focus.items(true).map(i => i.instance.toUpperCase());
            known = new Set(before === null ? bag : before);
            if (before === null) keep(); else for (const n of bag) if (!known.has(n)) fresh.add(n);
            frames();
        },
        enter() { fresh = new Set(); known = null; shown = " "; }
    };
}

exports.createItemSigns = createItemSigns;
exports.kindOf = kindOf;
