// The quick wheel: nine things of the bag in a circle on the screen, with a button of its own. The player chooses them himself. A tap uses a thing as the
// bag does: it is drunk, eaten, read, put on, and a spell comes into the hand. It needs no plugin, so it is there in every game with this mod.
"use strict";

const compact = s => String(s || "").replace(/\s+/g, " ").trim();
const PLACES = 9;
const FONT = "FONT_OLD_20_WHITE.TGA", WHITE = 0xFFFFFFFF, GOLD = 0xFFFFD070, GREY = 0xFF909090, DARK = 0xB0000000, LIT = 0xD0504020;
const SLOT = "INV_SLOT.TGA", SLOT_LIT = "INV_SLOT_HIGHLIGHTED.TGA", SLOT_WORN = "INV_SLOT_EQUIPPED.TGA", PLATE = "DLG_CONVERSATION.TGA";
const EVERY = 400;                      // ms between two looks into the bag while the wheel is open
const AGAIN = 150, TIMES = 6;           // ms: the hero has to stand for a potion, so one that he did not take is tried again
// 8192 is the shorter side of the screen; a screen that lies has more room at the sides
const RADIUS = 3050, WIDE = 3700, SIZE = 1660, MIDDLE = [2300, 760];
const COLUMNS = 6, ROWS = 3, CELL = 1700, BAR = 760, GAP = 60;

// of the scripts: MAINFLAG and FLAGS of an item
const NF = 1 << 1, FF = 1 << 2, MUNITION = 1 << 3, ARMOR = 1 << 4, FOOD = 1 << 5, POTION = 1 << 7, RUNE = 1 << 9;
const RING = 1 << 11, SHIELD = 1 << 18, AMULET = 1 << 22, BELT = 1 << 24, TORCH = 1 << 28;
const SPELLS = 8;                       // how many spells the hero can have ready

const TEXTS = {
    pl: { button: "KOŁO", change: "ZMIEŃ", done: "GOTOWE", pick: "Wybierz miejsce", empty: "Najpierw wybierz rzecz.", none: "Nie masz już: ", worn: "Już założone: ", notNow: "Teraz nie można.",
        full: "Wszystkie miejsca na czary są zajęte.", nothing: "Nie masz nic, czego można użyć.", back: "WRÓĆ", remove: "USUŃ",
        potions: "MIKSTURY", food: "JEDZENIE", magic: "MAGIA", weapons: "BROŃ", clothes: "STRÓJ", others: "INNE" },
    en: { button: "WHEEL", change: "CHANGE", done: "DONE", pick: "Choose a place", empty: "Choose a thing first.", none: "You have no more: ", worn: "Worn already: ", notNow: "Not possible now.",
        full: "All the places for spells are taken.", nothing: "You have nothing that can be used.", back: "BACK", remove: "REMOVE",
        potions: "POTIONS", food: "FOOD", magic: "MAGIC", weapons: "WEAPONS", clothes: "CLOTHES", others: "OTHERS" }
};

const isWorn = i => (i.category & (NF | FF | ARMOR)) !== 0 || (i.flags & (RING | SHIELD | AMULET | BELT)) !== 0;
const isSpell = i => (i.category & RUNE) !== 0;
/// the bag has also things that do nothing: ore, keys, arrows
const isUseful = i => !i.gold && (i.category & MUNITION) === 0 && (isWorn(i) || isSpell(i) || !!i.useFunction || (i.flags & TORCH) !== 0);
const kindOf = i => (i.flags & (RING | AMULET | BELT)) !== 0 || (i.category & ARMOR) !== 0 ? "clothes" : isSpell(i) ? "magic" : (i.category & (NF | FF)) !== 0 || (i.flags & SHIELD) !== 0 ? "weapons" :
    (i.category & POTION) !== 0 ? "potions" : (i.category & FOOD) !== 0 ? "food" : "others";
const KINDS = ["potions", "food", "magic", "weapons", "clothes", "others"];

// What JavaScript cannot ask: how a thing looks in the bag, and that a spell comes into the hand (lib/autorun.js puts the functions into the scripts)
const LOOK = "UNION_ITEM_LOOK", READY = "UNION_READY_SPELL";
const LOOK_FIELDS = ["MATERIAL", "INV_ROTX", "INV_ROTY", "INV_ROTZ"];
function wheelScript(sc) {
    const all = names => names.every(n => sc.find(n) !== null), out = [];
    if (!all(["C_ITEM", "HERO", "ITEM", "NPC_GETINVITEM"])) return "";
    if (sc.find(LOOK) === null && all(["CONCATSTRINGS", "INTTOSTRING", "C_ITEM.VISUAL", ...LOOK_FIELDS.map(f => `C_ITEM.${f}`)])) {
        const numbers = LOOK_FIELDS.map(f => `IntToString(item.${f})`), two = (a, b) => `ConcatStrings(${a}, ConcatStrings("|", ${b}))`;
        out.push(`func string ${LOOK}(var int instance) { if (Npc_GetInvItem(hero, instance) == -1) { return ""; }; return ${two(two(numbers[0], numbers[1]), two(two(numbers[2], numbers[3]), "item.visual"))}; };`);
    }
    if (sc.find(READY) === null && all(["AI_READYSPELL", "C_ITEM.SPELL"]))
        out.push(`func int ${READY}(var int instance) { if (Npc_GetInvItem(hero, instance) == -1) { return 0; }; AI_ReadySpell(hero, item.spell, 1); return 1; };`);
    return out.join("\n");
}

/// `keep`: {get(): the names of the instances in their places, set(list)}; `bag()`: focus.items(true); `call(name, index)`: a function of the scripts, undefined without it;
/// `indexOf(instance)`: the number of the instance or null; `wanted()`: the player has turned the wheel on
function createWheel({ screen, hero, bag, call, indexOf, keep, wanted, say, language, log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    const looks = new Map();
    let open = false, mode = "use", at = 0, kind = "", page = 0, things = [], since = Infinity, shape = [], began = false, down = "", over = "", trying = null, told = 0, here = false;

    const note = text => { if (told < 40) { ++told; log(`[wheel] ${text}`); } };
    /// [{item, name}] or null, always nine
    const places = () => { const all = keep.get(); return Array.from({ length: PLACES }, (_, i) => Array.isArray(all) && all[i] ? all[i] : null); };
    const ready = h => h !== null && h.valid !== false && !h.dead && !h.unconscious && !h.talking;
    function busy(h) {
        const s = h.compatibilityState;
        return !!h.casting || !!s && (s.swimming || s.diving || !!s.mob);
    }
    const find = item => things.find(i => i.instance.toUpperCase() === item);
    function look() { since = 0; things = bag() || []; }
    const nameOf = i => compact(i.description) || compact(i.name) || i.instance;

    /// the picture of a thing as the bag shows it, null: this app or these scripts do not have it
    function lookOf(i) {
        const key = i.instance.toUpperCase();
        if (screen.models !== true) return null;
        if (!looks.has(key)) {
            const index = indexOf(key), line = index === null ? undefined : call(LOOK, index);
            if (line === undefined || line === null) return null;           // the scripts are not there yet, or they have no such function
            const [material, rotX, rotY, rotZ, ...visual] = String(line).split("|"), model = visual.join("|");
            looks.set(key, model ? { model, category: i.category, flags: i.flags, material: Number(material) | 0, rotX: Number(rotX) | 0, rotY: Number(rotY) | 0, rotZ: Number(rotZ) | 0 } : null);
        }
        return looks.get(key);
    }

    function close() { const was = open; open = false; mode = "use"; shape = []; began = false; down = over = ""; return was; }

    // --- what a tap does

    function spell(i) {
        if (!i.equipped) {
            hero().useItem(i.instance);             // the game says it when the hero cannot use it
            look();
            const now = find(i.instance.toUpperCase());
            if (now === undefined || !now.equipped) { if (things.filter(x => isSpell(x) && x.equipped).length >= SPELLS) say(t("full")); return; }
        }
        const index = indexOf(i.instance.toUpperCase());
        const r = index === null ? undefined : call(READY, index);
        note(`the spell ${i.instance}: ${r === 1 ? "into the hand" : "only among the ready ones, the scripts have no function for it"}`);
    }

    function use(place) {
        const h = hero(), kept = places()[place];
        if (kept === null) return;
        look();
        const i = find(kept.item);
        if (i === undefined) { say(t("none") + kept.name); return; }
        if (!ready(h) || busy(h)) { say(t("notNow")); return; }
        close();
        if (isSpell(i)) { spell(i); return; }
        if (isWorn(i)) { if (i.equipped) say(t("worn") + nameOf(i)); else h.useItem(i.instance); return; }
        trying = { instance: i.instance, count: h.itemCount(i.instance), left: TIMES, wait: 0, scripts: !!i.useFunction };
        take();
    }
    /// what he plays is of standing (BS_STAND); an older app does not say it
    const stands = h => typeof h.animation !== "function" || h.animation().every(l => (l[3] & 31) === 0);
    /// The hero stands still for a potion: when he ran, the game only stops him, and the thing is used a moment later. `used` tells that it was. The
    /// game has taken one from a hero that stood, whatever it says: it is never asked twice then
    function take() {
        const h = hero(), x = trying;
        if (!ready(h) || busy(h) || h.itemCount(x.instance) !== x.count) { trying = null; return; }
        x.wait = 0; --x.left;
        const still = stands(h);
        if (!still && x.left < TIMES - 1 && x.left > 0) return;
        const taken = h.useItem(x.instance);
        if (trying !== x) { note(`${x.instance} is used`); return; }
        if (taken && x.scripts && !still && x.left > 0) return;
        trying = null;
        if (!taken || x.scripts && !still) say(t("notNow"));
    }

    /// a thing comes into a place; one that is in another place goes from there, the two change
    function put(place, i) {
        const all = places(), item = i.instance.toUpperCase(), before = all.findIndex(p => p !== null && p.item === item);
        if (before >= 0) all[before] = all[place];
        all[place] = { item, name: nameOf(i) };
        keep.set(all);
    }
    const tabs = () => KINDS.filter(k => things.some(i => isUseful(i) && kindOf(i) === k));
    function pick(place) {
        look();
        const all = tabs();
        if (all.length === 0) { say(t("nothing")); return; }
        mode = "pick"; at = place;
        const kept = places()[place], now = kept === null ? undefined : find(kept.item), first = now === undefined ? kind : kindOf(now);
        if (!all.includes(kind = first)) kind = all[0];
        page = 0;
    }
    function act(id) {
        const [what, n] = id.split(" ");
        if (what === "place") { if (mode === "edit" || places()[n] === null) pick(Number(n)); else use(Number(n)); }
        else if (what === "middle") mode = mode === "edit" ? "use" : "edit";
        else if (what === "tab") { kind = n; page = 0; }
        else if (what === "page") page += Number(n);
        else if (what === "thing") { const i = find(n); if (i !== undefined) put(at, i); mode = places().every(p => p !== null) ? "use" : mode === "pick" ? "edit" : mode; }
        else if (what === "remove") { const all = places(); all[at] = null; keep.set(all); mode = "edit"; }
        else if (what === "back") mode = "edit";
    }

    // --- the picture. x and y of the elements are in parts of the shorter side of the screen, from the middle of it

    function draw() {
        const size = screen.size(), side = Math.min(size.width, size.height), kx = side / size.width, ky = side / size.height;
        const out = [], models = [];
        shape = [];
        const X = x => 4096 + x * kx, Y = y => 4096 + y * ky;
        const has = name => screen.hasImage(name);
        const area = (id, x, y, w, h) => shape.push({ id, x: X(x), y: Y(y), w: w * kx, h: h * ky });
        const image = (name, x, y, w, h, color) => out.push({ image: name, x: X(x), y: Y(y), width: w * kx, height: h * ky, color });
        const fill = (x, y, w, h, color) => out.push({ fill: true, x: X(x), y: Y(y), width: w * kx, height: h * ky, color });
        /// one line in the middle of a box, as small as it has to be. textSize is in parts of the whole screen
        function line(text, x, y, w, h, color) {
            const s = screen.textSize(text, FONT), scale = Math.min(h * ky / Math.max(1, s.height), w * kx / Math.max(1, s.width));
            out.push({ text, font: FONT, x: X(x) + (w * kx - s.width * scale) / 2, y: Y(y) + (h * ky - s.height * scale) / 2, scale, color });
        }
        /// a name in at most `count` lines
        function words(text, count, x, y, w, h, color) {
            const all = text.split(" "), lines = [], most = Math.max(8, Math.ceil(text.length / count) + 2);
            for (const word of all) { const last = lines.length - 1; if (last >= 0 && (lines[last].length + word.length < most || lines.length === count)) lines[last] += ` ${word}`; else lines.push(word); }
            const high = Math.min(h / lines.length, 380);
            lines.forEach((l, i) => line(l, x, y + (h - high * lines.length) / 2 + i * high, w, high, color));
        }
        function plate(id, text, x, y, w, h, color) {
            if (has(PLATE)) image(PLATE, x, y, w, h, down === id ? WHITE : 0xD0FFFFFF); else fill(x, y, w, h, down === id ? LIT : DARK);
            line(text, x + 100, y + h * 0.22, w - 200, h * 0.56, color);
            area(id, x, y, w, h);
        }
        function thing(id, x, y, s, i, name) {
            const lit = over === id;
            fill(x, y, s, s, lit ? LIT : DARK);
            if (i !== undefined && i.equipped && has(SLOT_WORN)) image(SLOT_WORN, x, y, s, s, WHITE);
            else if (has(SLOT)) image(SLOT, x, y, s, s, WHITE);
            if (lit && has(SLOT_LIT)) image(SLOT_LIT, x, y, s, s, WHITE);
            area(id, x, y, s, s);
            if (name === "") return;
            // the scrolls look all the same: the name is there with the picture too
            const picture = i === undefined ? null : lookOf(i), color = i === undefined ? GREY : i.equipped ? GOLD : WHITE, top = picture === null ? 0.12 : 0.55;
            if (picture !== null) models.push({ ...picture, x: X(x + s * 0.08), y: Y(y + s * 0.05), width: s * 0.84 * kx, height: s * 0.5 * ky });
            words(i !== undefined && i.count === 1 ? name : `${name} x${i === undefined ? 0 : i.count}`, picture === null ? 3 : 2, x + s * 0.06, y + s * top, s * 0.88, s * (0.95 - top), color);
        }

        if (mode === "pick") {
            const all = tabs(), list = things.filter(i => isUseful(i) && kindOf(i) === kind), last = Math.max(0, Math.ceil(list.length / (COLUMNS * ROWS)) - 1);
            page = Math.max(0, Math.min(last, page));
            // the window is wider than the shorter side: a screen of a phone lies
            const fit = Math.min(1, size.width / side * 8000 / (COLUMNS * CELL)), cell = CELL * fit, w = COLUMNS * cell, h = ROWS * cell + 2 * (BAR + GAP), x = -w / 2, y = -h / 2, wide = w / KINDS.length;
            fill(x - 150, y - 150, w + 300, h + 300, 0xC0000000);
            all.forEach((k, i) => plate(`tab ${k}`, t(k), x + i * wide, y, wide - GAP, BAR, k === kind ? GOLD : WHITE));
            const top = y + BAR + GAP, on = places().filter(p => p !== null).map(p => p.item);
            list.slice(page * COLUMNS * ROWS, (page + 1) * COLUMNS * ROWS).forEach((i, n) => {
                const cx = x + n % COLUMNS * cell, cy = top + Math.floor(n / COLUMNS) * cell;
                thing(`thing ${i.instance.toUpperCase()}`, cx, cy, cell - GAP, i, nameOf(i));
                if (on.includes(i.instance.toUpperCase())) fill(cx + 60, cy + 60, 160, 160, GOLD);
            });
            const low = top + ROWS * cell, s = w / 5;
            plate("back", t("back"), x, low + GAP, s - GAP, BAR, WHITE);
            if (places()[at] !== null) plate("remove", t("remove"), x + s, low + GAP, s - GAP, BAR, WHITE);
            if (page > 0) plate("page -1", "<", x + 2 * s, low + GAP, s - GAP, BAR, WHITE);
            if (last > 0) line(`${page + 1} / ${last + 1}`, x + 3 * s, low + GAP + BAR * 0.22, s - GAP, BAR * 0.56, GREY);
            if (page < last) plate("page 1", ">", x + 4 * s, low + GAP, s - GAP, BAR, WHITE);
        } else {
            const all = places(), across = Math.max(RADIUS, Math.min(WIDE, size.width / side * 4096 - SIZE / 2 - 200));
            all.forEach((p, n) => {
                const a = 2 * Math.PI * n / PLACES - Math.PI / 2, x = Math.cos(a) * across - SIZE / 2, y = Math.sin(a) * RADIUS - SIZE / 2;
                if (p === null) { thing(`place ${n}`, x, y, SIZE, undefined, ""); line("+", x, y + SIZE * 0.25, SIZE, SIZE * 0.5, GREY); }
                else thing(`place ${n}`, x, y, SIZE, find(p.item), p.name);
            });
            const [w, h] = MIDDLE, on = over.startsWith("place ") ? all[over.slice(6)] : null;
            const text = on !== null && on !== undefined ? on.name : mode === "edit" ? t("pick") : "";
            if (text !== "") words(text, 2, -w / 2 - 200, -h / 2 - 900, w + 400, 800, on ? GOLD : WHITE);
            plate("middle", t(mode === "edit" ? "done" : "change"), -w / 2, -h / 2, w, h, mode === "edit" ? GOLD : WHITE);
        }
        return [...out, ...models];
    }
    const under = (x, y) => { const s = shape.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); return s === undefined ? "" : s.id; };

    return {
        /// `free`: a world is there, the game goes on, and no other window has the screen
        tick(dt, free) {
            here = free;
            if (!free || !wanted()) { close(); trying = null; return []; }
            if (trying !== null && (trying.wait += dt) >= AGAIN) take();
            if (!open) return [];
            if (!ready(hero())) { close(); return []; }
            since += dt;
            if (since >= EVERY) look();
            return draw();
        },
        /// `still`: the game stands and the editor of the buttons may be open
        buttons: still => wanted() && (still || here && ready(hero())) ? [{ slot: 6, id: "wheel", text: t("button"), on: open }] : [],
        press() { if (open) close(); else { close(); open = true; since = Infinity; } },
        isOpen: () => open,
        close,
        /// the scripts have used a thing of the hero (the event "player:use")
        used() { trying = null; },
        /// another world, another game: the numbers of the instances may be other ones
        newGame() { close(); trying = null; looks.clear(); things = []; since = Infinity; },
        /// On the wheel the finger may go on to another place before it comes up, in the bag it stays where it came down. Beside of them closes the window
        touch({ x, y, phase }) {
            if (!open) return;
            const id = under(x, y);
            if (phase === "down") { began = true; down = over = id; return; }
            if (!began) return;                     // the finger that has opened the wheel
            const wheel = down.startsWith("place ") && id.startsWith("place ");
            if (wheel) down = id;
            over = id === down ? id : "";
            if (phase !== "up") return;
            const from = down;
            began = false; down = over = "";
            if (id === "" && from === "") { if (mode === "pick") mode = "edit"; else close(); }
            else if (id !== "" && id === from) act(id);
        }
    };
}

module.exports = { createWheel, wheelScript, PLACES };
