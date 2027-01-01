// The objects of the original engine in the memory of the plugins: the characters, their things, the world and the game, with the fields at
// the places where a plugin looks for them, and the answers for the functions that work with them. The numbers are in tables.js.
//
// The game goes on in OpenGothic, so an object here is a picture of the real one. It is painted before the plugins run (refresh), and what a
// plugin has changed in it goes back to the game after them (collect).
"use strict";

const tables = require("./tables.js");
const LAYOUTS = Object.fromEntries(Object.entries(require("./sites.js")).map(([game, s]) => [game, s.objects || {}]));
const { defineVobSearch } = require("./worldsearch.js");
const { entryOf } = require("./calls.js");
const { isChanged } = require("./summons.js");

// zTVobType
const VOB = { npc: 130, item: 129, mob: 133, inter: 134, door: 137, container: 136 };
const MOB_CLASS = m => m.container ? "oCMobContainer" : m.door ? "oCMobDoor" : "oCMobInter";
const DEXTERITY = 5, BOW_DRAWN = 4, CROSSBOW_DRAWN = 5;             // npc.weaponState
const WEAPONS = ["", "FIST", "1H", "1H", "2H", "BOW", "CBOW", "MAG", "", ""];   // the kinds of oCNpc::fmode in the names of the animations
const BODY = { mask: 0x1F, unconscious: 22, dead: 23 };      // BS_* without the flags
const TRANSFORMED = 1 << 12;                                 // BS_MOD_TRANSFORMED
const NEAR = 3000, SOME = 4, EVERY = 500, FIGHTERS = 3;      // cm around the hero; characters in a frame; ms between two looks around; these are there in every frame

/// oCGame::TriggerChangeLevel, not in the tables (no plugin calls it by its address)
const CHANGE_LEVEL = { G1: 0x63D480, G2: 0x6C7AF0 };
const EXIT_SESSION = 0x425790;             // CGameManager::ExitSession() of Gothic 2

/// `game` has the objects of the game: {player, npcs, focus}. `makeText(ptr, text)` makes a zSTRING, `textOf(ptr)` reads one,
/// `symbol(name)` looks into the scripts, `weaponMode(who)` is oCNpc::fmode, `effect(name, from, to)` lets the game play an effect (lib/scriptfx.js)
function createObjects({ itemData = null, setText = null, union, gothic, engine, game, makeText, textOf, symbol, weaponMode, log, sound, nameOf, effect = () => false, effectAt = () => false, particles = () => 0, script = () => undefined, spawn = () => null, faint = () => false }) {
    const { fields, vtables, classes, functions, own, variables, silent, empty, animations, fightAnimations = [], blows = [], modelSpeed = 0 } = tables[gothic];
    const N = fields.oCNpc, I = fields.oCItem, G = fields.oCGame, W = fields.oCWorld, V = fields.oCNpcInventory, M = fields.oCMobInter;
    const u32 = union.u32, f32 = union.f32;

    const HERO_ID = -2;                                      // PlayerId of the game (0xFFFFFFFE)

    // --- what is written already: a call into the memory for every field of every character in every frame would be slow
    const shadows = new Map();                               // address of an object -> Map(offset -> value)
    const shadowOf = ptr => { let s = shadows.get(ptr); if (s === undefined) shadows.set(ptr, s = new Map()); return s; };
    function put(ptr, s, at, value) { const v = value >>> 0; if (s.get(at) !== v) { s.set(at, v); u32(ptr + at, v); } }
    function putFloat(ptr, s, at, value) { if (s.get(at) !== value) { s.set(at, value); f32(ptr + at, value); } }
    function putText(ptr, s, at, value) { if (at !== undefined && s.get(at) !== value) { s.set(at, value); makeText(ptr + at, value || ""); } }

    // zCModel: numActiveAnis and the pointers behind it, zCModelAniActive: the frame, zCModelAni: the name and the number (both games)
    const MODEL_ANIS = 0x34, ANIS = 6, ANI_FRAME = 0x0C, ANI_NAME = 0x24, ANI_ID = 0x4C, ANI_LAYER = 0x6C, ANI_FPS = 25, PUFF_MS = 100;
    const speeds = new Map();                                // address of a character -> the speed of its animations that the game has
    let speedOf = () => { }, toldSpeeds = 0, modelAt = () => 0, lastDt = 16;
    let begun = 0;                                           // how many animations the hooks of the messages have begun: none, and the hook has refused the work
    let posts = null;                                        // {ptr, list}: what a hook posts for the character of its place
    let aniName = () => "";                                  // the name of an animation by its number
    let blowOf = () => -1;                                   // the number of the animation of a blow
    let held = null;                                         // a hook of a thing in the hands runs: what it has done to the bags and the hands (holding())
    let gift = null;                                         // the last item that a plugin has put into a bag: {self, item, n}
    let wornMelee = () => 0, wornRanged = () => 0;           // the weapon that a character has on the back, 0: none, or in the hand
    let onlyCounts = false, plays = null;                    // a hook runs for its numbers alone (byGame); the only animation that the hero has for it, null: his own ones
    let atWork = false;                                      // a hook of a mob, of a hit or of a blow that lands runs: the game does that work itself
    let inMessage = false;                                   // a hook of a message of the AI runs (message(), lib/hooks.js)
    let animated = (ptrs, fn) => fn(), playing = () => [], listAround = () => [];
    let posted = 0;                                          // the animations that the plugins have asked for with a message
    let acts = 0, equips = 0;                                            // how many times a plugin has changed something in the game

    // --- objects that are only there: a plugin asks for them, nothing of the game is in them
    let worldPtr = 0, gamePtr = 0, infoPtr = 0, timerPtr = 0, ticker = 0;
    const listNode = data => { const n = union.alloc(12); u32(n + 4, data); return n; };
    const ITEM_MORE = 0x100;                                 // a plugin gives the class oCItem fields of its own after the ones of the engine (New Balance)
    function make(cls, size) {
        const ptr = union.alloc((size || fields[cls].size) + 0x40);
        if (vtables[cls]) u32(ptr, vtables[cls]);
        u32(ptr + 4, 1);                                     // the count of the references
        return ptr;
    }
    /// the list {compare, data, next} of these objects; the first one has no data
    const listNodes = new Map();                             // the head -> its nodes
    function fillList(head, objects) {
        let nodes = listNodes.get(head);
        if (nodes === undefined) listNodes.set(head, nodes = []);
        while (nodes.length < objects.length) nodes.push(listNode(0));
        const s = shadowOf(head);
        let before = head;
        objects.forEach((o, i) => { put(nodes[i], shadowOf(nodes[i]), 4, o); put(before, before === head ? s : shadowOf(before), 8, nodes[i]); before = nodes[i]; });
        put(before, before === head ? s : shadowOf(before), 8, 0);
    }

    /// a world has pointers to its lists of the things, the characters and the items
    const worldLists = { npcs: 0, items: 0 };
    function newWorld() {
        const w = make("oCWorld");
        for (const at of [W.voblist, W.voblist_npcs, W.voblist_items]) u32(w + at, listNode(0));
        return w;
    }

    /// `half`: the half of the sizes of the body to its sides and to its front, the same `size` without it
    function place(ptr, s, F, x, y, z, degrees, size, height, half = null) {
        const a = degrees * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), at = F.trafoObjToWorld, box = F.bbox3D;
        // rows of a matrix: right, up, front, and the place in the last column
        if (s.get(at + 60) !== 1) for (const [i, v] of [[1, 0], [4, 0], [5, 1], [6, 0], [9, 0], [12, 0], [13, 0], [14, 0], [15, 1]]) putFloat(ptr, s, at + i * 4, v);
        putFloat(ptr, s, at, c); putFloat(ptr, s, at + 8, n); putFloat(ptr, s, at + 12, x); putFloat(ptr, s, at + 28, y);
        putFloat(ptr, s, at + 32, -n); putFloat(ptr, s, at + 40, c); putFloat(ptr, s, at + 44, z);
        // the box is along the axes of the world, whatever the direction of the body is
        const wide = half === null ? size : Math.abs(c) * half[0] + Math.abs(n) * half[1], long = half === null ? size : Math.abs(n) * half[0] + Math.abs(c) * half[1];
        [x - wide, y, z - long, x + wide, y + height, z + long].forEach((v, i) => putFloat(ptr, s, box + i * 4, v));
        if (F.bsphere3D !== undefined) [x, y + height / 2, z, height / 2].forEach((v, i) => putFloat(ptr, s, F.bsphere3D + i * 4, v));
        put(ptr, s, F.homeWorld, worldPtr);
    }

    // --- the things
    // the animations of a character that stands, with any weapon and way of walking
    const STANDING = /^S_(FIST|1H|2H|BOW|CBOW|MAG)?(RUN|WALK|SNEAK)$/i;
    const TALENT_MAGE = 7, ITM_CAT_MUN = 1 << 3, ITM_CAT_ARMOR = 1 << 4, WEAR_TORSO = 1, ITEM_ACTIVE = 1 << 30, ITEM_BOW = 1 << 19, ITEM_CROSSBOW = 1 << 20;
    const bags = new Map();                                  // "owner instance" -> {ptr, item, owner}
    const items = new Map();                                 // address -> {instance, owner, count}
    const usesMob = c => { const s = c && c.compatibilityState; return s !== undefined && s !== null && typeof s.mob === "string" && s.mob !== ""; };
    function wears(c, instance) {
        if (c === undefined || c === null || typeof instance !== "string") return false;
        const name = instance.toUpperCase();
        return [c.armor, c.weaponItem, c.rangedItem].some(n => typeof n === "string" && n.toUpperCase() === name);
    }

    function itemObject(i, owner, count = i.count, asPlugin = false) {
        const key = `${owner} ${i.instance}`;
        let ptr = bags.get(key);
        if (ptr === undefined) { bags.set(key, ptr = asPlugin && itemBorn() || make("oCItem", I.size + ITEM_MORE)); u32(ptr + I.type, VOB.item); }
        const s = shadowOf(ptr);
        items.set(ptr, { instance: i.instance, owner, count });
        // the number of the instance (oCItem::GetInstance): a hook gives up an item without one. The game tells it; the scripts may
        // not be there yet when the first world is made
        if (s.get("index") === undefined || s.get("index") < 0) {
            const found = typeof i.instanceId === "number" && i.instanceId >= 0 && i.instanceId < 0x7FFFFFFF ? { index: i.instanceId } : symbol(i.instance);
            s.set("index", found === null ? -1 : found.index);
        }
        // the engine has the category among the flags too (oCItem::HasFlag(ITM_CAT_ARMOR)); an armor without a place is worn on the body
        const category = i.category || 0;
        const wear = typeof i.wear === "number" ? i.wear : (category & ITM_CAT_ARMOR ? WEAR_TORSO : 0);
        // written every time: a plugin changes the flags of the item itself (oCItem::SetFlag(ITEM_ACTIVE) in its own EquipItem)
        for (const [at, v] of [[I.instanz, s.get("index")], [I.amount, count], [I.mainflag, category], [I.flags, (i.flags || 0) | category | (i.equipped ? ITEM_ACTIVE : 0)], [I.value, i.value || 0], [I.wear, wear]])
            if (at !== undefined) { s.set(at, v >>> 0); u32(ptr + at, v >>> 0); }
        // the conditions, when the game gives them (places.wrap: oCNpc::CanUse reads them)
        if (Array.isArray(i.condAtr)) for (let k = 0; k < 3; ++k) { put(ptr, s, I.cond_atr + k * 4, i.condAtr[k] | 0); put(ptr, s, I.cond_value + k * 4, (i.condValue || [])[k] | 0); }
        if (typeof i.magCircle === "number") put(ptr, s, I.mag_circle, i.magCircle);
        putText(ptr, s, I.objectName, i.instance);
        putText(ptr, s, I.name, i.name);
        putText(ptr, s, I.description, i.description || i.name);
        if (!asPlugin) fillBag(ptr, s, i.equipped === true, owner);
        return ptr;
    }

    // --- the items that a plugin makes from the number of an instance (lib/itemdata.js)
    const KEPT = 64;                                         // of one instance: a plugin may make them again and again and never let one go
    const madeItems = new Map();                             // index -> {all: [address], next}
    const freeItems = new Set();                             // the ones that the plugins have let go (zCObject::Release): the next ones
    // A window that shows many new items at once must not take the whole time of a frame (its part would be turned off): the items that
    // are too many get their fields in the next frames
    const HAND_SLOTS = new Set(["ZS_RIGHTHAND", "ZS_LEFTHAND"]);
    const ITEM_MS = 150, LATER_MS = 30;
    let itemMs = 0;
    const lateItems = new Map();                             // address -> index
    // The things in the bags: the game gives a mod only what a window shows. The plugins read the rest from the object too: the weight (the
    // stamina), the damage and its type (the bleeding), the protection. What is worn gets it at once, the rest of the bag a little in every frame
    const BAG_MS = 3, FILLED = "filled";
    const bagLater = new Map();                              // address -> index
    function fillBag(ptr, s, worn, owner) {
        const index = s.get("index");
        if (itemData === null || index < 0 || s.get(FILLED) === index) return;
        const known = itemData.has !== undefined && itemData.has(index);
        const data = worn || known ? dataOf(index, ITEM_MS) : undefined;
        if (data === undefined) { if (worn || owner === "hero") bagLater.set(ptr, index); return; }
        fillNow(ptr, index, data);
    }
    /// scripts that do not tell the fields (the hero is not there yet, an instance that cannot be read) are asked a few times, not for ever
    function fillNow(ptr, index, data) {
        const s = shadowOf(ptr), tries = data === null ? (s.get("tries") || 0) + 1 : 0;
        bagLater.delete(ptr);
        s.set("tries", tries);
        if (data !== null || tries >= 3) s.set(FILLED, index);
        fillEmpty(ptr, data);
    }
    /// what is written there already stays: by the game or by the plugin
    function fillEmpty(ptr, data) {
        for (const f of data === null ? [] : data.fields) {
            const at = ptr + I.idx + f.at;
            if (f.text === null) { if (u32(at) === 0) u32(at, f.number); }
            else if (f.text !== "" && (textOf(at) === "" || at === ptr + I.description && textOf(at) === data.instance)) setText(at, f.text);
        }
    }
    function dataOf(index, most) {
        if (itemData === null) return null;
        if (itemData.has && !itemData.has(index) && itemMs >= most) return undefined;
        const t = Date.now();
        try { return itemData.of(index); } finally { itemMs += Date.now() - t; }
    }
    function fillLater() {
        itemMs = 0;
        for (const [ptr, index] of lateItems) {
            const data = dataOf(index, LATER_MS);
            if (data === undefined) return;
            lateItems.delete(ptr);
            fillEmpty(ptr, data);
            u32(ptr + I.flags, u32(ptr + I.flags) | u32(ptr + I.mainflag));
        }
        for (const [ptr, index] of bagLater) {
            const data = dataOf(index, BAG_MS);
            if (data === undefined) break;
            fillNow(ptr, index, data);
        }
        itemMs = 0;
    }
    /// the fields of the scripts go into the object, as oCItem::InitByScript does
    function fillItem(ptr, index, count) {
        const now = dataOf(index, ITEM_MS), data = now === undefined ? null : now;
        if (now === undefined) lateItems.set(ptr, index); else lateItems.delete(ptr);
        const instance = data !== null ? data.instance : nameOf(index).toUpperCase();
        for (const f of data === null ? [] : data.fields) if (f.text === null) u32(ptr + I.idx + f.at, f.number); else setText(ptr + I.idx + f.at, f.text);
        if (data === null) setText(ptr + I.description, instance);
        // the category is among the flags too
        u32(ptr + I.flags, u32(ptr + I.flags) | u32(ptr + I.mainflag));
        u32(ptr + I.instanz, index);
        u32(ptr + I.amount, Math.max(1, count));
        setText(ptr + I.objectName, instance);
        items.set(ptr, { instance, owner: "", count: Math.max(1, count), made: true });
    }
    function newItem(index) {
        if (index < 0 || nameOf(index) === "") return 0;
        let made = madeItems.get(index);
        if (made === undefined) madeItems.set(index, made = { all: [], next: 0 });
        let ptr = made.all.find(p => freeItems.delete(p));
        if (ptr === undefined && made.all.length >= KEPT) ptr = made.all[made.next++ % KEPT];
        if (ptr === undefined) { made.all.push(ptr = make("oCItem", I.size + ITEM_MORE)); u32(ptr + I.type, VOB.item); }
        u32(ptr + 4, 1);
        fillItem(ptr, index, 1);
        return ptr;
    }

    // --- the characters
    // A modification may have a character of its own with more fields: then its factory makes them (oCObjectFactory::CreateNpc)
    let lastMade = 0, factoryAt = 0, factorySlot = -1, factoryOwn = 0;
    const madeBy = () => { const f = factorySlot < 0 ? 0 : u32(factoryAt); return f === 0 ? factoryOwn : u32(u32(f) + factorySlot); };
    function born() {
        const f = madeBy();
        if (f === factoryOwn) return 0;
        try {
            return union.call(f, u32(factoryAt), 0xFFFFFFFF);
        } catch (e) {
            log(`the characters of the plugin are not made: ${e.message}`);
            factorySlot = -1;
            return 0;
        }
    }
    /// the same for the items: a plugin may have a class of its own for them (New Balance), its hook then asks whether the thing is one of them
    let itemSlot = -1, itemOwn = 0;
    const ownFields = new Map();                             // an item -> what its plugin has written behind the fields of the engine at its birth
    function itemBorn() {
        const f = itemSlot < 0 ? 0 : u32(factoryAt), at = f === 0 ? itemOwn : u32(u32(f) + itemSlot);
        if (at === itemOwn) return 0;
        try {
            return union.call(at, f, 0xFFFFFFFF);
        } catch (e) {
            log(`the items of the plugin are not made: ${e.message}`);
            itemSlot = -1;
            return 0;
        }
    }
    const people = new Map();                                // number of the character (another world has others) -> address
    const who = new Map();                                   // address -> the character of the last call
    // The object is the pointer of the character for Ikarus too (npc.pointer, new APK): MEM_InstToPtr gives this address and
    // MEM_PtrToInst of it is the character, one memory as in the process of the game. address -> id of the character it is bound to
    const bound = new Map();
    function bind(c, ptr) {
        if (!("pointer" in c)) return;
        // not where the scripts move the characters through their pointers (LeGo): the game looks for that at its own ones only
        if (settingsOf.apart && settingsOf.apart()) { unbind(ptr, c); return; }
        // asked every time: a new game or another process of the plugins has forgotten it on the side of the engine
        try { if (c.pointer !== ptr) { c.pointer = ptr; bound.set(ptr, c.id); } } catch (e) { bound.delete(ptr); log(`the character is not one object with Ikarus: ${e.message}`); }
    }
    function unbind(ptr, c = who.get(ptr)) {
        if (!bound.delete(ptr)) return;
        try { if (c !== undefined && c.valid !== false && "pointer" in c && c.pointer === ptr) c.pointer = 0; } catch (e) { }
    }
    function npcObject(c) {
        const key = c.serial === undefined ? c.id : c.serial;
        let ptr = people.get(key);
        if (ptr === undefined) {
            people.set(key, ptr = born() || make("oCNpc", engine.npc.size));
            u32(ptr + N.type, VOB.npc);
            u32(ptr + N.inventory2, vtables.oCNpcInventory);
            u32(ptr + N.inventory2 + V.owner, ptr);
            // a plugin reads the list also without oCItemContainer::GetContents (the windows of New Balance that buy weapons of the hero)
            u32(ptr + N.inventory2 + V.contents, ptr + N.inventory2 + V.inventory);
            for (const [at, cls] of [[N.anictrl, "oCAniCtrl_Human"], [N.human_ai, "oCAIHuman"]]) {
                const o = make(cls);
                u32(o + fields[cls].npc, ptr);
                u32(ptr + at, o);
            }
            if (settingsOf.born) settingsOf.born(ptr, c);
        }
        who.set(ptr, c);
        bind(c, ptr);
        return ptr;
    }

    // --- the body of a character (npc.body of the game, a new APK): its model, its size, and the ranges of the fight (oCNpc::fightRange*).
    // They are given to the object with the functions of the engine (oCNpc::SetFightRangeBase...), so a plugin that changes them there
    // (New Balance: more for a bigger model) has its say
    const bodies = new Map();                                // address -> {at, key, visual, half, height, weaponRange}, null: the game does not tell
    const BODY_MS = 1000, HUGE = 1500;
    function bodyOf(ptr, c) {
        const now = Date.now(), before = bodies.get(ptr), hand = `${c.weaponState} ${c.weaponItem}`;
        if (before === null || before !== undefined && now - before.at < BODY_MS && before.hand === hand) return before;
        const b = c.body;
        if (b === undefined || b === null || N.fightRangeBase === undefined) { bodies.set(ptr, null); return null; }
        // The box of the whole model; the arms of a man, the wings of a dragon are not its body: the sides are no more than its length
        const size = v => [Math.max(Math.abs(v[0]), Math.abs(v[3])), Math.max(Math.abs(v[2]), Math.abs(v[5])), v[4] - Math.min(0, v[1])];
        const col = size(b.box), all = size(b.bounds), fits = all.every(v => v > 0 && v < HUGE);
        const [wide, long, height] = fits ? all : col;
        const next = { at: now, hand, key: [b.visual, ...b.scale, ...b.fightRange].join(" "), visual: String(b.visual).toUpperCase().replace(/\.[A-Z]+$/, ""),
            half: [Math.max(col[0], Math.min(wide, long)) * b.scale[0], Math.max(col[1], long) * b.scale[2]], height: Math.max(1, height * b.scale[1]), weaponRange: b.weaponRange };
        bodies.set(ptr, next);
        if (before === undefined || before.key !== next.key) {
            const s = shadowOf(ptr);
            b.scale.forEach((v, i) => putFloat(ptr, s, N.model_scale + i * 4, v));
            putText(ptr, s, N.mds_name, `${next.visual}.MDS`);
            ["oCNpc::SetFightRangeBase", "oCNpc::SetFightRangeFist", "oCNpc::SetFightRangeG"].forEach((name, i) => {
                const at = [N.fightRangeBase, N.fightRangeFist, N.fightRangeG][i], set = engine.npc.fight && engine.npc.fight[i];
                if (at === undefined) return;
                try { if (!set) throw null; union.call(entryOf(union, gothic, name, set), ptr, b.fightRange[i]); }
                catch (e) { if (e !== null) log(`${name} of a plugin has stopped: ${e.message}`); u32(ptr + at, b.fightRange[i]); }
            });
        }
        return next;
    }
    /// the weapon in the hand (oCNpc::GetWeapon) with the data of its instance, 0 without one
    const hands = new Map();
    function weaponOf(ptr) {
        const c = who.get(ptr);
        if (c === undefined || c.valid === false) return 0;
        const name = c.weaponState === 2 || c.weaponState === 3 ? c.weaponItem : c.weaponState === 4 || c.weaponState === 5 ? c.rangedItem : "";
        if (typeof name !== "string" || name === "") return 0;
        const key = `${c.isPlayer === true ? "hero" : "npc"} ${name}`;
        let item = hands.get(key);
        if (item === undefined) {
            const s = symbol(name);
            if (s === null || s === undefined) return 0;
            hands.set(key, item = make("oCItem", I.size + ITEM_MORE));
            u32(item + I.type, VOB.item);
            fillItem(item, s.index, 1);
        }
        items.set(item, { instance: name, owner: c.isPlayer === true ? "hero" : `npc ${c.id}`, count: 1 });
        u32(item + I.flags, u32(item + I.flags) | ITEM_ACTIVE);
        const b = bodyOf(ptr, c);
        if (b !== null && b.weaponRange > 0) u32(item + I.range, b.weaponRange);
        return item;
    }
    /// The arrow or the bolt of a shot (oSDamageDescriptor::pItemWeapon). In the original it carries the damage of the bow that has shot it
    /// (oCItem::CopyDamage), the damage of the hit is counted from there. `damage`: of the bow alone, without the attribute of the shooter
    function munitionOf(name, damage, crossbow, shooter) {
        const s = symbol(name);
        if (s === null || s === undefined) return 0;
        const key = `shot ${name}`;
        let item = hands.get(key);
        if (item === undefined) {
            hands.set(key, item = make("oCItem", I.size + ITEM_MORE));
            u32(item + I.type, VOB.item);
            fillItem(item, s.index, 1);
        }
        // scripts that cannot be read: the kind of the weapon tells what flies
        if (((u32(item + I.flags)) & (ITEM_BOW | ITEM_CROSSBOW)) === 0) u32(item + I.flags, u32(item + I.flags) | (crossbow ? ITEM_CROSSBOW : ITEM_BOW));
        items.set(item, { instance: name, owner: shooter !== undefined && shooter.isPlayer === true ? "hero" : `npc ${shooter ? shooter.id : "-"}`, count: 1 });
        let kinds = 0, total = 0;
        damage.forEach((v, i) => { u32(item + I.damage + i * 4, v); total += v; if (v !== 0) kinds |= 1 << i; });
        u32(item + I.damageTypes, kinds);
        u32(item + I.damageTotal, total);
        return item;
    }
    /// how far the box of a character goes from its middle on the way to the place x, z (oCNpc::IsInFightRange: the way ends at the box)
    function depthOf(ptr, x, z) {
        const m = N.trafoObjToWorld, cx = f32(ptr + m + 0xC), cz = f32(ptr + m + 0x2C), dx = x - cx, dz = z - cz, far = Math.hypot(dx, dz);
        if (far < 1) return 0;
        const side = (d, min, max, c) => Math.abs(d) < 1e-3 ? Infinity : ((d > 0 ? f32(max) : f32(min)) - c) / d;
        const t = Math.min(side(dx, ptr + N.bbox3D, ptr + N.bbox3D + 0xC, cx), side(dz, ptr + N.bbox3D + 8, ptr + N.bbox3D + 0x14, cz));
        return Math.min(far, Math.max(0, t) * far);
    }
    /// The reach of a blow of `a` at `b` between the middles of both, undefined: not known. In the original engine it ends at the box of the
    /// target: FIGHT_RANGE_BASE and the range of the weapon (or of the fists) of the one who strikes, nothing of the other one
    function reachOf(a, b, walking) {
        if (!engine.npc.fight) return undefined;
        const ptr = paint(a, a.isPlayer === true), target = paint(b, b.isPlayer === true);
        const own = bodyOf(ptr, a);
        if (own === null || bodyOf(target, b) === null) return undefined;
        const range = union.call(engine.npc.fight[3], ptr) | 0;       // oCNpc::GetFightRange
        if (range <= 0 || union.i32(ptr + N.fightRangeBase) <= 0) return undefined;
        const reach = range + (walking ? union.i32(ptr + N.fightRangeG) : 0) + depthOf(target, a.x || 0, a.z || 0);
        return Math.round(union.call(engine.npc.fight[4], ptr, target) !== 0 ? Math.hypot(reach, middleOf(a, own) - middleOf(b, bodyOf(target, b))) : reach);
    }
    /// The original measures the way of a blow on the ground, and asks for the height apart (oCNpc::IsSameHeight). The game measures it from
    /// the middle of one body to the middle of the other one, with the height: a man and a goblin on a slope pushed each other, and neither
    /// of them was near enough to strike. While the original calls it the same height, this height is added to the reach
    const middleOf = (c, body) => (c.y || 0) + body.height / 2;

    let gameMan = 0, docs = 0, spawns = 0;
    const spawnManager = () => { if (spawns === 0) spawns = union.alloc(0x40); return spawns; };
    const settingsOf = { find: () => undefined };             // options.js
    const attributesOf = c => [c.health, c.maxHealth, c.mana, c.maxMana, c.strength, c.dexterity];
    const FOLLOWED = "followed";                             // the app knows which AIVAR are in the memory (union.follow)
    const paintedAt = new Map(), vars = new Map();           // address -> the frame; the AIVAR that are in the memory
    let frameNo = 0;
    const varsOf = c => c.aiVars ? c.aiVars().slice(0, engine.npc.aiVarCount) : Array.from({ length: engine.npc.aiVarCount }, (_, i) => c.aiVar(i) || 0);
    // the app does it itself (union.version 8): in a town the scripts ask the plugins 300 times in a frame, with a hundred numbers there and back
    const follows = union.version >= 8 && typeof union.follow === "function";
    const unfollow = ptr => { vars.delete(ptr); if (follows) union.follow(ptr + N.aiscriptvars); };
    function paintVars(ptr, c) {
        if (!c.aiVar) return;
        if (follows && union.follow(ptr + N.aiscriptvars, c, engine.npc.aiVarCount) !== null) { vars.set(ptr, FOLLOWED); return; }
        const now = varsOf(c), old = vars.get(ptr);
        for (let i = 0; i < now.length; ++i) if (old === undefined || old[i] !== now[i]) u32(ptr + N.aiscriptvars + i * 4, now[i]);
        vars.set(ptr, now);
    }
    // --- the chance to hit with the talents and the true guild (oCNpc::hitChance, guildTrue): a plugin that counts the damage itself reads
    // them in the memory. With zeros every blow was a weak one, a tenth of the strength (New Balance), and a monster hit as a man
    const fights = new Map(), chances = new Map(), FIGHT_MS = 1000;      // address -> when they were read, the chances to hit
    function fightOf(ptr, c, age = FIGHT_MS) {
        const now = Date.now(), at = fights.get(ptr);
        if (N.hitChance === undefined || at !== undefined && now - at < age) return;
        fights.set(ptr, now);
        takeChances(ptr, c);
        const line = script("UNION_FIGHT", c), v = typeof line === "string" ? line.split(" ").map(n => parseInt(n, 10)) : [];
        if (v.length !== 6 || v.some(Number.isNaN)) return;
        chances.set(ptr, v.slice(1));
        const s = shadowOf(ptr);
        if (s.get(N.guildTrue) !== v[0]) { s.set(N.guildTrue, v[0]); union.u8(ptr + N.guildTrue, v[0] & 0xFF); }
        for (let i = 0; i < 5; ++i) put(ptr, s, N.hitChance + i * 4, v[1 + i]);
    }
    /// a plugin raises a skill with a weapon in the memory itself (New Balance: the hero learns by his blows), the game has to know it
    function takeChances(ptr, c) {
        const known = chances.get(ptr);
        if (known === undefined || c.valid === false) return;
        const s = shadowOf(ptr);
        union.ints(ptr + N.hitChance, known.length).forEach((v, i) => {
            const at = N.hitChance + i * 4;
            if (s.get(at) === v >>> 0) return;
            s.set(at, v >>> 0);
            known[i] = v;
            ++acts;
            script("UNION_HIT_CHANCE", c, i, v);
        });
    }
    // oCNpc::OnDamage_Sound: the cry of one who is hurt and lives. One at a time: CRY_MS, the game itself lets every second hit be silent
    const CRY_MS = 700, criedAt = new Map();
    function cry(ptr) {
        const c = character(ptr), now = Date.now();
        if (typeof settingsOf.sound !== "function" || c === undefined || c === null || now - (criedAt.get(ptr) || -CRY_MS) < CRY_MS) return 0;
        if (criedAt.size > 200) criedAt.clear();
        criedAt.set(ptr, now);
        const voice = script("UNION_VOICE", c);
        if (typeof voice === "number" && voice > 0) settingsOf.sound(`SVM_${voice}_AARGH`, c.x, c.y + 100, c.z);
        return 0;
    }
    // oCNpc_States::curState (TNpcAIState, the same places in both games): "is he in ZS_ATTACK" compares the index of the function there
    const STATE = { npc: 0x18, index: 0x1C, valid: 0x34, name: 0x38, program: 0x50 }, stateIndex = new Map();
    function paintState(ptr, s, state) {
        if (N.state === undefined || typeof state !== "string") return;
        if (state !== "" && !stateIndex.has(state)) { const f = symbol(state); stateIndex.set(state, f === null || f === undefined ? -1 : f.index); }
        const index = state === "" ? -1 : stateIndex.get(state), at = N.state;
        put(ptr, s, at + STATE.npc, ptr);
        put(ptr, s, at + STATE.index, index);
        put(ptr, s, at + STATE.program, -1);
        put(ptr, s, at + STATE.valid, index >= 0 ? 1 : 0);
        putText(ptr, s, at + STATE.name, state);
    }
    const SLEEPS = gothic === "G1" ? 0xEC : 0x10C, AWAKE = 1; // the bits after the flags of a zCVob
    const written = new Map();                               // address -> the attributes that were painted
    /// everything of a character that a plugin may read
    function paint(c, deep) {
        const ptr = npcObject(c), s = shadowOf(ptr);
        // the scripts may ask for the same character many times in a frame: then only the numbers that they change
        if (paintedAt.get(ptr) === frameNo && (!deep || vars.has(ptr))) {
            const now = attributesOf(c), old = written.get(ptr);
            now.forEach((v, i) => { if (v !== old[i]) { old[i] = v; u32(ptr + N.attribute + i * 4, v); } });
            if (deep) paintVars(ptr, c);
            return ptr;
        }
        paintedAt.set(ptr, frameNo);
        // the game counts the direction from the axis X to Z, the matrix of the original from Z to X
        const b = bodies.has(ptr) ? bodies.get(ptr) : bodyOf(ptr, c);
        place(ptr, s, N, c.x || 0, c.y || 0, c.z || 0, 90 - (c.rotation || 0), 40, b === null ? 180 : b.height, b === null ? null : b.half);
        // zCVob::sleepingMode, awake: a plugin passes over the characters that sleep
        if ((u32(ptr + SLEEPS) & 3) === 0) u32(ptr + SLEEPS, u32(ptr + SLEEPS) | AWAKE);
        const attributes = attributesOf(c);
        const there = union.ints(ptr + N.attribute, 6);      // a plugin may have changed them
        for (let i = 0; i < 6; ++i) if (there[i] !== attributes[i]) u32(ptr + N.attribute + i * 4, attributes[i]);
        written.set(ptr, attributes);
        const target = c.target;
        for (const [at, v] of [[N.instanz, c.instanceId], [N.guild, c.guild || 0], [N.level, c.level || 0], [N.fmode, weaponMode(c)], [N.npcType, c.npcType || 0], [N.enemy, target ? npcObject(target) : 0],
                               [N.experience_points, c.experience || 0], [N.experience_points_next_level, c.experienceNext || 0], [N.learn_points, c.learningPoints || 0]]) if (at !== undefined) put(ptr, s, at, v);
        if (c.flags) put(ptr, s, N.variousFlags, c.flags());
        if (N.damagetype !== undefined && c.damageType) put(ptr, s, N.damagetype, c.damageType);
        if (deep) fightOf(ptr, c);
        paintState(ptr, s, c.state);
        (c.protection || []).forEach((v, i) => put(ptr, s, N.protection + i * 4, v));
        putText(ptr, s, N.objectName, c.instance);
        putText(ptr, s, N.name, c.name);
        if (deep) paintVars(ptr, c);
        return ptr;
    }

    // --- a character that a plugin knocks out or kills with its own functions (its hook of oCNpc::OnDamage takes the health, then it calls
    // oCNpc::DropUnconscious or DoDie). The health alone is not enough: a hero of New Balance (10 health at the start) stood on with 1
    // The game does it when the function of the plugin is over, and its own places (DropUnconscious, DoDie) do not ask the hooks again
    const falls = new Map(), low = new Set();                // address -> {dies, by}; the ones with no health left, for the end of the function
    let blow = null;                                         // {victim, by, spares}: the hit that a hook of oCNpc::OnDamage_Hit has now
    let falling = null;                                      // the character that the game knocks out now
    const sameOne = (a, b) => a === b || (a && b && a.id === b.id && a.serial === b.serial);
    function fall(ptr, dies, by) {
        const c = who.get(ptr);
        if (c === undefined || c.valid === false || c.dead === true || (falling !== null && sameOne(falling, c))) return 0;
        const before = falls.get(ptr);
        falls.set(ptr, { dies: dies || (before !== undefined && before.dies), by: by || (before === undefined ? 0 : before.by) });
        return 0;
    }
    // the border of the human guilds is the one of the scripts, when they have more of them than the engine (lib/humans.js): the guardian of
    // New Balance has the guild 19, and everybody who beat him, or whom he beat, was dead at once and not knocked out
    const lastHuman = () => { const s = symbol("GIL_SEPERATOR_HUM"); return s !== null && s !== undefined && s.value > 16 ? s.value : 16; };
    const isHumanGuild = g => g <= 16 || g < lastHuman();
    function settle(ptr) {
        low.delete(ptr);
        const c = who.get(ptr);
        // the game is doing it now: its scripts ask the plugins in the middle of the death (the hero was killed 40 times by one bite)
        if (falling !== null && sameOne(falling, c)) return;
        // oCNpc::OnDamage_Condition of the original comes after the hit: no health is a death, or a knock-out when a man beats a man who is
        // not his enemy
        if (blow !== null && !falls.has(ptr) && sameOne(blow.victim, c) && written.has(ptr)) {
            const left = union.i32(ptr + N.attribute), human = v => v && isHumanGuild(v.guild || 0);
            const spares = blow.spares && human(c) && human(blow.by) && c.attitude && c.attitude(blow.by) !== 0;
            if (left <= (spares ? 1 : 0)) fall(ptr, !spares, npcObject(blow.by));
        }
        const f = falls.get(ptr);
        if (f === undefined) return;
        falls.delete(ptr);
        const by = who.get(f.by), other = by !== undefined && by.valid !== false && !sameOne(by, c) ? by : undefined;
        if (c === undefined || c.valid === false || c.dead === true || (!f.dies && c.unconscious === true)) return;
        const outer = falling;
        falling = c;
        ++acts;
        try {
            if (f.dies) {
                if (c.unconscious === true && c.isPlayer !== true && c.finish) c.finish(); else if (other) c.kill(other); else c.kill();
            } else faint(c);
        } finally { falling = outer; }
        // the health that the game has left it (1 after a knock-out) is the right one for the plugin too
        const known = written.get(ptr);
        if ((c.dead === true || c.unconscious === true) && known !== undefined) { known[0] = c.health; u32(ptr + N.attribute, c.health); }
        // each line once: a hero who cannot die is killed again and again
        if (falls.told === undefined) falls.told = new Set();
        const fallen = `${c.isPlayer === true ? "the hero" : c.name || c.instance} ${f.dies ? "is killed" : "is knocked out"} by a plugin${other ? ` (${other.isPlayer === true ? "the hero" : other.name || other.instance})` : ""}: ${c.dead === true ? "dead" : c.unconscious === true ? "unconscious" : "the game did not do it"}, health ${c.health}`;
        if (falls.told.size < 200 && !falls.told.has(fallen)) { falls.told.add(fallen); log(fallen); }
        // the witnesses are told by the plugin itself (oCNpc::AssessDefeat_S)
        if (f.tell && c.unconscious === true && other) script("UNION_SEND_PERC", c, PERC_DEFEAT, other, c);
    }
    const PERC_DEFEAT = 7;                                   // NPC_PERC_ASSESSDEFEAT
    /// what is left of the falls: a plugin has done it outside of a place of the game
    function settleAll() { for (const ptr of [...falls.keys(), ...low]) { settle(ptr); collect(ptr); } }

    /// what a plugin has changed in a character goes to the game
    function collect(ptr) {
        const c = who.get(ptr), before = written.get(ptr);
        if (c === undefined || before === undefined || c.valid === false) return;
        // one question for all of them: every one goes out of the script
        const values = union.ints(ptr + N.attribute, 6);
        // the maximum first: a hook that gives more health with more of its maximum (an amulet)
        if (c.setAttribute) for (const i of [1, 3, 4, 5]) {
            const v = values[i];
            if (v !== before[i]) { before[i] = v; ++acts; c.setAttribute(i, v); }
        }
        const health = values[0], mana = values[2];
        if (health !== before[0]) { before[0] = health; ++acts; c.setHealth(health); }
        if (mana !== before[2]) { before[2] = mana; ++acts; c.setMana(mana); }
        // the protection that a hook has changed (the effects of an item)
        const s = shadows.get(ptr);
        if (c.setProtection && s !== undefined && N.protection !== undefined && s.has(N.protection)) for (let i = 0, all = union.ints(ptr + N.protection, 8); i < 8; ++i) {
            const at = N.protection + i * 4, v = all[i] >>> 0;
            if (s.has(at) && s.get(at) !== v) { s.set(at, v); ++acts; c.setProtection(i, v | 0); }
        }
        takeChances(ptr, c);
        // only for the ones that are painted whole
        const old = vars.get(ptr);
        if (old === FOLLOWED) acts += union.follow(ptr + N.aiscriptvars, c, engine.npc.aiVarCount, true) || 0;
        else if (old !== undefined && c.setAiVar) {
            const now = union.ints(ptr + N.aiscriptvars, old.length);
            for (let i = 0; i < now.length; ++i) if (now[i] !== old[i]) { old[i] = now[i]; ++acts; c.setAiVar(i, now[i]); }
        }
    }

    // --- what the hero looks at
    const mobs = new Map();                                  // kind and name -> address
    function mobObject(m) {
        const cls = MOB_CLASS(m), key = `${cls} ${m.name}`;
        let ptr = mobs.get(key);
        if (ptr === undefined) { mobs.set(key, ptr = make(cls, fields.oCMobContainer.size)); u32(ptr + M.type, VOB[m.container ? "container" : m.door ? "door" : "inter"]); }
        const s = shadowOf(ptr), hero = game.player;
        place(ptr, s, { trafoObjToWorld: M.trafoObjToWorld, bbox3D: M.bbox3D, homeWorld: M.homeWorld }, hero.x || 0, hero.y || 0, hero.z || 0, 0, 50, 100);
        putText(ptr, s, M.name, m.name);
        putText(ptr, s, M.sceme, m.scheme || "");
        if (m.container || m.door) {
            const L = fields.oCMobLockable;
            putText(ptr, s, L.keyInstance, m.key || "");
            // the code itself is not known to the scripts, only how long it is
            putText(ptr, s, L.pickLockStr, "L".repeat(m.lock || 0));
            put(ptr, s, L.keyInstance - 4, m.locked ? 1 : 0);           // locked, the first bit before the key
        }
        return ptr;
    }

    let focused = 0, focusedNpc = 0, opened = null;
    function look() {
        const f = game.focus ? game.focus.get() : null;
        focused = focusedNpc = 0;
        if (f === null) return;
        if (f.kind === "npc" && f.npc) { focused = focusedNpc = paint(f.npc, true); collectLater.add(focused); }
        else if (f.kind === "item") focused = itemObject({ ...f, category: f.category || 0 }, "ground");
        else if (f.kind === "mob") {
            focused = mobObject(f);
            if (f.container && !f.locked && game.focus.items) fillList(focused + fields.oCMobContainer.containList, game.focus.items(false).map(i => itemObject(i, "chest")));
        }
        opened = f;
    }

    // --- the bag of the hero, it is asked for only when a plugin wants it
    // A bag with hundreds of things took 4.5 ms of a frame, and again after each function of the scripts that a plugin calls. While nothing in it
    // has changed (focus.stamp of the app) only the flags are written again (a plugin changes them) and what is worn. All of it
    // once in BAG_WHOLE ms, and when a plugin has taken or given something
    const BAG_WHOLE = 1000;
    let bagAt = -1, bagItems = [], bagStamp, bagWhole = 0;
    function heroBag() {
        if (bagAt === frameNo || !game.focus || !game.focus.items) return bagItems;
        bagAt = frameNo;
        const stamp = typeof game.focus.stamp === "function" ? game.focus.stamp() : undefined, now = Date.now();
        if (stamp !== undefined && stamp === bagStamp && now - bagWhole < BAG_WHOLE && bagItems.length > 0) {
            for (const i of bagItems) if (i.equipped) itemObject(i, "hero"); else u32(i.ptr + I.flags, i.bits);
            return bagItems;
        }
        bagStamp = stamp; bagWhole = now;
        bagItems = game.focus.items(true).map(i => { const ptr = itemObject(i, "hero"); return { ...i, ptr, bits: shadowOf(ptr).get(I.flags) }; });
        if (heroPtr !== 0) fillList(heroPtr + N.inventory2 + V.inventory, bagItems.map(i => i.ptr));
        return bagItems;
    }
    const isHero = ptr => ptr !== 0 && ptr === heroPtr;
    /// the hero has this character in his focus while `fn` runs (the dead body that he searches)
    function inFocus(c, fn) {
        const before = [focused, focusedNpc];
        focused = focusedNpc = paint(c, true);
        try { return fn(); } finally { [focused, focusedNpc] = before; }
    }
    const bagOf = ptr => isHero(ptr) ? heroBag() : ptr === focusedNpc && ptr !== 0 && game.focus && game.focus.items ? game.focus.items(false).map(i => ({ ...i, ptr: itemObject(i, `npc ${who.get(ptr).id}`) })) : [];
    const sameName = (i, name) => i.instance.toUpperCase() === name.toUpperCase();
    const byIndex = index => i => { const s = symbol(i.instance); return s !== null && s.index === (index | 0); };

    // --- a frame
    function changeLevel(level, place) {
        if (level === "" || !game.world || typeof game.world.changeLevel !== "function") { log(`the hero does not go to another world: ${level === "" ? "it has no name" : "the game cannot"}`); return false; }
        ++acts;
        log(`the hero goes to another world: ${level}, ${place || "its start"}`);
        return game.world.changeLevel(level, place);
    }
    let heroPtr = 0, around = [], fighters = [], next = 0, since = EVERY;
    const attacks = c => { const t = c.weaponState > 0 ? c.target : null; return t !== null && t !== undefined && t.isPlayer === true; };
    const collectLater = new Set();
    function refresh(dt, world) {
        ++frameNo;
        collectLater.clear();
        clock();
        tickTimer(dt);
        const hero = game.player;
        if (!hero || hero.valid === false) { heroPtr = 0; u32(engine.npc.player, 0); return; }
        heroPtr = paint(hero, true);
        collectLater.add(heroPtr);
        u32(engine.npc.player, heroPtr);
        look();
        put(heroPtr, shadowOf(heroPtr), N.focus_vob, focused);
        since += dt;
        // one of them is gone (a companion that was sent away): the plugins must not find it in the list of the world
        if (around.some(c => c.valid === false)) since = EVERY;
        if (since >= EVERY && game.npcs) {
            since = 0;
            next = 0;
            around = game.npcs.nearby(NEAR);
            fillList(worldLists.npcs, [heroPtr, ...around.map(npcObject)]);
            fighters = around.filter(attacks).slice(0, FIGHTERS);
        }
        // the ones that attack the hero first: what a plugin does to a boss follows its animation
        for (const c of fighters) if (c.valid !== false) collectLater.add(paint(c, true));
        // the others in turns
        for (let i = 0; i < SOME && next < around.length; ++i, ++next) if (around[next].valid !== false && !fighters.includes(around[next])) { const p = paint(around[next], true); collectLater.add(p); }
    }

    // --- the answers
    const names = new Set();
    const inUse = new Set();                                 // the messages of the AI that are at work (oCNpcMessage::IsInUse)
    /// `fn(self, ...args)`, for a function without an object `fn(...args)`; `part` is a part of the arguments when there are more of the name
    function answer(name, part, fn, isFloat = false) {
        for (const [address, args, sig] of functions[name] || []) {
            if (!sig.includes(part)) continue;
            names.add(address);
            union.define(address, args < 0 ? { args: -args - 1, cdecl: true, float: isFloat } : { args, float: isFloat }, fn);
        }
        return (functions[name] || []).map(([address]) => address);
    }
    const character = ptr => who.get(ptr);
    const bool = v => v ? 1 : 0;
    /// a text that is given back: the plugin has made a place for it
    /// a plugin may ask an object whose creature is gone (a companion that stayed in the other world): the game has no text for it any more
    const give = (at, text) => { makeText(at, typeof text === "string" ? text : ""); return at; };
    /// ...then it is the name that the object has kept
    const instanceOf = self => { const c = character(self), t = c ? c.instance : ""; return typeof t === "string" ? t : textOf(self + N.objectName); };

    /// ztimer: how long the last frame has taken. Everything that a plugin lets go on or fade away counts with it
    let ticks = 0, total = 0, frameTime = 16.7;
    /// every frame of the game, also the ones that the plugins do not see
    function countFrame(dt) {
        if (dt > 0) frameTime += (Math.min(dt, 1000) - frameTime) * 0.05;
        fillLater();
    }
    function tickTimer(dt) {
        const T = fields.zCTimer;
        total += dt; lastDt = dt;
        ticks = Math.round(total);
        f32(ticker + T.factorMotion, 1);
        f32(ticker + T.frameTimeFloat, dt);
        f32(ticker + T.totalTimeFloat, total);
        if (T.frameTimeFloatSecs !== undefined) { f32(ticker + T.frameTimeFloatSecs, dt / 1000); f32(ticker + T.totalTimeFloatSecs, total / 1000); }
        u32(ticker + T.frameTime, Math.round(dt));
        u32(ticker + T.totalTime, ticks);
    }

    /// ztimer says `ms` for the last frame while `fn` runs: a hook that the game asks less often than in every frame
    function frameOf(ms, fn) {
        const T = fields.zCTimer, places = [T.frameTimeFloat, T.frameTime, T.frameTimeFloatSecs].filter(at => at !== undefined).map(at => ticker + at), before = places.map(at => u32(at));
        f32(places[0], ms); u32(places[1], Math.round(ms));
        if (places.length > 2) f32(places[2], ms / 1000);
        try { return fn(); } finally { places.forEach((at, i) => u32(at, before[i])); }
    }

    const HOUR = 250000;                                     // of the clock of the engine
    const time = () => (game.world && game.world.time ? game.world.time() : null) || { day: 0, hour: 12, minute: 0 }; // null: there is no world, in the menu
    function clock() {
        const t = time(), s = shadowOf(timerPtr);
        putFloat(timerPtr, s, 0, (t.hour + t.minute / 60) * HOUR);
        put(timerPtr, s, 4, t.day);
    }

    function define() {
        for (const address of own) union.allow(address);
        // the classes know their base classes, the constructors of the program would have told them
        for (const [, [at, base]] of Object.entries(classes)) u32(at + fields.zCClassDef.baseClassDef, base);

        worldPtr = newWorld();
        worldLists.npcs = u32(worldPtr + W.voblist_npcs);
        worldLists.items = u32(worldPtr + W.voblist_items);
        gamePtr = union.alloc(G.size + 0x40);
        u32(gamePtr, vtables.oCGame);
        u32(gamePtr + G.world, worldPtr);
        timerPtr = union.alloc(16);                            // oCWorldTimer {the time of the day as a float, the day}
        u32(gamePtr + G.wldTimer, timerPtr);
        clock();
        infoPtr = union.alloc(fields.oCInformationManager.size + 0x40);
        u32(infoPtr + fields.oCInformationManager.IsDone, 1);
        // the windows of a dialog, which OpenGothic draws itself: a plugin changes only the colors in them
        for (const w of ["DlgStatus", "DlgTrade", "DlgChoice"]) u32(infoPtr + fields.oCInformationManager[w], union.alloc(0x200));
        u32(gamePtr + G.infoman, union.alloc(0x100));          // the infos of the characters: none

        // the plugins may call many functions of the engine. The ones that are not done here are left out, the log
        // tells about each of them once. What should give something back gives 0 or nothing
        // the ones of `functions` first: what has an answer gets it below, what runs as it is in the program goes on to do so
        const asItIs = new Set(own);
        const later = Object.entries(functions).flatMap(([name, all]) => all.map(([address, args]) => [address, args, name, new RegExp("^(\\w+)::\\1$").test(name) ? 4 : 0])).filter(f => !asItIs.has(f[0]));
        for (const [address, args, name, kind = 0] of [...later, ...empty]) {
            let told = false;
            const skip = (...a) => {
                const self = a[0], at = args < 0 ? a[0] : a[1];                 // the first place on the stack
                if (!told) { told = true; log(`${name} of the engine is not done here`); }
                if (kind === 1) { u32(at, 0); u32(at + 4, 0); u32(at + 8, 0); return at; }
                if (kind === 2) return give(at, "");
                return kind === 4 ? self : 0;
            };
            union.define(address, args < 0 ? { args: -args - 1, cdecl: true, float: kind === 3 } : { args, float: kind === 3 }, skip);
        }
        // the renderer, the sound, the archives: they are there, and what a plugin asks of them does nothing
        for (const [address, args, isFloat] of silent) union.define(address, { args, float: isFloat === 1 }, () => 0);
        // oCWorld::SearchVobByName: the free points and the way points of the world (lib/worldsearch.js, the plugin of New Balance)
        defineVobSearch({
            union, gothic, vtable: vtables.oCWorld, world: () => game.world || null, textOf, log,
            newVob: (name, p) => {
                const v = make("zCVob", I.size);
                const s = shadowOf(v);
                putText(v, s, I.objectName, name);
                place(v, s, I, p.x, p.y, p.z, 0, 50, 100);
                return v;
            }
        });
        const globals = {};
        for (const [name, [address, isPointer, vtable, size]] of Object.entries(variables)) {
            const ptr = isPointer ? union.alloc(size + 0x100) : address;
            if (vtable !== 0) u32(ptr, vtable);
            if (isPointer) u32(address, ptr);
            globals[name] = ptr;
        }
        ticker = globals.ztimer;
        tickTimer(0);
        gameMan = globals.gameMan;
        u32(gameMan + fields.CGameManager.savegameManager, union.alloc(0x100));
        u32(gameMan + fields.CGameManager.gameSession, gamePtr);         // CGameManager::HandleEvent does nothing without a game
        answer("oCObjectFactory::CreateItem", "", (self, index) => newItem(index | 0));
        answer("oCItem::InitByScript", "", (self, index, count) => { fillItem(self, index | 0, count | 0); return 0; });
        // the kind of the thing and its instance, by the number or by the name: a plugin makes an item to read what it is
        // (what a recipe gives, what a mob wants)
        answer("oCWorld::CreateVob", "(zTVobType,int)", (self, kind, index) => kind === VOB.item ? newItem(index | 0) : 0);
        answer("oCWorld::CreateVob", "zSTRING", (self, kind, name) => { const s = kind === VOB.item ? symbol(textOf(name)) : null; return s === null ? 0 : newItem(s.index); });
        answer("oCObjectFactory::CreateNpc", "", () => make("oCNpc", engine.npc.size));
        const asNpc = self => { u32(self, vtables.oCNpc); u32(self + 4, 1); u32(self + N.type, VOB.npc); return self; };
        answer("oCNpc::oCNpc", "", asNpc);
        factoryOwn = functions["oCObjectFactory::CreateNpc"][0][0];
        lastMade = factoryOwn;
        factoryAt = variables.zfactory[0];
        for (let i = 0; i < 64 && factorySlot < 0; ++i) if (u32(vtables.oCObjectFactory + i * 4) === factoryOwn) factorySlot = i * 4;
        itemOwn = functions["oCObjectFactory::CreateItem"][0][0];
        for (let i = 0; i < 64 && itemSlot < 0; ++i) if (u32(vtables.oCObjectFactory + i * 4) === itemOwn) itemSlot = i * 4;
        answer("oCObjectFactory::CreateWorld", "", newWorld);
        // a picture of the background by its texture: views.js knows it by the name
        answer("zCView::InsertBack", "zCTexture *", (self, texture) => texture === 0 ? 0 : union.call(engine.view.functions.insertBack, self, texture + N.objectName));
        answer("zCView::DefPrintwin", "", () => 0);
        answer("zSCtrlValue::~zSCtrlValue", "", () => 0);
        // oCNpcMessage::SetInUse/IsInUse (the hooks of the attacks of New Balance): hooks.js tells for each call whether the message
        // has been at work in the frames before
        answer("oCNpcMessage::SetInUse", "", (self, on) => { if (on) inUse.add(self); else inUse.delete(self); return 0; });
        // a character feels a damage that a plugin has done with its own code (a spell, a poison): its scripts get PERC_ASSESSDAMAGE
        answer("oCNpc::AssessDamage_S", "", (self, attacker) => { if (settingsOf.felt) settingsOf.felt(character(attacker), character(self)); return 0; });
        // a damage that is sent to a character (a fall, a damage in every frame)
        answer("oCMsgDamage::oCMsgDamage", "", (self, sub, damage) => {
            const D = LAYOUTS[gothic].oCMsgDamage, size = LAYOUTS[gothic].oSDamageDescriptor.size;
            for (let i = 0; i < D.descDamage; i += 4) u32(self + i, 0);
            u32(self, D.vtable); u32(self + 4, 1);
            u32(self + LAYOUTS[gothic].zCEventMessage.subType, sub & 0xFFFF);
            for (let i = 0; i < size; i += 4) u32(self + D.descDamage + i, damage === 0 ? 0 : u32(damage + i));
            // the name of its effect has its own memory
            const fx = LAYOUTS[gothic].oSDamageDescriptor.strVisualFX;
            makeText(self + D.descDamage + fx, damage === 0 || u32(damage + fx) === 0 ? "" : textOf(damage + fx));
            return self;
        });
        answer("oCNpcMessage::IsInUse", "", self => bool(inUse.has(self)));
        // a hook of oCNpc::CreateFallDamage (New Balance) makes an oSDamageDescriptor on its stack and ends it: nothing of the engine to free
        answer("oCNpc::oSDamageDescriptor::~oSDamageDescriptor", "", () => 0);

        // objects of the plugins themselves
        answer("zCClassDef::zCClassDef", "", (self, name, base, create, size, flags) => {
            const F = fields.zCClassDef, parent = Object.entries(classes).find(([c]) => c === textOf(base));
            makeText(self + F.className, textOf(name));
            makeText(self + F.baseClassName, textOf(base));
            u32(self + F.baseClassDef, parent ? parent[1][0] : 0);
            u32(self + F.classFlags, flags);
            u32(self + F.classSize, size);
            return self;
        });
        answer("zCClassDef::~zCClassDef", "", () => 0);
        answer("zCClassDef::ObjectCreated", "", () => 0);
        answer("zCClassDef::ObjectDeleted", "", () => 0);
        // the pictures of the game are never taken away
        answer("zCObject::Release", "", self => {
            const own = items.get(self);
            if (own !== undefined && own.made === true && u32(self + 4) <= 1) { freeItems.add(self); return 0; }
            const n = u32(self + 4); if (n > 1) u32(self + 4, n - 1); return Math.max(1, n - 1);
        });
        answer("zCObject::SetObjectName", "", (self, name) => { makeText(self + N.objectName, textOf(name)); return 1; });

        // --- a character
        answer("oCNpc::GetFocusNpc", "", self => isHero(self) ? focusedNpc : character(self) && character(self).target ? npcObject(character(self).target) : 0);
        // a plugin opens the lock that the hero looks at (Mob_SetBrakeChest, Mob_SetUnLocked of New Balance)
        answer("oCMobLockable::SetLocked", "", (self, on) => {
            const at = self + fields.oCMobLockable.keyInstance - 4;
            u32(at, (u32(at) & ~1 | (on !== 0 ? 1 : 0)) >>> 0);
            if (on === 0 && self === focused && opened !== null && opened.locked && game.focus.unlock) { const done = game.focus.unlock(); log(`a plugin opens the lock "${opened.name}": ${done ? "done" : "the game did not do it"}`); }
            return 0;
        });
        answer("oCNpc::GetFocusVob", "", self => isHero(self) ? focused : 0);
        answer("oCNpc::GetNextEnemy", "", self => character(self) && character(self).target ? npcObject(character(self).target) : 0);
        answer("oCNpc::GetInteractMob", "", () => 0);
        const models = new Map(), managers = new Map();      // of a character -> address
        const hosts = new Map();                             // the manager of the messages -> its character
        const owners = new Map(), aniNames = new Map();      // a model -> its character, an animation -> its name
        const modelOf = self => {
            withNumbers(self);
            if (!models.has(self)) { const m = make("zCModel", 0x400); if (modelSpeed !== 0) f32(m + modelSpeed, 1); models.set(self, m); owners.set(m, self); }
            return models.get(self);
        };
        // A plugin asks for the model to look at the animation that runs now: the name of it decides about the style of a fighter, the
        // stamina of a blow, whether a weapon may be drawn (New Balance asks at 190 places). They are read once in a frame
        const layered = new Map();                           // address of a character -> the frame its layers were read in
        answer("oCNpc::GetModel", "", self => {
            if (who.has(self) && layered.get(self) !== frameNo) { layered.set(self, frameNo); paintLayers(self); }
            return modelOf(self);
        });
        // How fast the animations of a character go (zCModel::timeScale): what the hooks of oCNpc::ProcessNpc have written there goes to the
        // game (npc.setModelSpeed, a new APK). In steps of 2 %, the game keeps every change for its clock of the animations
        // A model that stands still for ever is no speed of a plugin: the number is not made yet (New Balance while a world loads)
        const SLOWEST = 0.05;
        modelAt = modelOf;
        speedOf = self => {
            const c = character(self);
            if (modelSpeed === 0 || c === undefined || typeof c.setModelSpeed !== "function" || !models.has(self)) return;
            const now = f32(models.get(self) + modelSpeed), speed = now >= SLOWEST && now < 100 ? Math.round(now * 50) / 50 : 1;
            const last = speeds.get(self);
            if (last === speed) return;
            speeds.set(self, speed);
            c.setModelSpeed(speed);
            if (toldSpeeds < 30 && (last !== undefined || speed !== 1)) { ++toldSpeeds; log(`[ani] the animations of ${c.isPlayer === true ? "the hero" : c.name || c.instance} go at ${Math.round(speed * 100)} %`); }
        };
        // the numbers of the animations are the same for all characters: the place in the list below
        const names = [], anis = new Map(), named = new Set();
        // one number for a name, also when it is at two places (a dagger has the animations of a sword)
        const numberOf = name => { const i = names.indexOf(name); return i >= 0 ? i + 1 : names.push(name); };
        const numbers = animations.flatMap(([at, name, count]) => {
            if (count === 1) return [[at, numberOf(name)]];
            const begin = name.slice(0, 2), parts = name.slice(2).split("_2_");     // S_RUNL with a sword is S_1HRUNL, T_RUN_2_RUNL is T_1HRUN_2_1HRUNL
            return WEAPONS.slice(0, count).map((w, i) => [at + i * 4, numberOf(begin + parts.map(part => part === "JUMP" ? part : w + part).join("_2_"))]);
        });
        // an oCAIHuman is an oCAniCtrl_Human too. Looked at every time: after another world the same address can be a new object
        const withNumbers = self => {
            if (numbers.length === 0) return;
            const [first, one] = numbers[0];
            for (const at of [u32(self + N.anictrl), u32(self + N.human_ai)])
                if (at !== 0) {
                    if (u32(at + first) !== one) for (const [place, number] of numbers) u32(at + place, number);
                    // the ones of the weapon that is in the hand now
                    const mode = Math.min(9, u32(self + N.fmode)) * 4;
                    if (fightAnimations.length > 0 && u32(at + fightAnimations[0][0]) !== u32(at + fightAnimations[0][1] + mode)) for (const [place, from] of fightAnimations) u32(at + place, u32(at + from + mode));
                }
        };
        // the animation that a new message of an attack asks for (EV_ATTACKFORWARD, _LEFT, _RIGHT, _RUN), -1: none
        blowOf = (self, kind) => {
            const at = u32(self + N.anictrl), place = blows[kind], mode = u32(self + N.fmode);
            if (at === 0 || place === undefined || mode < 1 || mode > 4) return -1;
            withNumbers(self);
            return u32(at + place + mode * 4) | 0;
        };
        aniName = number => names[(number | 0) - 1] || "";
        answer("zCModel::GetAniFromAniID", "", (self, number) => {
            const name = names[(number | 0) - 1];
            if (name === undefined) return 0;
            if (!anis.has(name)) { const a = union.alloc(0x100); anis.set(name, a); aniNames.set(a, name); }
            return anis.get(name);
        });
        // the number of an animation by its name (a hook of oCNpc::DoDie of New Balance asks whether the animation of the death runs): a
        // name that is not in the list gets the next number
        answer("zCModel::GetAniIDFromAniName", "", (self, name) => {
            return numberOf(textOf(name).toUpperCase());
        });
        answer("zCModel::IsAniActive", "", (self, ani) => {
            const c = character(owners.get(self)), name = aniNames.get(ani);
            if (plays !== null && isHero(owners.get(self))) return bool(plays === name);
            return bool(name !== undefined && c && c.animation && (c.animation() || []).some(a => String(a[0]).toUpperCase() === name));
        });
        // oCAniCtrl_Human::IsWalking: goes, runs or sneaks forward. The code of the original looks through the animations of the model
        answer("oCAniCtrl_Human::IsWalking", "", self => {
            const c = character(u32(self + fields.oCAniCtrl_Human.npc));
            return bool(c && c.animation && (c.animation() || []).some(a => /^(S_|T_.*_2_)\w*(RUN|WALK|SNEAK)[LR]$/.test(String(a[0]).toUpperCase())));
        });
        // stands in a jump. The original looks at the list of the animations, which is empty here for a character that nobody has asked for
        answer("oCAniCtrl_Human::IsJumpStanding", "", self => {
            const c = character(u32(self + fields.oCAniCtrl_Human.npc));
            return bool(c && c.animation && (c.animation() || []).some(a => String(a[0]).toUpperCase() === "S_JUMPSTAND"));
        });
        // The animations that a character plays now, in its model as the original engine has them (oCAniCtrl_Human::IsParadeRunning looks
        // through them), and the frame of each: when a plugin asks for the model, and new before a hook of an oCAniCtrl_Human (`animated`)
        const layersOf = new Map();
        const paintLayers = ptr => {
            const c = character(ptr), ctrl = u32(ptr + N.anictrl), model = c === undefined || ctrl === 0 ? 0 : modelOf(ptr);
            if (model === 0) return 0;
            if (!layersOf.has(ptr)) layersOf.set(ptr, []);
            const layers = layersOf.get(ptr), playing = (c.animation ? c.animation() || [] : []).slice(0, ANIS);
            playing.forEach(([name, ms], i) => {
                if (layers[i] === undefined) layers[i] = union.alloc(0x40);
                const n = String(name).toUpperCase();
                if (!anis.has(n)) { const a = union.alloc(0x100); anis.set(n, a); aniNames.set(a, n); }
                const ani = anis.get(n);
                if (!named.has(ani)) { named.add(ani); makeText(ani + ANI_NAME, n); u32(ani + ANI_ID, numberOf(n)); }
                // the game gives them from the lowest layer on, the first one is the one of the whole body
                if (i === 0 || (union.i32(ani + ANI_LAYER) | 0) === 0) u32(ani + ANI_LAYER, i + 1);
                u32(layers[i], ani);
                f32(layers[i] + ANI_FRAME, (ms || 0) * ANI_FPS / 1000);
                u32(model + MODEL_ANIS + 4 + i * 4, layers[i]);
            });
            // oCAIHuman is an oCAniCtrl_Human too
            for (const at of [ctrl, u32(ptr + N.human_ai)]) if (at !== 0) u32(at + fields.oCAniCtrl_Human.model, model);
            u32(model + MODEL_ANIS, playing.length);
            return model;
        };
        playing = ptr => {
            const model = modelOf(ptr);
            return Array.from({ length: Math.min(ANIS, u32(model + MODEL_ANIS)) }, (_, i) => { const at = u32(model + MODEL_ANIS + 4 + i * 4), ani = u32(at); return { name: aniNames.get(ani) || "", id: u32(ani + ANI_ID), frame: f32(at + ANI_FRAME) }; });
        };
        animated = (ptrs, fn) => {
            for (const ptr of ptrs) paintLayers(ptr);
            return fn();
        };
        const skyPtr = make("zCSkyControler_Outdoor", 0x800);
        answer("zCWorld::GetActiveSkyControler", "", () => skyPtr);
        // (int& ingame): the place that it gets says whether the game runs. A plugin that asks before saving wants it (UNION_ABI of New
        // Balance: without it no savegame was ever written)
        answer("CGameManager::MenuEnabled", "", (self, ingame) => { if (ingame !== 0) u32(ingame, game.player ? 1 : 0); return 1; });
        answer("vidGetFPSRate", "", () => Math.max(1, Math.round(1000 / Math.max(1, frameTime))));
        // the states of the characters are the ones of OpenGothic, a plugin does not begin one yet
        // but the two of its own functions of the damage: ZS_DEAD and ZS_UNCONSCIOUS (NPC_AISTATE_DEAD, NPC_AISTATE_UNCONSCIOUS)
        const states = new Set();
        const begin = (self, state) => {
            const ptr = self - N.state, name = typeof state === "string" ? state.toUpperCase() : state;
            if (name === -4 || name === "ZS_UNCONSCIOUS") return fall(ptr, false, 0);
            if (name === -3 || name === "ZS_DEAD") return fall(ptr, true, 0);
            if (!states.has(name) && states.size < 30) { states.add(name); log(`a plugin begins the state ${name} of ${character(ptr) ? character(ptr).name : "a character"}: not done here`); }
            return 0;
        };
        answer("oCNpc_States::StartAIState", "(int", (self, state) => begin(self, state | 0));
        answer("oCNpc_States::StartAIState", "(zSTRING", (self, name) => begin(self, textOf(name)));
        answer("oCNpc::AssessDefeat_S", "", (self, by) => { const f = falls.get(self); if (f !== undefined) { if (by !== 0) f.by = by; f.tell = true; } return 0; });
        // the game does these at the knock-out itself, and it has its own focus, conditions of the items and torch
        for (const n of ["oCNpc::DropAllInHand", "oCNpcFocus::SetFocusMode", "oCNpc::SetFocusVob", "oCNpc::CheckAllCanUse", "oCNpc::CheckPutbackTorch", "zCEventManager::KillMessages", "oCNpc::AvoidShrink",
            "zCModel::RemoveAllVobFX", "zCVob::ResetXZRotationsWorld"]) answer(n, "", () => 0);
        // the blow and what comes after it: the model of the original is not here, the animations of the game tell it
        const attacks = self => { const c = character(u32(self + fields.oCAniCtrl_Human.npc)); return bool(c && c.animation && (c.animation() || []).some(a => /ATTACK/i.test(String(a[0])))); };
        answer("oCAniCtrl_Human::IsInCombo", "", attacks);
        answer("oCAniCtrl_Human::IsInPostHit", "", () => 0);
        // a character is turned to a place, to another one or in a direction. The hero turns as the player wants it
        const turn = (self, x, z) => {
            const c = character(self);
            if (!c || c.isPlayer === true || c.dead === true || c.unconscious === true || !c.setRotation || (x === 0 && z === 0) || !Number.isFinite(x + z)) return 0;
            const way = Math.atan2(z, x) * 180 / Math.PI;
            if (Math.abs(((way - (c.rotation || 0)) % 360 + 540) % 360 - 180) < 1) return 0;
            ++acts;
            c.setRotation(way);
            const a = way * Math.PI / 180, m = self + N.trafoObjToWorld;
            [[0, Math.sin(a)], [8, Math.cos(a)], [0x20, -Math.cos(a)], [0x28, Math.sin(a)]].forEach(([o, v]) => f32(m + o, v));
            paintedAt.delete(self);
            shadows.delete(self);
            fights.delete(self);
            return 0;
        };
        const spot = vob => [f32(vob + N.trafoObjToWorld + 0xC), f32(vob + N.trafoObjToWorld + 0x2C)];
        const turnTo = (self, [x, z]) => { const [a, b] = spot(self); return turn(self, x - a, z - b); };
        for (const n of ["zCVob::SetHeadingYWorld", "zCVob::SetHeadingWorld"]) {
            answer(n, "(zVEC3", (self, at) => turnTo(self, [f32(at), f32(at + 8)]));
            answer(n, "(zCVob", (self, vob) => vob === 0 ? 0 : turnTo(self, spot(vob)));
        }
        answer("zCVob::SetHeadingAtWorld", "", (self, way) => turn(self, f32(way), f32(way + 8)));
        for (const n of ["oCNpc::AssessQuietSound_S", "oCNpc::AssessFightSound_S"]) answer(n, "", () => 0);
        // a character that a plugin puts somewhere else (a boss that is gone and comes out of another place): the game moves it. The hero
        // moves as the player wants it
        const MOVED = 20, moved = new Set();
        answer("zCVob::SetPositionWorld", "", (self, at) => {
            [0xC, 0x1C, 0x2C].forEach((o, i) => u32(self + N.trafoObjToWorld + o, u32(at + i * 4)));
            const c = character(self), to = [0, 4, 8].map(o => f32(at + o));
            if (!c || c.isPlayer === true || c.dead === true || !c.setPosition || !to.every(Number.isFinite)) return 0;
            const far = Math.hypot(to[0] - c.x, to[1] - c.y, to[2] - c.z);
            if (far < MOVED) return 0;
            ++acts;
            c.setPosition(...to);
            const name = c.name || c.instance;
            if (far > 300 && moved.size < 40 && !moved.has(name)) { moved.add(name); log(`[place] a plugin puts ${name} ${Math.round(far)} cm away`); }
            paintedAt.delete(self); shadows.delete(self);
            return 0;
        });
        answer("zCVob::GetEM", "", self => { if (!managers.has(self)) { const em = make("zCEventManager", 0x80); managers.set(self, em); hosts.set(em, self); } return managers.get(self); });
        // a message of a plugin for a character: the game plays the animation of EV_PLAYANI, it has its own AI for the others
        const layouts = LAYOUTS[gothic], SAY = layouts.oCMsgConversation, EV_PLAYANI = 1, EV_PLAYANI_NOOVERLAY = 14, EV_TURNTOVOB = 6;
        // the messages of a fight, which a hook posts in the place of oCNpc::FightAttackMelee
        const BLOWS = ["forward", "left", "right", "run"], EV_PARADE = 5, EV_STRAFE = 13, EV_DODGE = 15, EV_WAIT = 1;
        const moveOf = (ptr, message) => {
            const kind = u32(message), sub = u32(message + layouts.zCEventMessage.subType) & 0xFFFF;
            if (kind === layouts.oCMsgAttack.vtable) return BLOWS[sub] || (sub === EV_PARADE ? "parade" : undefined);
            if (layouts.oCMsgState !== undefined && kind === layouts.oCMsgState.vtable) return sub === EV_WAIT ? "wait" : undefined;
            if (kind !== layouts.oCMsgMovement.vtable) return undefined;
            if (sub === EV_STRAFE) return /STRAFER$/.test(aniName(u32(message + layouts.oCMsgMovement.ani))) ? "strafeR" : "strafeL";
            return sub === EV_DODGE ? "back" : undefined;
        };
        answer("zCEventManager::OnMessage", "", (self, message) => {
            const host = hosts.get(self), c = character(host);
            if (message !== 0 && posts !== null && host === posts.ptr) { const m = moveOf(host, message); if (m !== undefined) posts.list.push(m); }
            if (message === 0 || !c || !c.play || c.valid === false) return 0;
            const kind = u32(message), sub = u32(message + layouts.zCEventMessage.subType) & 0xFFFF;
            if (kind === layouts.oCMsgDamage.vtable) { if (settingsOf.damage) settingsOf.damage(host, message + layouts.oCMsgDamage.descDamage); return 0; }
            // a hook of a fight turns the character to its target before the animation of its own
            if (kind === layouts.oCMsgMovement.vtable && sub === EV_TURNTOVOB && posts === null) {
                const vob = u32(message + layouts.oCMsgMovement.targetVob);
                if (vob !== 0 && c.isPlayer !== true) turnTo(host, spot(vob));
                return 0;
            }
            if (kind !== SAY.vtable || sub !== EV_PLAYANI && sub !== EV_PLAYANI_NOOVERLAY) return 0;
            const name = textOf(message + SAY.name);
            if (name !== "") { ++acts; if (c.play(name) !== false) ++posted; }
            return 0;
        });
        // the place of a node of the model: the character, the model of the original engine is not here. The hands and the head are where a man
        // has them, before the body, as high as the character is
        const nodes = new Map(), nodeNames = new Map(), HEIGHTS = { ZS_LEFTHAND: 110, ZS_RIGHTHAND: 110, ZS_HEAD: 165 }, HANDS = /^BIP01 [LR] (HAND|FINGER\d*)$/, BEFORE = 45, MAN = 180;
        answer("zCModel::SearchNode", "", (self, name) => {
            const n = textOf(name).toUpperCase();
            if (HANDS.test(n)) HEIGHTS[n] = HEIGHTS.ZS_RIGHTHAND;
            if (HEIGHTS[n] === undefined || character(owners.get(self)) === undefined) return 0;
            if (!nodes.has(n)) { const at = union.alloc(0x100); nodes.set(n, at); nodeNames.set(at, n); }
            return nodes.get(n);
        });
        answer("zCVob::GetTrafoModelNodeToWorld", "", (self, at, node) => {
            for (let i = 0; i < 64; i += 4) u32(at + i, u32(self + N.trafoObjToWorld + i));
            const c = character(self), n = nodeNames.get(node) || (c === undefined || node === 0 || node === undefined ? "" : textOf(node).toUpperCase()), high = HEIGHTS[n];
            if (c === undefined || high === undefined) return at;
            const b = bodyOf(self, c), front = n === "ZS_HEAD" ? 0 : BEFORE;
            f32(at + 0x0C, f32(at + 0x0C) + f32(at + 0x08) * front);
            f32(at + 0x1C, f32(at + 0x1C) + high * (b === null ? 1 : b.height / MAN));
            f32(at + 0x2C, f32(at + 0x2C) + f32(at + 0x28) * front);
            return at;
        });
        // the particles that a plugin makes itself: a zCParticleFX with a name is the visual of a zCVob that is put into the world. The game
        // plays them once at the place of the vob
        const clouds = new Map(), cloudNames = new Map(), carriers = new Map(), puffs = new Map(), puffTold = new Set();
        answer("zCParticleFX::Load", "", name => {
            const n = textOf(name).toUpperCase().replace(/\.PFX$/, "");
            if (n === "") return 0;
            if (!clouds.has(n)) { const p = make("zCVob", 0x400); u32(p + 4, 0x10000); clouds.set(n, p); cloudNames.set(p, n); }
            return clouds.get(n);
        });
        answer("zCVob::SetVisual", "", (self, visual) => { if (cloudNames.has(visual)) carriers.set(visual, self); return 0; });
        answer("zCParticleFX::CreateParticles", "", self => {
            const n = cloudNames.get(self), vob = carriers.get(self), now = Date.now();
            if (n === undefined || vob === undefined) return 0;
            carriers.delete(self);
            if (now - (puffs.get(n) || 0) < PUFF_MS) return 0;
            puffs.set(n, now);
            const [x, y, z] = [0xC, 0x1C, 0x2C].map(o => f32(vob + N.trafoObjToWorld + o));
            if (particles(n, x, y, z) && !puffTold.has(n) && puffTold.size < 40) { puffTold.add(n); log(`the game plays the particles ${n} of a plugin`); }
            return 0;
        });
        // the numbers of a damage; the name of its effect is a text with its own memory
        const D = layouts.oSDamageDescriptor, FX = gothic === "G1" ? 0x68 : 0x6C, TEXT = 0x14;
        answer("oCNpc::oSDamageDescriptor::operator=", "", (self, from) => {
            if (self === from) return self;
            for (let i = 0; i < D.size; i += 4) if (i < FX || i >= FX + TEXT) u32(self + i, u32(from + i));
            (setText || makeText)(self + FX, textOf(from + FX));
            return self;
        });
        // the model itself is the first of them (TROLL.MDS)
        const isModel = (c, mds) => { const b = bodyOf(npcObject(c), c); return b !== null && b.visual === mds.toUpperCase().replace(/\.MDS$/, ""); };
        const has = (c, mds) => c !== undefined && isModel(c, mds) || c !== undefined && (c.overlays || []).some(o => o.toUpperCase().replace(/\.MDS$/, "") === mds.toUpperCase().replace(/\.MDS$/, ""));
        answer("zCModel::HasAppliedModelProtoOverlay", "", (self, name) => bool(has(character(owners.get(self)), textOf(name))));
        answer("zCModel::IsAnimationActive", "", (self, name) => { const c = character(owners.get(self)); if (plays !== null && isHero(owners.get(self))) return bool(plays === textOf(name).toUpperCase()); return bool(c && c.animation && (c.animation() || []).some(a => String(a[0]).toUpperCase() === textOf(name).toUpperCase())); });
        const mds = name => /\.MDS$/i.test(name) ? name : `${name}.MDS`;
        answer("oCNpc::ApplyOverlay", "", (self, name) => bool(++acts && character(self) && character(self).addOverlay && character(self).addOverlay(mds(textOf(name)))));
        // a plugin takes all the styles of fighting off before it puts one on: only what he has is taken off, the game reads the file of a name
        answer("oCNpc::RemoveOverlay", "", (self, name) => {
            const c = character(self), n = mds(textOf(name));
            if (c && c.removeOverlay && (!Array.isArray(c.overlays) || c.overlays.some(o => mds(String(o)).toUpperCase() === n.toUpperCase())) && ++acts) c.removeOverlay(n);
            return 0;
        });
        answer("oCNpc::ApplyTimedOverlayMds", "", (self, name, bits) => { const c = character(self); return bool(++acts && c && c.addOverlay && c.addOverlay(mds(textOf(name)), Math.max(1, toFloat(bits)))); });
        const setAttribute = (self, id, value) => {
            u32(self + N.attribute + id * 4, value);
            // no health left: at the end of the function, the plugin says first whether it is a knock-out or a death
            if (id === 0 && (value | 0) <= 1) low.add(self); else if (id === 0 || id === 2) collect(self);
            return 0;
        };
        answer("oCNpc::SetAttribute", "", setAttribute);
        answer("oCNpc::ChangeAttribute", "", (self, id, by) => {
            const now = union.i32(self + N.attribute + id * 4) + (by | 0), most = id === 0 || id === 2 ? union.i32(self + N.attribute + (id + 1) * 4) : 0x7FFFFFFF;
            return setAttribute(self, id, Math.max(0, Math.min(most, now)));
        });
        // all of the health and the mana. New Balance does it with a training dummy at the end of its hit: what the hit has taken would be known to nobody
        answer("oCNpc::CompleteHeal", "", self => {
            const at = self + N.attribute, most = u32(at + 4), lost = (most | 0) - Math.max(0, union.i32(at)), c = who.get(self);
            u32(at, most); u32(at + 8, u32(at + 12));
            if (blow !== null && c !== undefined && sameOne(blow.victim, c) && lost > 0 && settingsOf.healed) settingsOf.healed(c, lost);
            return 0;
        });
        answer("oCNpc::GetTalentSkill", "", (self, id) => character(self) && character(self).talent ? character(self).talent(id | 0) : 0);
        answer("oCNpc::SetTalentSkill", "", (self, id, value) => { const c = character(self); if (c && c.setTalent && ++acts) c.setTalent(id | 0, value | 0); return 0; });
        // the things on the body of a character (a quiver, a lute) are not put there yet, so there is nothing to take away
        for (const n of ["oCNpc::RemoveFromSlot", "oCNpc::PutInSlot", "oCNpc::TurnToEnemy", "oCNpc::StopFaceAni", "zCVob::SetSleeping", "oCZoneMusic::GetHerostatus"]) answer(n, "", () => 0);
        answer("oCNpc::BeamTo", "", (self, point) => { const c = character(self); return bool(c && c.teleport && ++acts && c.teleport(textOf(point))); });
        answer("oCNpc::IsHostile", "", (self, other) => bool(character(self) && character(other) && character(self).attitude(character(other)) === 0));
        answer("oCNpc::GetPermAttitude", "", (self, other) => { const a = character(self), b = character(other); return a && b && a.permAttitude ? a.permAttitude(b) : 2; });
        answer("oCNpc::IsMonster", "", self => bool(character(self) && character(self).guild > lastHuman()));
        answer("oCNpc::IsDead", "", self => bool(character(self) && character(self).dead));
        answer("oCNpc::IsUnconscious", "", self => bool(character(self) && character(self).unconscious));
        answer("oCNpc::GetBodyState", "", self => { 
            const c = character(self);
            if (!c || c.dead || c.unconscious) return c ? c.dead ? BODY.dead : BODY.unconscious : 0;
            // what he does now: he swims, jumps, sprints, aims. As in the game the highest one of the layers
            return (c.animation ? c.animation() || [] : []).reduce((most, a) => Math.max(most, (a[3] | 0) & BODY.mask), 0);
        });
        // a spell has made a creature of the hero: only then the plugin sets HEROTRANS of the scripts, and the scripts do not take him for a human any
        // more (his shouts in a fight, the styles of his weapons, his stamina, what the others say to him, the time of a scroll)
        answer("oCNpc::HasBodyStateModifier", "", (self, bits) => bool((bits & TRANSFORMED) !== 0 && isHero(self) && character(self) && isChanged(character(self), lastHuman())));
        answer("oCNpc::HasTorch", "", self => bool(character(self) && character(self).torch));
        answer("oCNpc::IsSelfPlayer", "", self => bool(isHero(self)));
        answer("oCNpc::GetInstanceName", "", (self, at) => give(at, instanceOf(self)));
        answer("oCNpc::GetName", "", (self, at) => give(at, character(self) ? character(self).name : ""));
        // what is near and in the focus is seen; the game itself looks for the focus with the walls
        answer("oCNpc::FreeLineOfSight", "", () => 1);
        // oCNpc::CanUse of the original, for a plugin that asks it itself (its own EquipArmor): the conditions of the item against the
        // attributes of the character, the circle of a rune against its magic. The game asks it in its own place (Inventory::setSlot)
        answer("oCNpc::CanUse", "", (self, item) => {
            if (self === 0 || item === 0) return 0;
            for (let k = 0; k < 3; ++k) {
                const atr = union.i32(item + I.cond_atr + k * 4), need = union.i32(item + I.cond_value + k * 4);
                if (need !== 0 && atr >= 0 && atr < 8 && union.i32(self + N.attribute + atr * 4) < need) return 0;
            }
            const circle = I.mag_circle === undefined ? 0 : union.i32(item + I.mag_circle), c = character(self);
            return bool(circle <= 0 || (c && c.talent ? c.talent(TALENT_MAGE) : 0) >= circle);
        });

        // --- its things
        const find = (self, test) => { const i = bagOf(self).find(test); return i === undefined ? undefined : i; };
        const enough = (i, n) => i !== undefined && i.count >= Math.max(1, n | 0) ? i.ptr : 0;
        answer("oCNpc::IsInInv", "oCItem *", (self, item, n) => items.has(item) ? enough(find(self, i => sameName(i, items.get(item).instance)), n) : 0);
        answer("oCNpc::IsInInv", "(int,", (self, index, n) => enough(find(self, byIndex(index)), n));
        answer("oCNpc::IsInInv", "zSTRING", (self, name, n) => { const t = textOf(name); return enough(find(self, i => sameName(i, t)), n); });
        const take = (self, i, n) => {
            if (onlyCounts) return 0;
            const c = character(self);
            if (c === undefined || i === undefined || !c.removeItem) return 0;
            c.removeItem(i.instance, Math.max(1, n | 0));
            if (held !== null) held.moved.push([c, i.instance, -Math.min(i.count, Math.max(1, n | 0))]);
            ++acts;
            bagAt = -1; bagStamp = undefined;
            return i.ptr;
        };
        answer("oCNpc::RemoveFromInv", "oCItem *", (self, item, n) => items.has(item) ? take(self, find(self, i => sameName(i, items.get(item).instance)), n) : 0);
        answer("oCNpc::RemoveFromInv", "(int,", (self, index, n) => take(self, find(self, byIndex(index)), n));
        answer("oCNpc::RemoveFromInv", "zSTRING", (self, name, n) => { const t = textOf(name); return take(self, find(self, i => sameName(i, t)), n); });
        let gifts = 0;                                       // told in the log: a thing that the hero gets again and again is seen there
        const add = (self, instance, n) => {
            const c = character(self);
            if (!c || !c.addItem || instance === "") return;
            c.addItem(instance, Math.max(1, n | 0));
            bagAt = -1; bagStamp = undefined; ++acts;
            if (held !== null) held.moved.push([c, instance, Math.max(1, n | 0)]);
            else if (c.isPlayer === true && gifts < 40) { ++gifts; log(`[bag] a plugin gives the hero ${instance} x${Math.max(1, n | 0)}`); }
        };
        answer("oCNpc::PutInInv", "oCItem *", (self, item) => {
            if (items.has(item)) { const n = u32(item + I.amount); add(self, items.get(item).instance, n); gift = { self, item, n }; }
            return item;
        });
        answer("oCNpc::PutInInv", "zSTRING", (self, name, n) => { const t = textOf(name); add(self, t, n); return enough(find(self, i => sameName(i, t)), 1); });
        // the list of the things of a character: only the ones of the hero and of the one in the focus are known
        answer("oCItemContainer::GetContents", "", self => { bagOf(self - N.inventory2); return self + V.inventory; });
        answer("oCNpcInventory::UnpackAllItems", "", self => { bagOf(self - N.inventory2); return 0; });
        answer("oCNpcInventory::UnpackCategory", "", self => { bagOf(self - N.inventory2); return 0; });
        // the bags of the hero and of the one in his focus are known whole, another character is asked for the one thing: an archer had no arrows,
        // and a plugin gave him new ones each time
        const countOf = (self, index) => {
            const i = find(self, byIndex(index)), c = character(self);
            if (i !== undefined) return i.count;
            const name = isHero(self) || c === undefined || typeof c.itemCount !== "function" ? "" : nameOf(index | 0);
            return name === "" ? 0 : c.itemCount(name) | 0;
        };
        answer("oCNpcInventory::GetAmount", "", (self, index) => countOf(self - N.inventory2, index));
        answer("oCNpcInventory::GetItem", "", (self, n) => { const all = bagOf(self - N.inventory2); return n < all.length ? all[n].ptr : 0; });
        answer("oCNpcInventory::IsEmpty", "", self => {
            const ptr = self - N.inventory2, c = isHero(ptr) || ptr === focusedNpc ? undefined : character(ptr);
            // only the bag of the one in the focus is known whole. A plugin that takes the empty bodies away must not take the others
            return bool(c === undefined ? bagOf(ptr).length === 0 : c.bodyEmpty === true);
        });
        answer("oCNpcInventory::IsIn", "(int,", (self, index, n) => enough(find(self - N.inventory2, byIndex(index)), n));
        answer("oCNpcInventory::IsIn", "zSTRING", (self, name, n) => { const t = textOf(name); return enough(find(self - N.inventory2, i => sameName(i, t)), n); });
        // The arrows for the weapon, in the bag, and the one in the hand while the bow is drawn. The original has that one in a slot of the model,
        // which is empty here: a plugin that found none there made a new one (New Balance: one arrow more each time the bow was put away)
        const ammoOf = (self, weapon) => weapon === 0 ? 0 : countOf(self, u32(weapon + I.munition));
        answer("oCNpc::IsMunitionAvailable", "", (self, weapon) => bool(ammoOf(self, weapon) > 0));
        answer("oCNpc::HasMunitionInHand", "", (self, weapon) => {
            const c = character(self);
            return bool(c !== undefined && (c.weaponState === BOW_DRAWN || c.weaponState === CROSSBOW_DRAWN) && ammoOf(self, weapon) > 0);
        });
        answer("oCNpc::CreateItems", "", (self, index, n) => { const s = nameOf(index | 0); if (s !== "") add(self, s, n); return 0; });
        answer("oCNpcInventory::GetNumItemsInCategory", "", self => bagOf(self - N.inventory2).length);
        for (const n of ["oCNpc::GetSlotItem", "oCNpc::GetRightHand", "oCNpc::GetLeftHand"]) answer(n, "", () => 0);
        // the helmet of the hero, and the things that a plugin puts on the bones of his model (lib/worn.js)
        answer("oCNpc::GetSlotItem", "zSTRING", (self, slot) => {
            const name = isHero(self) && settingsOf.worn && textOf(slot).toUpperCase() === "ZS_HELMET" ? settingsOf.worn.helmet() : "", i = name === "" ? undefined : find(self, i => sameName(i, name));
            return i === undefined ? 0 : i.ptr;
        });
        const decor = (self, slot, instance) => {
            const c = character(self);
            if (isHero(self) && settingsOf.worn) settingsOf.worn.decor(slot, instance); else if (c && typeof c.setDecor === "function") c.setDecor(slot.toUpperCase(), instance);
        };
        // The game has its own arrow in the hand of an archer and takes it away with the bow. The one of a plugin stayed there for good (New
        // Balance: its slots of the model are empty here, so it never found the arrow to take it back), and it was one more in the bag
        const isMunition = item => {
            const data = u32(item + I.mainflag) !== 0 ? null : dataOf(u32(item + I.instanz), ITEM_MS), field = data ? data.fields.find(f => f.field === "MAINFLAG") : undefined;
            return ((field === undefined ? u32(item + I.mainflag) : field.number) & ITM_CAT_MUN) !== 0;
        };
        const inSlot = (self, slot, instance) => { if (held !== null && HAND_SLOTS.has(slot)) held.placed.push(() => decor(self, slot, instance)); else decor(self, slot, instance); };
        answer("oCNpc::PutInSlot", "zSTRING", (self, slot, vob) => {
            const at = textOf(slot).toUpperCase(), last = gift;
            gift = null;
            if (!items.has(vob)) return 0;
            const instance = items.get(vob).instance;
            if (!HAND_SLOTS.has(at) || !isMunition(vob)) { inSlot(self, at, instance); return 0; }
            if (last !== null && last.self === self && last.item === vob) take(self, find(self, i => sameName(i, instance)), last.n);
            return 0;
        });
        answer("oCNpc::RemoveFromSlot", "zSTRING", (self, slot) => { inSlot(self, textOf(slot).toUpperCase(), ""); return 0; });
        // the worn things of the hero and of the one in the focus (the window of New Balance draws the weapons of the hero). They ran
        // in the program of the game on the objects of the plugins: what they gave was no item
        const ITM_CAT_NF = 1 << 1, ITM_CAT_FF = 1 << 2, ITEM_SHIELD = 1 << 18;
        const worn = category => self => { const i = bagOf(self).find(i => i.equipped && ((i.category | 0) & category) !== 0 && ((i.flags | 0) & ITEM_SHIELD) === 0); return i === undefined ? 0 : i.ptr; };
        // the weapon in the hand is not in its slot any more (GetWeapon has it), and a shield has a slot of its own
        const slung = (category, ...drawn) => self => { const c = character(self); return c !== undefined && drawn.includes(c.weaponState) ? 0 : worn(category)(self); };
        wornMelee = slung(ITM_CAT_NF, 2, 3); wornRanged = slung(ITM_CAT_FF, 4, 5);
        answer("oCNpc::GetEquippedMeleeWeapon", "", wornMelee);
        answer("oCNpc::GetEquippedRangedWeapon", "", wornRanged);
        answer("oCNpc::GetEquippedArmor", "", worn(ITM_CAT_ARMOR));
        // the picture of a thing in a window. What it looks like is told by its instance in the scripts (C_ITEM.VISUAL...)
        answer("oCItem::RenderItem", "", (self, world, view) => {
            const data = self === 0 || view === 0 || !settingsOf.showItem ? null : dataOf(u32(self + I.instanz), ITEM_MS);
            if (!data) return 0;
            const of = name => data.fields.find(f => f.field === name) || { text: "", number: 0 };
            if (of("VISUAL").text) settingsOf.showItem(view, { model: of("VISUAL").text, category: u32(self + I.mainflag), flags: u32(self + I.flags), material: of("MATERIAL").number,
                rotX: of("INV_ROTX").number, rotY: of("INV_ROTY").number, rotZ: of("INV_ROTZ").number });
            return 0;
        });
        answer("oCItem::GetName", "", (self, at) => give(at, textOf(self + I.name)));
        answer("oCItem::GetInstanceName", "", (self, at) => give(at, items.has(self) ? items.get(self).instance : ""));

        // --- the game
        answer("oCGame::GetSelfPlayerVob", "", () => heroPtr);
        answer("oCGame::GetGameWorld", "", () => worldPtr);
        answer("oCGame::GetSpawnManager", "", () => spawnManager());
        answer("zCSession::GetWorld", "", () => worldPtr);
        answer("zCSession::GetCameraVob", "", () => heroPtr);
        answer("zCSession::GetViewport", "", () => u32(engine.view.screen));
        const cameraPtr = union.alloc(0x1000);
        answer("zCSession::GetCamera", "", () => cameraPtr);
        answer("oCGame::GetTime", "", (self, day, hour, minute) => { const t = time(); u32(day, t.day); u32(hour, t.hour); u32(minute, t.minute); return 0; });
        answer("oCGame::SetTime", "", (self, day, hour, minute) => { if (game.world && game.world.setTime) { game.world.setTime(hour | 0, minute | 0); ++acts; } return 0; });
        answer("oCWorldTimer::GetDay", "", () => time().day);
        answer("oCWorldTimer::GetTime", "", (self, hour, minute) => { const t = time(); u32(hour, t.hour); u32(minute, t.minute); return 0; });
        answer("oCWorldTimer::GetTimeString", "", (self, at) => { const t = time(); return give(at, `${t.hour}:${String(t.minute).padStart(2, "0")}`); });

        // --- what has no use here
        answer("zCInput_Win32::GetState", "", () => 0, true);
        answer("zCInput::IsBinded", "", () => 0);
        answer("zERROR::Report", "", (self, level, id, text) => { log(`says: ${textOf(text)}`); return 0; });
        for (const n of ["zERROR::Warning", "zERROR::Message", "zERROR::Fault"]) answer(n, "", (self, text) => { log(`says: ${textOf(text)}`); return 0; });
        answer("zCConsole::Register", "", () => 0);
        answer("zCOption::Save", "", () => 1);
        answer("GetCharFromDIK", "", () => 0);
        answer("_GetDefaultBinding", "", () => 0);
        answer("zCInput::BindOption", "", () => 0);
        answer("Game_PlaySound", "", name => { if (settingsOf.playEverywhere !== undefined && settingsOf.playEverywhere(textOf(name))) return 0; if (sound) sound(textOf(name)); return 0; });
        answer("oCGame::GetHeroStatus", "", () => 0);
        // oCGame::TriggerChangeLevel(world, place), a virtual function: a script of a mod sends the hero to another world with it
        union.define(CHANGE_LEVEL[gothic], { args: 2 }, (self, level, place) => { changeLevel(textOf(level), textOf(place)); return 0; });
        // the end of the credits of New Balance: the plugin sends the player back to the main menu
        if (gothic === "G2") union.define(EXIT_SESSION, { args: 0 }, () => { if (settingsOf.exit) settingsOf.exit(); return 0; });
        answer("oCNpc::ClearVobList", "", self => { u32(self + N.vobList + 8, 0); return 0; });
        // who is around: {the array, the place in it, the count}
        const lists = new Map();
        listAround = (self, far, deep, most) => {
            const me = character(self);
            if (me === undefined) return [];
            const way = c => Math.hypot(c.x - me.x, c.y - me.y, c.z - me.z);
            let near = [game.player, ...around].filter(c => c && c !== me && c.id !== me.id && c.valid !== false && way(c) <= far);
            if (near.length > most) near = near.sort((a, b) => way(a) - way(b)).slice(0, most);
            if (!lists.has(self)) lists.set(self, union.alloc(64 * 4));
            const at = lists.get(self), all = near.map(c => paint(c, deep));
            all.forEach((p, i) => u32(at + i * 4, p));
            [at, 64, all.length].forEach((v, i) => u32(self + N.vobList + i * 4, v));
            return all;
        };
        answer("oCNpc::CreateVobList", "", (self, bits) => { listAround(self, toFloat(bits), false, 64); return 0; });
        answer("oCNpc::CloseInventory", "", () => 0);
        answer("oCNpc::ClearEM", "", () => 0);
        answer("zCView::Render", "", () => 0);
        answer("oCRtnManager::SetDailyRoutinePos", "", () => 0);
        // the game does these by itself, or there is no such thing here (the effect, the collision, the sprite of a body)
        for (const n of ["oCNpcInventory::Close", "zCVob::SetCollDet", "zCVob::SetCollDetStat", "zCVob::SetCollDetDyn", "zCWorld::TraceRayNearestHit", "oCAniCtrl_Human::InitAnimations", "oCAniCtrl_Human::Reset", "oCAniCtrl_Human::StopTurnAnis", "oCNpc::CheckModelOverlays",
            // (a hit stops the blow, a mob is new in a new world, the spells of the hero end with his world)
            "oCAniCtrl_Human::HitInterrupt", "oCMobInter::Reset", "oCNpc::KillActiveSpells",
            "oCNpc::ClearFocusVob", "oCNpc::SetBodyState", "oCNpc::RemoveEffect", "oCNpcMessage::SetHighPriority", "zCParticleFX::SearchParticleEmitter"]) answer(n, "", () => 0);
        // an effect on a character: the game plays it. The plugin gets no object of it (0, as when there is no such effect)
        answer("oCVisualFX::CreateAndPlay", "", () => 0);
        answer("oCVisualFX::CreateAndPlay", "(zSTRING const &,zVEC3", (name, at) => { if (at !== 0 && effectAt(textOf(name), f32(at), f32(at + 4), f32(at + 8))) ++acts; return 0; });
        answer("oCVisualFX::CreateAndPlay", "(zSTRING const &,zCVob", (name, from, to, level, damage, kind, projectile) => { if (projectile === 1 && settingsOf.launch !== undefined && settingsOf.launch(textOf(name), from, to, toFloat(damage), kind) || effect(textOf(name), character(from), character(to))) ++acts; return 0; });
        answer("oCNpc::SetEnemy", "", (self, other) => {
            u32(self + N.enemy, other);
            // the character of the game turns to him too (the hero has the target of his player)
            const c = character(self), to = other === 0 ? null : character(other) || null;
            if (c && c.isPlayer !== true && c.valid !== false && (other === 0 || to !== null)) {
                const was = c.target || null, number = o => o === null ? -1 : o.isPlayer === true ? HERO_ID : o.id;
                if (number(was) !== number(to)) script("UNION_SET_TARGET", c, to);
            }
            return 0;
        });
        answer("oCNpc::CanSense", "", () => 1);
        // the distance goes into the third argument: to the box of the other one, on the ground
        answer("oCNpc::IsInFightRange", "", (self, vob, distance) => {
            if (vob === 0 || !engine.npc.fight) return 0;
            const m = N.trafoObjToWorld, x = f32(self + m + 0xC), z = f32(self + m + 0x2C);
            const d = Math.hypot(f32(vob + m + 0xC) - x, f32(vob + m + 0x2C) - z) - depthOf(vob, x, z);
            if (distance !== 0) f32(distance, d);
            return bool(union.call(engine.npc.fight[4], self, vob) !== 0 && (union.call(engine.npc.fight[3], self) | 0) >= d);
        });
        // the other one is in front of it, 30 degrees to each side as in the game (FightAlgo::isInFocusAngle)
        answer("oCNpc::IsInFightFocus", "", (self, vob) => {
            if (vob === 0) return 0;
            const m = N.trafoObjToWorld, x = f32(vob + m + 0xC) - f32(self + m + 0xC), z = f32(vob + m + 0x2C) - f32(self + m + 0x2C);
            const right = f32(self + m) * x + f32(self + m + 0x20) * z, front = f32(self + m + 8) * x + f32(self + m + 0x28) * z;
            return bool(Math.abs(Math.atan2(right, front)) <= Math.PI / 6);
        });
        answer("oCNpc::GetAngles", "", (self, vob, turn, up) => {
            const m = N.trafoObjToWorld, at = p => [0xC, 0x1C, 0x2C].map(o => f32(p + m + o)), a = at(self), b = at(vob);
            const d = b.map((v, i) => v - a[i]), right = f32(self + m) * d[0] + f32(self + m + 0x20) * d[2], front = f32(self + m + 8) * d[0] + f32(self + m + 0x28) * d[2];
            f32(turn, Math.atan2(right, front) * 180 / Math.PI);
            f32(up, Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI);
            return 0;
        });
        answer("oCNpc_States::GetStateInfo", "", (self, at) => { const c = character(self - N.state); return give(at, c && c.state || ""); });
        // the character uses a mob (the game tells its scheme)
        // --- 0.9.54: what a character does and sees, through the scripts of the game (lib/scriptcalls.js) and the functions of a character
        const stands = c => c.dead !== true && c.unconscious !== true && (!c.animation || (c.animation() || []).some(a => STANDING.test(String(a[0]))));
        answer("oCAniCtrl_Human::IsStanding", "", self => { const c = character(u32(self + fields.oCAniCtrl_Human.npc)); return bool(c && stands(c)); });
        // NPC_WEAPON_NONE, FIST, DAG, 1HS, 2HS, BOW, CBOW, MAG
        answer("oCAniCtrl_Human::GetWeaponString", "", (at, mode) => give(at, ["", "FIST", "DAG", "1H", "2H", "BOW", "CBOW", "MAG"][mode] || ""));
        answer("oCNpc::CanSee", "", (self, vob, anywhere) => {
            const a = character(self), b = character(vob);
            if (!a || !b) return bool(a);                    // a thing: the game has no question for it
            const r = script(anywhere !== 0 ? "UNION_FREE_LOS" : "UNION_CAN_SEE", a, b);
            return r === undefined ? 1 : bool(r);
        });
        const stoodUp = new Map();
        answer("oCNpc::StandUp", "", self => {
            // the hooks of EV_StandUp may call it again: only a character that does not stand, and not again at once
            const c = character(self), now = Date.now();
            if (!c || c.dead === true || c.unconscious === true || stands(c) || usesMob(c) || now - (stoodUp.get(self) || 0) < 1000) return 0;
            stoodUp.set(self, now);
            ++acts;
            script("UNION_STAND_UP", c);
            return 0;
        });
        // the line of a character ends: a plugin has hit it, frozen it, a cutscene is over (an older APK cannot do it)
        for (const n of ["oCNpc::StopAllVoices", "oCNpc::StopRunningOU"]) answer(n, "", self => {
            const c = character(self);
            if (c && c.valid !== false && typeof c.stopSpeaking === "function" && c.stopSpeaking()) ++acts;
            return 0;
        });
        // The character leaves the mob (0): a plugin has done its work at a shrine or at a pedestal. In a hook of a mob or of a hit the game
        // does it itself (atWork)
        const left = new Map();
        answer("oCNpc::SetInteractMob", "", (self, mob) => {
            const c = character(self), now = Date.now();
            if (mob !== 0 || atWork || onlyCounts || !c || c.dead === true || c.unconscious === true || !usesMob(c) || now - (left.get(self) || 0) < 1000) return 0;
            left.set(self, now);
            ++acts;
            script("UNION_STAND_UP", c);
            return 0;
        });
        answer("oCNpc::CreatePassivePerception", "", (self, perception, other, victim) => {
            const c = character(self);
            if (c && perception > 0 && perception < 33) script("UNION_SEND_PERC", c, perception | 0, character(other) || c, character(victim) || c);
            return 0;
        });
        answer("oCNpc::SetTalentValue", "", (self, talent, value) => { const c = character(self); if (c && ++acts) script("UNION_TALENT_VALUE", c, talent | 0, value | 0); return 0; });
        const inHand = (c, name) => name !== "" && (c.weaponState === 2 || c.weaponState === 3 ? sameName({ instance: c.weaponItem || "" }, name) : c.weaponState === 4 || c.weaponState === 5 ? sameName({ instance: c.rangedItem || "" }, name) : false);
        answer("oCNpc::HasInHand", "(int)", (self, index) => { const c = character(self); return bool(c && inHand(c, nameOf(index | 0))); });
        answer("oCNpc::HasInHand", "zCVob", (self, vob) => { const c = character(self), i = items.get(vob); return bool(c && i !== undefined && inHand(c, i.instance)); });
        // a thing is put on when it is not worn, and taken off when it is active. The armor of the hero is never taken off here: the scripts
        // of a mod do it with their own functions, a plugin only puts it on again after (his clothes were gone so once)
        const putOn = (self, item) => {
            const c = character(self), i = items.get(item);
            if (c && i !== undefined && c.useItem && !wears(c, i.instance) && ++acts) c.useItem(i.instance);
            return 0;
        };
        const takeOff = (self, item) => {
            const c = character(self), i = items.get(item);
            if (c && i !== undefined && c.useItem && wears(c, i.instance) && !(c.isPlayer === true && sameName({ instance: c.armor || "" }, i.instance)) && ++acts) c.useItem(i.instance);
            return 0;
        };
        const active = item => (u32(item + I.flags) & ITEM_ACTIVE) !== 0;
        answer("oCNpc::EquipItem", "", putOn);
        answer("oCNpc::UnequipItem", "", takeOff);
        for (const n of ["oCNpc::Equip", "oCNpc::EquipWeapon", "oCNpc::EquipArmor"]) answer(n, "", (self, item) => active(item) ? takeOff(self, item) : putOn(self, item));
        // the characters that a plugin calls into the world (the summoned ones of a spell) and sends away
        let calls = 0, callsAt = 0;
        const summon = (index, x, y, z) => {
            const name = nameOf(index | 0), now = Date.now();
            if (now - callsAt > 10000) { callsAt = now; calls = 0; }
            if (name === "" || ![x, y, z].every(Number.isFinite) || ++calls > 40) return null;
            const c = spawn(name, x, y, z, 0);
            if (c === null || c === undefined) { log(`${name} is not called into the world: the game does not know it`); return null; }
            ++acts;
            log(`a plugin calls ${name} into the world`);
            return c;
        };
        const summoned = c => { if (c === null) return 0; const p = npcObject(c); paint(c, true); collectLater.add(p); return p; };
        answer("oCSpawnManager::SummonNpc", "", (self, index, at) => at === 0 ? 0 : summoned(summon(index, f32(at), f32(at + 4), f32(at + 8))));
        answer("oCSpawnManager::SpawnNpc", "(int", (self, index, point) => {
            const h = character(heroPtr), wp = textOf(point), c = h ? summon(index, h.x, h.y, h.z) : null;
            if (c !== null && wp !== "" && c.teleport) c.teleport(wp);
            return summoned(c);
        });
        // a character that is in the world already is put to another place
        answer("oCSpawnManager::SpawnNpc", "(oCNpc *", (self, who, at) => {
            const c = character(who);
            if (c && at !== 0 && c.isPlayer !== true && c.setPosition && ++acts) c.setPosition(f32(at), f32(at + 4), f32(at + 8));
            return 0;
        });
        answer("oCSpawnManager::DeleteNpc", "", (self, who) => { const c = character(who); if (c && c.isPlayer !== true && c.remove && ++acts) c.remove(); return 0; });
        answer("oCNpc::InMobInteraction", "", self => bool(usesMob(character(self))));
        // is the mob free for the character: the game asks the hooks of a mob (lib/hooks.js `this: "mob"`) only when it has found a free
        // place on it for the character, or when the character is on it already (the tables of alchemy of New Balance ask it in
        // their oCMobInter::CanInteractWith; without it nobody could use a mob)
        answer("oCMobInter::IsAvailable", "", () => 1);
        // the free place on the mob for the character: there is one, for the same reason (the game has found it). The place is where the
        // character is, the game puts it on its place itself (the tables of New Balance ask it in oCMobInter::CanInteractWith)
        // the item to use with the mob (its number in the scripts, -1: none), whether the character is on it (the game asks the hooks of a
        // mob for the character that is on it or that comes to it), whether it is in a state
        answer("oCMobInter::GetUseWithItem", "", self => { const s = M.useWithItem === undefined ? null : symbol(textOf(self + M.useWithItem)); return s === null ? -1 : s.index; });
        answer("oCMobInter::IsInteractingWith", "", () => 1);
        // the scheme of the mob (LAB, RMAKER...) and the names of the animations of a change of its state, as the original makes them
        const scemeOf = self => M.sceme === undefined ? "" : textOf(self + M.sceme);
        answer("oCMobInter::GetScemeName", "", (self, at) => give(at, scemeOf(self)));
        // a mob without a model here: the hooks do not look for its animations then, the game has them
        answer("oCMOB::GetModel", "", () => 0);
        answer("oCMobInter::GetTransitionNames", "", (self, from, to, mobAni, npcAni) => {
            from |= 0; to |= 0;
            const part = from === -1 ? `STAND_2_S${to}` : to === -1 ? `S${from}_2_STAND` : `S${from}_2_S${to}`;
            if (mobAni !== 0) makeText(mobAni, `T_${part}`);
            if (npcAni !== 0) makeText(npcAni, `T_${scemeOf(self).toUpperCase()}_${part}`);
            return 0;
        });
        answer("oCMobInter::IsInState", "", (self, npc, state) => bool((u32(self + M.state) | 0) === (state | 0)));
        answer("oCMobInter::GetFreePosition", "", (self, npc, at) => {
            if (at !== 0) [0xC, 0x1C, 0x2C].forEach((o, i) => u32(at + i * 4, npc === 0 ? 0 : u32(npc + N.trafoObjToWorld + o)));
            return 1;
        });
        answer("zCWorld::TraceRayFirstHit", "", () => 0);     // nothing is in the way
        answer("zCAICamera::SetTargetList", "", () => 0);
        answer("zCVob::SetVobName", "", (self, name) => { makeText(self + N.objectName, textOf(name)); return 0; });
        // by its name, by its number (the ones of oCAniCtrl_Human, GetAniIDFromAniName) or as the object of the animation
        const startAni = (self, name, how) => {
            const c = character(owners.get(self)), n = String(name || "").toUpperCase();
            if (!c || !c.play || n === "" || onlyCounts) return 0;
            // an animation that runs is not begun again, unless the plugin wants it (zMDL_STARTANI_FORCE)
            if ((how | 0) !== 2 && c.animation && (c.animation() || []).some(a => String(a[0]).toUpperCase() === n)) return 0;
            ++acts;
            const plays = c.play(n) !== false;
            if (started.size < 60 && !started.has(n)) { started.add(n); log(`[ani] a plugin plays ${n} of ${c.isPlayer === true ? "the hero" : c.name || c.instance}${plays ? "" : ": the character has no such animation"}`); }
            layered.delete(owners.get(self));
            return 0;
        };
        const started = new Set();
        answer("zCModel::StartAni", "zSTRING", (self, name, how) => startAni(self, textOf(name), how));
        // a hook of a message (EV_AttackForward, EV_DrawWeapon...) begins the animations of its work with their numbers: the game does the same
        // work after it, with its own animations
        const byItself = () => { if (inMessage) ++begun; return inMessage; };
        answer("zCModel::StartAni", "(int,", (self, number, how) => byItself() ? 0 : startAni(self, names[(number | 0) - 1], how));
        answer("zCModel::StartAni", "(zCModelAni *,", (self, ani, how) => byItself() ? 0 : startAni(self, aniNames.get(ani), how));
        // An animation ends: the pain of a spell, the step before a dodge. Not in a hook of a blow, of a message, of a hit or of a mob: there the
        // game ends its own, and a blow would be cut short. The dead and the ones on the ground keep theirs
        const stopAni = (self, name) => {
            const c = character(owners.get(self)), n = String(name || "").toUpperCase();
            if (!c || !c.stopAnimation || n === "" || onlyCounts || inMessage || atWork || c.dead === true || c.unconscious === true) return 0;
            if (!(c.animation ? c.animation() || [] : []).some(a => String(a[0]).toUpperCase() === n)) return 0;
            ++acts;
            c.stopAnimation(n);
            if (ended.size < 60 && !ended.has(n)) { ended.add(n); log(`[ani] a plugin ends ${n} of ${c.isPlayer === true ? "the hero" : c.name || c.instance}`); }
            layered.delete(owners.get(self));
            return 0;
        };
        const ended = new Set();
        for (const n of ["zCModel::StopAni", "zCModel::FadeOutAni"]) {
            answer(n, "(int)", (self, number) => stopAni(self, names[(number | 0) - 1]));
            answer(n, "(zCModelAni *)", (self, ani) => stopAni(self, aniNames.get(ani)));
        }
        // (the animation, the victim): a blow begins, the game makes it
        answer("oCAniCtrl_Human::StartHitCombo", "", () => { ++begun; return 0; });
        if (engine.npc.create) union.define(engine.npc.create, {}, asNpc);
        // the program has no such function, Union has put one into the empty place at the end of its code
        if (engine.npc.inventoryCreate) union.define(engine.npc.inventoryCreate, {}, self => { u32(self, vtables.oCNpcInventory); return self; });
        // parts of an object that a class of a plugin makes: the memory is zeroed already
        for (const cls of ["oCItemContainer", "oCNpc_States", "oCNewsMemory", "oCMagFrontier", "TNpcAIState", "TNpcSlot", "oCNpcTalent"])
            answer(`${cls}::${cls}`, "", self => { if (vtables[cls]) u32(self, vtables[cls]); return self; });
        for (const cls of ["zCObject", "oCVob", "oCItem", "oCMOB", "oCMobInter", "oCMobLockable", "oCMobContainer"])
            answer(`${cls}::${cls}`, "", self => { u32(self, vtables[cls]); u32(self + 4, 1); return self; });
        answer("zCVob::zCVob", "", self => { u32(self, vtables.zCVob); u32(self + 4, 1); return self; });
        answer("oCItem::GetInstance", "", self => u32(self + I.instanz));
        answer("zCConsole::AddEvalFunc", "", () => 0);
        answer("zCOption::ChangeDir", "", () => 1);
        // (section, key, function of the plugin): called when the player changes the setting (lib/options.js)
        answer("zCOption::InsertChangeHandler", "", (self, section, key, fn) => { if (settingsOf.watch && key !== 0) settingsOf.watch(textOf(section), union.str(key), fn); return 1; });
        // the sections of the settings, empty ones: a plugin reads the values with the functions of options.js
        const sections = new Map(), entries = new Map();
        const section = name => {
            if (!sections.has(name)) { const p = union.alloc(fields.zCOptionSection.size + 0x20); makeText(p + fields.zCOptionSection.secName, name); sections.set(name, p); }
            return sections.get(name);
        };
        answer("zCOption::GetSectionByName", "", (self, name) => section(textOf(name).toUpperCase()));
        answer("zCOption::GetEntryByName", "", (self, sec, name) => {
            const key = `${sec} ${textOf(name).toUpperCase()}`;
            if (!entries.has(key)) { const p = union.alloc(fields.zCOptionEntry.size + 0x20); makeText(p + fields.zCOptionEntry.varName, textOf(name)); makeText(p + fields.zCOptionEntry.varValue, ""); entries.set(key, p); }
            const value = settingsOf.find(sec === 0 ? "" : textOf(sec + fields.zCOptionSection.secName), textOf(name));
            if (value !== undefined && textOf(entries.get(key) + fields.zCOptionEntry.varValue) !== value) makeText(entries.get(key) + fields.zCOptionEntry.varValue, value);
            return entries.get(key);
        });
        // a texture is known by its name; the pictures are drawn by views.js
        answer("zCTexture::Load", "", name => textures.of(textOf(name)));
    }

    /// The bars of the screen, made by the code of the program as at the start of a game. OpenGothic draws its own ones; a plugin asks these for
    /// their places. The windows of zCView have to be answered already
    function makeBars() {
        const V = engine.view.functions, screen = u32(engine.view.screen);
        for (const at of [G.game_text, G.pause_screen, ...Array.from({ length: 6 }, (_, i) => G.array_view + i * 4)]) {
            const ptr = union.alloc(engine.view.size);
            union.call(V.create, ptr);
            u32(gamePtr + at, ptr);
            union.call(V.insertItem, screen, ptr, 0);
        }
        // the window of the start screen, where the plugins write their version: it is over when they run, nothing shows it
        const start = union.alloc(engine.view.size);
        union.call(V.create, start);
        u32(gameMan + fields.CGameManager.initScreen, start);
        u32(gameMan + fields.CGameManager.vidScreen, screen);
        const create = functions["oCViewStatusBar::oCViewStatusBar"][0][0], init = functions["oCViewStatusBar::Init"][0][0], ONE = 0x3F800000;
        for (const [bar, x, y] of [["hpBar", 100, 7800], ["manaBar", 6700, 7800], ["swimBar", 3400, 7800], ["focusBar", 3400, 100]]) {
            const ptr = union.alloc(0x200);
            union.call(create, ptr);
            union.call(init, ptr, x, y, ONE);
            u32(gamePtr + G[bar], ptr);
        }
    }

    const loaded = new Map(), pictures = new Map();          // NAME -> address and back
    const textures = {
        of(name) {
            const t = name.trim().toUpperCase();
            if (!loaded.has(t)) { const p = make("zCTexture", 0x100); makeText(p + N.objectName, t); loaded.set(t, p); pictures.set(p, t); }
            return loaded.get(t);
        },
        name: at => pictures.get(at) || ""
    };

    const faces = new Map(), faceNames = new Map();
    const fonts = {
        of(name) {
            if (!faces.has(name)) {
                const p = union.alloc(0x1200);
                // without the texts of the engine (a program that has none) the windows go on without the object
                try { makeText(p, name); } catch (e) { return 0; }
                u32(p + 0x14, 18);
                faces.set(name, p);
                faceNames.set(p, name);
            }
            return faces.get(name);
        },
        name: at => faceNames.get(at) || ""
    };

    const bits = new DataView(new ArrayBuffer(4));
    const toFloat = v => { bits.setUint32(0, v); return bits.getFloat32(0); };

    return {
        messageInUse: (p, on) => { if (on) inUse.add(p); else inUse.delete(p); },
        /// oCNpc::Equip(item) of the original for a plugin that calls it itself: the character uses the item as from its bag (an armor or
        /// a weapon is put on, or taken off when it is on)
        /// The original takes the item off when it is active and puts it on when it is not. The flag is what the plugin sees: when the
        /// game has already done what the plugin wants (OpenGothic has put the armor on in AI_EquipArmor), nothing is done again
        equip(self, item) {
            const c = character(self), i = items.get(item);
            if (c === undefined || i === undefined || !c.useItem) return 0;
            const active = (u32(item + I.flags) & ITEM_ACTIVE) !== 0, on = wears(c, i.instance);
            if (c.isPlayer === true && equips < 20) { ++equips; log(`oCNpc::Equip by a plugin for the hero: ${i.instance}, active for the plugin: ${active ? "yes" : "no"}, worn: ${on ? "yes" : "no"}: ${on !== active ? "nothing to do" : active ? "taken off" : "put on"}`); }
            if (on !== active) return 0;
            ++acts;
            c.useItem(i.instance);
            return 0;
        },
        /// the item is worn or a spell is ready (ITEM_ACTIVE), as the plugin has left it
        isActive: item => item !== 0 && (u32(item + I.flags) & ITEM_ACTIVE) !== 0,
        /// the character (or its address) wears the item: its armor, its weapon or its bow
        /// the hero uses a mob (a table of alchemy...)
        heroUsesMob: () => usesMob(game.player),
        wears: (who, instance) => wears(typeof who === "number" ? character(who) : who, instance),
        ITM_CAT_ARMOR,
        /// for lib/remembered.js: a new character of the plugin without anyone, 0: it has no class of its own
        newborn: () => born(), everyone: () => [...who], isPainted: ptr => paintedAt.has(ptr), objectOf: c => people.get(c.serial === undefined ? c.id : c.serial),
        define, answer, countFrame, settings: settingsOf, textures, fonts, makeBars, refresh, animated: (ptrs, fn) => animated(ptrs, fn), playing: ptr => playing(ptr), begun: () => begun, speedOf: self => speedOf(self),
        /// the hooks have stopped: the normal speed for everybody
        normalSpeeds() { for (const ptr of speeds.keys()) { const c = who.get(ptr); try { if (c !== undefined && c.valid !== false) c.setModelSpeed(1); } catch (e) { } } speeds.clear(); },
        blowOf: (self, kind) => blowOf(self, kind),
        /// oCNpc::fallDownHeight and fallDownDamage: the height (cm) that a character falls without harm, and the damage of a metre more
        fallsFrom(ptr, height, damage) { if (N.fallDownHeight === undefined) return; const s = shadowOf(ptr); putFloat(ptr, s, N.fallDownHeight, height); put(ptr, s, N.fallDownDamage, damage); },
        posting: (ptr, list, fn) => { const outer = posts; posts = { ptr, list }; try { return fn(); } finally { posts = outer; } },
        /// A hook of the thing in the hands of a character (oCNpc::EV_InsertInteractItem...). The game has that thing, the field of the engine is
        /// empty. `ran()`: the hook has called the original. If not, the game does the work after it: the bags are as they were before
        holding(ptr, fn, ran) {
            const outer = held, mine = held = { moved: [], placed: [] };
            u32(ptr + N.interactItem, 0);
            try { return fn(); } finally {
                held = outer;
                u32(ptr + N.interactItem, 0);
                if (ran()) for (const place of mine.placed) place();
                else for (const [c, instance, n] of mine.moved.reverse()) if (n > 0) c.removeItem(instance, n); else c.addItem(instance, -n);
                bagAt = -1; bagStamp = undefined;
            }
        },
        wornMelee: self => wornMelee(self), wornRanged: self => wornRanged(self),
        /// a hook runs for its numbers alone, after the game has done the work: what it begins is left out. `ani`: what the hero played when the
        /// work began, null: what he plays now
        byGame(ani, fn) {
            const before = [onlyCounts, plays, inMessage, begun];
            onlyCounts = inMessage = true; plays = ani;
            try { return fn(); } finally { [onlyCounts, plays, inMessage, begun] = before; }
        },
        atWork: fn => { const outer = atWork; atWork = true; try { return fn(); } finally { atWork = outer; } },
        inMessage: fn => { const outer = inMessage; inMessage = true; try { return fn(); } finally { inMessage = outer; } }, trafo: N.trafoObjToWorld,
        /// the item as it was made, for another thing of the same kind: the fields that the class of a plugin adds after the ones of the
        /// engine (New Balance: this arrow has exploded already)
        freshItem(item) {
            if (!ownFields.has(item)) {
                let end = I.size;
                try { end = Math.min(I.size + 0x1000, u32(union.call(u32(u32(item)), item) + fields.zCClassDef.classSize)); } catch (e) { }
                ownFields.set(item, Array.from({ length: Math.max(0, end - I.size) >> 2 }, (_, i) => u32(item + I.size + i * 4)));
            } else ownFields.get(item).forEach((v, i) => u32(item + I.size + i * 4, v));
        },
        /// how high the character is, in cm
        heightOf(ptr) { const c = who.get(ptr), b = c === undefined ? null : bodyOf(ptr, c); return b === null ? 180 : b.height; },
        /// a vob of a plugin is in the world of the game
        intoWorld: vob => u32(vob + N.homeWorld, worldPtr),
        /// the characters in a box of the world {lowest, highest}, whole: a plugin looks for them (an explosion, a spell of an area)
        inBox(low, high) {
            const out = [];
            for (const c of [game.player, ...around]) {
                if (!c || c.valid === false || typeof c.x !== "number" || [c.x, c.y, c.z].some((v, i) => v + (i === 1 ? 180 : 40) < low[i] || v - (i === 1 ? 0 : 40) > high[i])) continue;
                const p = npcObject(c);
                if (out.includes(p)) continue;
                paint(c, true);
                collectLater.add(p);
                if (out.push(p) >= 64) break;
            }
            return out;
        },
        /// oCNpc::vobList of the character: the others not farther than `far` cm, whole when `deep`, the `most` nearest ones: their addresses
        listAround: (self, far, deep = false, most = 64) => listAround(self, far, deep, most),
        /// the character of the number that the game gives (-2: the hero)
        byNumber: id => id === 0 ? undefined : id === HERO_ID ? game.player || undefined : [...around].find(c => c.id === id && c.valid !== false),
        /// the function of the scripts for a state of an item, C_ITEM.on_state
        usesFunction(item, state, index) { put(item, shadowOf(item), I.onState + (state & 3) * 4, index | 0); },
        numberOf: c => c === undefined || c === null ? 0 : c.isPlayer === true ? HERO_ID : c.id | 0, ctrlOf: ptr => u32(ptr + N.anictrl), humanOf: ptr => u32(ptr + N.human_ai), statesOf: ptr => N.state === undefined ? 0 : ptr + N.state, frameOf, paint, fight: (ptr, c) => fightOf(ptr, c, 100), chanceOf: (ptr, talent) => (chances.get(ptr) || [])[talent], npcObject, itemObject, weaponOf, munitionOf, reachOf, hit: b => { const before = blow; blow = b; return before; }, tell: (name, ...args) => script(name, ...args),
        /// An attribute that a plugin has written into the character itself: the game gets it at the end of the hook, and until then the plugin has
        /// to read its own number (New Balance counts the damage of a hit from the health after it). undefined: it has changed nothing
        changedAttribute(ptr, id) { const before = written.get(ptr); if (before === undefined || !(id < before.length)) return undefined; const now = union.i32(ptr + N.attribute + id * 4); return now === before[id] ? undefined : now; },
        /// oCNpc::damage, the damages of its own that the original has in a character. Without a weapon they are the list of the hit too, and the hook of
        /// the hit counts them once more for some guilds (New Balance, GetDamageByIndex). With a weapon the list of the game has them already
        ownDamage(ptr, list) { if (N.damage !== undefined) list.forEach((v, i) => u32(ptr + N.damage + i * 4, v >>> 0)); },
        /// the health and the protection that the plugin has now, and a blow that takes the health: without a hook of a plugin for it
        cry, healthOf: ptr => union.i32(ptr + N.attribute), protectionOf: (ptr, i) => N.protection === undefined ? 0 : u32(ptr + N.protection + i * 4) | 0,
        takeHealth(ptr, value, spares, by) { const left = Math.max(spares ? 1 : 0, union.i32(ptr + N.attribute) - value); u32(ptr + N.attribute, left); if (left <= 0) fall(ptr, true, by); }, collectOf: ptr => { settle(ptr); collect(ptr); }, settleAll, fall,
        /// the game knocks this character out now for a plugin: its places do not ask the hooks again
        inFocus,
        isFalling: c => falling !== null && sameOne(falling, c),
        /// the whole character again, also in a frame where it was painted: what the game has just done (a place of the hooks)
        repaint: (c, deep) => { const ptr = npcObject(c); paintedAt.delete(ptr); return paint(c, deep); },
        /// before and after a function of the scripts that a plugin calls: the game is right in both directions
        collectAll: () => { for (const p of collectLater) { settle(p); collect(p); } },
        again: () => { bagAt = -1; for (const p of collectLater) { const c = who.get(p); if (c !== undefined && c.valid !== false) paint(c, true); } },
        later: ptr => collectLater.add(ptr),
        /// a plugin has another factory now: true when the characters have to be made again
        renewed: () => { const now = madeBy(), other = now !== lastMade; lastMade = now; return other; }, acts: () => acts, posted: () => posted, lastFrame: () => lastDt, modelOf: ptr => modelAt(ptr),
        /// the characters that the plugins have whole in this frame, the hero first: [address]
        inFrame: () => [...collectLater],
        /// does this character attack the hero now (the nearest few)
        fights: ptr => { const c = who.get(ptr); return c !== undefined && fighters.includes(c); },
        character, hasHero: () => heroPtr !== 0, gamePtr: () => gamePtr,
        /// for the log: what the plugins take for a game that stands still
        gameState: () => `singleStep ${u32(gamePtr + G.singleStep)}, game_testmode ${u32(gamePtr + G.game_testmode)}`,
        infoPtr: () => infoPtr, player: () => game.player || null,
        /// the objects of the engine that a hook gets as `this`: the game, its manager, the manager of the savegames, the dialog, the
        /// window of its choices, the documents (0 when there is none yet)
        engineObject(name) {
            if (name === "game") return gamePtr;
            if (name === "gameManager") return gameMan;
            if (name === "savegameManager") return gameMan === 0 ? 0 : u32(gameMan + fields.CGameManager.savegameManager);
            if (name === "infoManager") return infoPtr;
            if (name === "dialogChoice") return infoPtr === 0 ? 0 : u32(infoPtr + fields.oCInformationManager.DlgChoice);
            if (name === "documentManager") { if (docs === 0) docs = union.alloc(0x40); return docs; }
            if (name === "spawnManager") return spawnManager();
            return 0;
        },
        /// While a world is loaded there are no frames, and a character changes from one call to the next
        next() { ++frameNo; collectLater.clear(); },
        /// Another world: what was around is gone. The characters stay that are there (`there`), the scripts have worked with them already
        leave(there) {
            speeds.clear();                                  // the characters of the game may be new objects with the normal speed
            mobs.clear(); around = []; fighters = []; next = 0; since = EVERY; heroPtr = focused = focusedNpc = 0; bagAt = -1; bagItems = []; bagStamp = undefined; collectLater.clear();
            if (!there) return;
            for (const [key, ptr] of [...people]) {
                const c = who.get(ptr);
                if (c !== undefined && c.valid !== false && (c.serial === undefined ? c.id : c.serial) === key) continue;
                people.delete(key);
                unbind(ptr);
                for (const m of [who, written, paintedAt, shadows, fights, chances]) m.delete(ptr);
                unfollow(ptr);
                for (const at of [N.anictrl, N.human_ai]) union.free(u32(ptr + at));
            }
        },
        /// all of them are made again
        forget() { for (const ptr of [...bound.keys()]) unbind(ptr); people.clear(); who.clear(); speeds.clear(); written.clear(); fights.clear(); chances.clear(); paintedAt.clear(); for (const p of [...vars.keys()]) unfollow(p); mobs.clear(); around = []; fighters = []; next = 0; since = EVERY; heroPtr = focused = focusedNpc = 0; bagAt = -1; bagItems = []; bagStamp = undefined; collectLater.clear(); }
    };
}

exports.createObjects = createObjects;
