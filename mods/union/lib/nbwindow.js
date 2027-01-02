// The window "NB": what New Balance has behind the keys of a keyboard, in one place for a finger, behind one button. It opens with a big tile
// for each part, a tap on one opens it, the arrow in its head leads back: how the hero fights with his weapon, the kinds of arrows and bolts, the
// potions of the bag, whether calm creatures come into the focus in a fight, the tools of the bag, and the windows of the plugin: the recipes, the gifts
// of the gods, the wisp of the amulet (a tap calls it or sends it away), SnC, the shapes of a druid. Six tiles are one page, an arrow beside the window (or a finger that wipes) leads to the next one. A part
// is there only when the scripts have it; with none of them there is no button either.
// The orders for the summoned creatures are wanted fast in a fight: they have a button of their own that opens them at once, while there are creatures.
"use strict";

const { isUseful, kindOf } = require("./wheel.js");
const { ready, busy } = require("./itemuse.js");
const { iconOf } = require("./nbicons.js");

const FONT = "FONT_OLD_20_WHITE.TGA", WHITE = 0xFFFFFFFF, SOFT = 0xFFC8CCD4, GREY = 0xFF7C828E, GOLD = 0xFFFFD070, INK = 0xFF14161B, GREEN = 0xFF5FC777, OFF = 0xFF1B1E24, DEAD = 0xFF4C515B, RED = 0xFFD9534F;
const SHADE = 0x80000000, BACK = 0xF014161B, CARD = 0xFF262A33, LIT = 0xFF3A4050, TRACK = 0xFF101216;
const ACCENTS = { snc: 0xFFB58CFF, ammo: 0xFFFFB454, summons: 0xFF6FD3A0, focus: 0xFF6FB7FF, potions: 0xFFFF7A85, druid: 0xFF9BD45A, weapon: 0xFFFF9166, tools: 0xFFE8C96A, recipes: 0xFF5FCFD0, gods: 0xFFF3E3A0, wisp: 0xFF8FD8FF };
const EVERY = 300;                      // ms between two looks into the bag and at the creatures while the window is open
const SHAPES = ["RABBIT", "KEILER", "DRAGONSNAPPER", "FIREWARAN", "SPIDER", "GOBLIN_SHAMAN", "HARPIE", "DRAKE", "SKELETON"];      // RX_STR_DRUID_*_TITLE, from the number 1 on, and the names of their icons (lib/nbicons.js)
const SHAPE = "RX_DRUID_CURRENTTRFINDEX", KNOWN = "RX_DRUID_TRF_", WAY = "RX_ISDRUIDWAY", SET_SHAPE = "UNION_DRUID_SHAPE";
// the shorter side of the screen is 8192 when the window has its normal size
const MOST = 12800, HIGH = 7300, HEAD = 860, GAP = 90, ROUND = 170, STRIP = 15;
const TILES = 6, BESIDE = 1060, WIPE = 900;     // tiles on a page; the room for an arrow beside the window; how far a finger goes to the side for another page

const TEXTS = {
    pl: {
        title: "NEW BALANCE", button: "STWORY", snc: "SnC", arrows: "STRZAŁY", bolts: "BEŁTY", ammo: "AMUNICJA", summons: "PRZYWOŁAŃCY", focus: "CELOWANIE", potions: "MIKSTURY", druid: "DRUID",
        weapon: "STYL WALKI", tools: "NARZĘDZIA", recipes: "PRZEPISY", gods: "DARY BOGÓW", wisp: "OGNIK", wispOn: "przywołany", wispOff: "dotknij, żeby przywołać", wispTalk: "POROZMAWIAJ", wispAway: "ODEŚLIJ", wispPlants: "Rośliny", wispRare: "Rzadkie rośliny", wispPlates: "Tabliczki", wispLooks: "Ognik liczy, co zostało w lokacji...", wispShows: "Dotknij, a Ognik pokaże losową z tej lokacji.", wispLearn: "Naucz Ognika pokazywania w rozmowie z nim: za część otchłani od Ahirona albo za 10000 złota.",
        wispKinds: ["Smoczy korzeń", "Goblinie jagody", "Szczaw królewski", "Ziele trolla", "Słoneczny aloes", "Tabliczka"],
        styles: ["NOWICJUSZ", "WPRAWNY", "EKSPERT", "MISTRZ"], own: "PODSTAWOWY", noWeapon: "Załóż broń białą.", noWeaponHint: "Dwie bronie naraz i broń orków nie mają stylów.", needs: "od ", unlearned: "jeszcze nienauczony", ready: "gotowy", used: "używany",
        kinds: { one: "Broń jednoręczna", two: "Broń dwuręczna", shield: "Broń z tarczą", rapier: "Szpada", spear: "Włócznia", staff: "Kostur" },
        toolNames: { torch: "POCHODNIA", lantern: "LATARNIA", sharp: "OSEŁKA", sleep: "ŚPIWÓR", fish: "WĘDKA", raise: "WSKRZESZENIE" }, toolHints: { torch: "zapal albo zgaś", lantern: "przypnij albo zdejmij", sharp: "naostrz broń", sleep: "odpocznij tutaj", fish: "łów ryby nad wodą", raise: "zwłoki na celowniku" }, without: "nie masz", sheathe: "Najpierw schowaj broń.",
        off: { snc: "wyłączony w tej grze", druid: "nie grasz druidem", wisp: "nie masz amuletu" },
        noAmmo: "Załóż łuk albo kuszę.", ammoHint: "Dotknij, żeby zmienić rodzaj.", noSummons: "Nie masz teraz żadnego przywołańca.",
        attack: "ATAK", active: "AKTYWNI", passive: "PASYWNI", teleport: "PRZYWOŁAJ", reset: "ODEŚLIJ", attackHint: "na twój cel", noTarget: "najpierw wybierz cel",
        activeHint: "atakują sami", passiveHint: "czekają na rozkaz", teleportHint: "do ciebie", waitHint: "za ", resetHint: "wszystkich",
        calm: "SPOKOJNE STWORZENIA W WALCE", calmOff: "POMIJAJ", calmOn: "NAMIERZAJ", calmOffHint: "Cel nie przeskakuje na owce, chrząszcze i sojuszników.", calmOnHint: "Możesz namierzyć każdego, także owcę i sojusznika.",
        noPotions: "Nie masz żadnej mikstury.", notNow: "Teraz nie można.", noShapes: "Nie znasz jeszcze żadnej przemiany druida.", shapeHint: "Wybrana przemiana działa z runy druida.", unknownShape: "Tej przemiany jeszcze nie znasz.",
        describe: "OPISY PRZEMIAN",
        shapes: ["nie walczy, przemyka", "prowadzi stado dzików", "szybki, powoduje krwawienie", "zieje ogniem", "trucizna i pajęczyna", "magia i wspinaczka", "bije wielu, leczy się", "bardzo wytrzymały", "walczy bronią, sieje strach"]
    },
    en: {
        title: "NEW BALANCE", button: "SUMMONS", snc: "SnC", arrows: "ARROWS", bolts: "BOLTS", ammo: "AMMUNITION", summons: "SUMMONS", focus: "TARGETING", potions: "POTIONS", druid: "DRUID",
        weapon: "STYLE", tools: "TOOLS", recipes: "RECIPES", gods: "GIFTS OF GODS", wisp: "WISP", wispOn: "called", wispOff: "tap to call it", wispTalk: "TALK", wispAway: "SEND AWAY", wispPlants: "Plants", wispRare: "Rare plants", wispPlates: "Tablets", wispLooks: "The wisp counts what is left here...", wispShows: "Tap, and the wisp shows one of this location.", wispLearn: "Teach the wisp to show them in a talk with it: for the part of the abyss of Ahiron or for 10000 gold.",
        wispKinds: ["Dragonroot", "Goblin berries", "King's sorrel", "Troll herb", "Sun aloe", "Tablet"],
        styles: ["NOVICE", "SKILLED", "EXPERT", "MASTER"], own: "BASIC", noWeapon: "Put on a melee weapon.", noWeaponHint: "Two weapons at once and the ones of orcs have no styles.", needs: "from ", unlearned: "not learned yet", ready: "ready", used: "in use",
        kinds: { one: "One-handed weapon", two: "Two-handed weapon", shield: "Weapon and shield", rapier: "Rapier", spear: "Spear", staff: "Staff" },
        toolNames: { torch: "TORCH", lantern: "LANTERN", sharp: "WHETSTONE", sleep: "SLEEPING BAG", fish: "ROD", raise: "RESURRECTION" }, toolHints: { torch: "light it or put it out", lantern: "put it on or off", sharp: "sharpen the weapon", sleep: "rest here", fish: "fish at the water", raise: "a body in the focus" }, without: "you have none", sheathe: "Put your weapon away first.",
        off: { snc: "off in this game", druid: "you are no druid", wisp: "you have no amulet" },
        noAmmo: "Put on a bow or a crossbow.", ammoHint: "Tap to change the kind.", noSummons: "You have no summoned creature now.",
        attack: "ATTACK", active: "ACTIVE", passive: "PASSIVE", teleport: "CALL", reset: "DISMISS", attackHint: "your target", noTarget: "choose a target first",
        activeHint: "they attack themselves", passiveHint: "they wait for an order", teleportHint: "to you", waitHint: "in ", resetHint: "all of them",
        calm: "CALM CREATURES IN A FIGHT", calmOff: "SKIP", calmOn: "TARGET", calmOffHint: "The focus leaves out sheep, bugs and allies.", calmOnHint: "You can aim at anyone, also a sheep or an ally.",
        noPotions: "You have no potion.", notNow: "Not possible now.", noShapes: "You know no shape of a druid yet.", shapeHint: "The rune of the druid uses the chosen shape.", unknownShape: "You do not know this shape yet.",
        describe: "ABOUT THE SHAPES",
        shapes: ["no fighter, slips by", "leads a herd of boars", "fast, makes bleed", "breathes fire", "poison and webs", "magic and climbing", "hits many, heals itself", "takes a lot of damage", "fights with a weapon, scares"]
    }
};

/// the card of the chosen thing: a little of the color of its part
const tinted = color => [24, 16, 8, 0].reduce((all, at) => { const a = CARD >>> at & 255, b = color >>> at & 255; return all * 256 + Math.round(a + (b - a) * 0.22); }, 0);
const compact = s => String(s || "").replace(/\s+/g, " ").trim();

/// JavaScript cannot write a variable of the scripts (lib/autorun.js puts this into them): the shape of the rune of a druid
function nbScript(sc) {
    return sc.find(SHAPE) === null || sc.find(SET_SHAPE) !== null ? "" : `func void ${SET_SHAPE}(var int n) { ${SHAPE} = n; };`;
}

/// `keys`: lib/hotkeys.js, what the keys of the plugin do; `uses`: lib/itemuse.js; `bag()`: the things of the hero; `variable(name)`: a number of the scripts or null;
/// `text(name)`: a text of them or null; `call(name, ...)`. `calm`: {exists(), get(), set(on)}, the setting of the plugin: calm creatures are left out of the focus;
/// `describe`: opens the window of the plugin about the shapes of a druid, null: it cannot. `factor()`: the size of the window, 1 is the normal one.
/// `tools`: lib/nbtools.js; `recipes`: {exists(), open()}, the window of the plugin; `wisp`: {exists(), can(), on(), call(on), talk(), counts(), names(), learned(), show(type)}, the one of the amulet. `wanted(id)`: the player has the button, "nb" or "summons"
function createNbWindow({ screen, language, hero, keys, uses, bag, variable, text, call, calm, tools, recipes, wisp, describe = null, factor = () => 1, wanted = () => true, say, log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    let open = false, part = "", page = 0, since = Infinity, things = [], creatures = [], shape = [], began = false, down = "", over = "", told = 0, there = false, able = false, exists = false, asked = Infinity, all = [], shown = null, seen = Infinity;
    let tile = 0, pages = 1, direct = false, start = null;         // the page of the tiles; how many pages what is open has; opened by the button of the creatures; where the finger began
    const note = s => { if (told < 40) { ++told; log(`[nb] ${s}`); } };

    const shapes = () => SHAPES.map((name, i) => ({ n: i + 1, name, known: variable(KNOWN + (i + 1)) === 1 }));
    /// the parts that these scripts have: [{id, text, can}]
    const PARTS = [
        ["weapon", () => tools.hasStyles(), () => tools.styles() !== null],
        ["ammo", () => keys.hasAmmo(), () => keys.ammo() !== null],
        ["potions", () => true, () => things.length > 0],
        ["focus", () => calm.exists(), () => true],
        ["tools", () => tools.hasTools(), () => tools.tools(all).some(x => x.can)],
        ["recipes", () => recipes.exists(), () => true],
        ["gods", () => keys.gods.exists(), () => true],
        ["wisp", () => wisp.exists(), () => wisp.on() || wisp.can()],
        ["snc", () => keys.growth.exists(), () => keys.growth.can()],
        ["druid", () => variable(SHAPE) !== null, () => variable(WAY) === 1 || shapes().some(s => s.known)]
    ];
    /// these are windows of the plugin
    const WINDOWS = { snc: () => keys.growth.open(), gods: () => keys.gods.open(), recipes: () => recipes.open() };
    const isOff = p => !p.can && t("off")[p.id] !== undefined;
    /// the ones that are nothing to this hero come last
    function parts() {
        const list = PARTS.filter(([, exists]) => exists()).map(([id, , can]) => ({ id, can: can() }));
        return [...list.filter(p => !isOff(p)), ...list.filter(isOff)];
    }
    /// potions alone are no New Balance: every game has them, and there is the wheel for them
    const isThere = () => PARTS.some(([id, exists]) => id !== "potions" && exists());

    function look() {
        since = 0;
        all = bag() || [];
        things = all.filter(i => isUseful(i) && kindOf(i) === "potions");
        creatures = keys.summons.exist() ? keys.summons.list() : [];
    }
    /// the tiles again; false: they are what is open, or nothing is
    function back() { if (!open || part === "" || direct) return false; part = ""; page = 0; shown = null; return true; }
    /// another page of what is open; false: there is none
    function turn(by) {
        const now = part === "" ? tile : page, next = now + by;
        if (next < 0 || next >= pages) return false;
        if (part === "") tile = next; else page = next;
        return true;
    }
    function close() { const was = open; open = direct = false; shape = []; shown = null; began = false; down = over = ""; return was; }

    function act(id) {
        const at = id.indexOf(" "), what = at < 0 ? id : id.slice(0, at), n = at < 0 ? "" : id.slice(at + 1);
        if (what === "close") close();
        else if (what === "back") back();
        else if (what === "part") {
            if (WINDOWS[n] !== undefined) { close(); WINDOWS[n](); return; }
            // it is there at once: nothing to choose yet
            if (n === "wisp" && !wisp.on()) { close(); wisp.call(true); return; }
            part = n; page = 0;
        }
        else if (what === "page") turn(Number(n));
        else if (what === "style") {
            const a = tools.styles(), s = a === null ? undefined : a.list.find(x => x.n === Number(n));
            if (s === undefined || s.on) return;
            if (!s.can) say(s.need > 0 ? `${t("needs")}${s.need}%` : t("unlearned")); else if (!tools.setStyle(s.n)) say(t("notNow"));
        }
        else if (what === "tool") {
            const x = tools.tools(all).find(k => k.id === n), h = hero();
            if (x === undefined) return;
            if (!x.can) { say(`${t("toolNames")[n]}: ${t("without")}`); return; }
            const why = !ready(h) || busy(h) ? "no" : tools.useTool(n);
            if (why !== "") say(t(why === "weapon" ? "sheathe" : "notNow")); else close();
        }
        else if (what === "ammo") { const a = keys.ammo(), k = a === null ? undefined : a.list.find(x => x.item === n); if (k !== undefined) keys.chooseAmmo(a.kind, k); }
        else if (what === "order") {
            // a blow is seen better without the window
            if (n === "attack" && keys.summons.target() !== null || n === "teleport" && keys.summons.wait() === 0 || n === "reset") close();
            keys.summons.do(n);
        }
        else if (what === "calm") { const on = n === "skip"; calm.set(on); note(`calm creatures in a fight: ${on ? "left out" : "in the focus"}`); }
        else if (what === "potion") {
            const i = things.find(x => x.instance.toUpperCase() === n), h = hero();
            if (i === undefined) return;
            if (!ready(h) || busy(h)) { say(t("notNow")); return; }
            close();
            uses.use(i);
        }
        else if (what === "shape") {
            const s = shapes()[Number(n) - 1];
            if (!s.known) { say(t("unknownShape")); return; }
            call(SET_SHAPE, s.n);
            note(`the shape of the druid: ${s.name}, the scripts have ${variable(SHAPE)}`);
        }
        else if (what === "wisp") {
            if (n === "away") { close(); wisp.call(false); return; }
            const h = hero();
            if (!ready(h) || busy(h)) { say(t("notNow")); return; }
            if (n === "talk") { const why = wisp.talk(); if (why !== "") say(t(why === "weapon" ? "sheathe" : "notNow")); else close(); return; }
            close();
            wisp.show(Number(n));
        }
        else if (what === "describe") { close(); describe(); }
    }

    // --- the picture. x and y are in parts of the shorter side of the screen, from the middle of it

    function draw() {
        const size = screen.size(), { side, W, H } = frame(), kx = side / size.width, ky = side / size.height;
        const out = [], models = [], X = x => 4096 + x * kx, Y = y => 4096 + y * ky;
        shape = [];
        const area = (id, x, y, w, h) => shape.push({ id, x: X(x), y: Y(y), w: w * kx, h: h * ky });
        // the game cuts a place and a size to whole pixels, each for itself: what lies beside each other here would have gaps. So the edges are put on
        // the pixels, a quarter of one more is what it cuts
        const px = size.width / 8192, py = size.height / 8192;
        function fill(x, y, w, h, color) {
            const left = Math.round(X(x) * px), top = Math.round(Y(y) * py), wide = Math.round(X(x + w) * px) - left, high = Math.round(Y(y + h) * py) - top;
            if (wide > 0 && high > 0) out.push({ fill: true, x: (left + 0.25) / px, y: (top + 0.25) / py, width: (wide + 0.25) / px, height: (high + 0.25) / py, color });
        }
        /// a plate with round corners, of strips that do not lie on each other: a color one sees through stays one color
        function plate(x, y, w, h, color, round = ROUND) {
            const r = Math.min(round, w / 2, h / 2), steps = Math.ceil(r / STRIP), high = r / steps;
            for (let i = 0; i < steps; ++i) {
                const up = r - (i + 0.5) * high, cut = r - Math.sqrt(r * r - up * up);
                fill(x + cut, y + i * high, w - 2 * cut, high, color);
                fill(x + cut, y + h - (i + 1) * high, w - 2 * cut, high, color);
            }
            if (h > 2 * r) fill(x, y + r, w, h - 2 * r, color);
        }
        /// one line, as small as it has to be; `side`: 0 on the left, 0.5 in the middle, 1 on the right. textSize is in parts of the whole screen
        function line(words, x, y, w, h, color, at = 0) {
            const s = screen.textSize(words, FONT), scale = Math.min(h * ky / Math.max(1, s.height), w * kx / Math.max(1, s.width));
            out.push({ text: words, font: FONT, x: X(x) + (w * kx - s.width * scale) * at, y: Y(y) + (h * ky - s.height * scale) / 2, scale, color });
        }
        /// a name in two lines at most
        function name(words, x, y, w, h, color) {
            const rest = words.split(" "), half = words.length / 2;
            let first = rest.shift();
            while (rest.length > 0 && words.length > 11 && first.length + rest[0].length / 2 < half) first += ` ${rest.shift()}`;
            const lines = words.length <= 11 || rest.length === 0 ? [[first, ...rest].join(" ")] : [first, rest.join(" ")], high = Math.min(h / lines.length, 360);
            lines.forEach((l, i) => line(l, x, y + (h - high * lines.length) / 2 + i * high, w, high, color, 0.5));
        }
        function card(id, x, y, w, h, chosen, accent = GOLD) {
            if (chosen) plate(x, y, w, h, accent);
            const e = chosen ? 30 : 0;
            plate(x + e, y + e, w - 2 * e, h - 2 * e, over === id ? LIT : chosen ? tinted(accent) : CARD, ROUND - e);
            area(id, x, y, w, h);
        }

        const x0 = -W / 2, y0 = -H / 2;
        if (since >= EVERY) look();
        const list = parts();
        if (part !== "summons" && !list.some(p => p.id === part)) part = "";
        pages = 1;
        const home = part === "", accent = home ? GOLD : ACCENTS[part], labelOf = id => t(id === "ammo" && keys.ammo() !== null ? keys.ammo().kind : id);
        fill(-size.width / side * 4096, -size.height / side * 4096, size.width / side * 8192, size.height / side * 8192, SHADE);
        plate(x0, y0, W, H, BACK, 260);
        // the head
        const first = home || direct, hx = x0 + (first ? 300 : 1160);
        if (!first) {
            plate(x0 + 180, y0 + 140, 800, 600, over === "back" ? LIT : CARD);
            line("<", x0 + 180, y0 + 270, 800, 340, WHITE, 0.5);
            area("back", x0, y0, 1100, HEAD);
        }
        fill(hx, y0 + 270, 60, 330, accent);
        line(home ? t("title") : labelOf(part), hx + 140, y0 + 230, x0 + W - 2500 - hx - 140, 410, WHITE);
        plate(x0 + W - 980, y0 + 140, 800, 600, over === "close" ? LIT : CARD);
        line("X", x0 + W - 980, y0 + 270, 800, 340, WHITE, 0.5);
        area("close", x0 + W - 1100, y0, 1100, HEAD);

        const top = y0 + HEAD, room = H - HEAD - 200, cx = x0 + 200, cw = W - 400, FOOT = 420, body = room - FOOT;
        /// how many there are, in the corner of a card
        function badge(words, x, y, w, color, ink) {
            const wide = 200 + words.length * 110;
            plate(x + w - wide - 70, y + 70, wide, 330, color, 120);
            line(words, x + w - wide - 20, y + 115, wide - 100, 240, ink, 0.5);
        }

        /// the arrows beside the window, and which page it is in its head
        function arrows() {
            if (pages < 2) return;
            const now = home ? tile : page, w = BESIDE - 160, h = 1500;
            line(`${now + 1} / ${pages}`, x0 + W - 2300, y0 + 290, 1100, 300, SOFT, 1);
            [[-1, "previous", x0 - w - 110, now > 0], [1, "next", x0 + W + 110, now < pages - 1]].forEach(([by, icon, x, can]) => {
                if (!can) return;
                plate(x, -h / 2, w, h, over === `page ${by}` ? LIT : BACK);
                const s = w * 0.68;
                for (const [ix, iy, wide, high] of iconOf(icon)) fill(x + (w - s) / 2 + ix * s, -s / 2 + iy * s, wide * s, high * s, WHITE);
                area(`page ${by}`, x - 60, -h / 2 - 300, w + 120, h + 600);
            });
        }

        // the tiles
        if (home) {
            pages = Math.ceil(list.length / TILES);
            tile = Math.max(0, Math.min(pages - 1, tile));
            const few = pages === 1, now = list.slice(tile * TILES, (tile + 1) * TILES), columns = !few ? TILES / 2 : list.length < 4 ? list.length : Math.ceil(list.length / 2), rows = few ? Math.ceil(list.length / columns) : 2, h = (room + GAP * 2) / rows;
            now.forEach((p, i) => {
                // a row that is not full has wider tiles, the ones of a page keep their places
                const row = Math.floor(i / columns), w = (cw + GAP * 2) / (few ? Math.min(columns, list.length - row * columns) : columns), x = cx + i % columns * w, y = top + row * h, off = isOff(p), iw = w - GAP * 2, ih = h - GAP * 2, color = off ? DEAD : p.can ? ACCENTS[p.id] : GREY, s = Math.min(iw * 0.5, ih * 0.5);
                // the growth SnC belongs to one way of the game, the shapes to one of the hero: in another one the tile is grey and a finger does nothing there
                if (off) plate(x, y, iw, ih, OFF); else card(`part ${p.id}`, x, y, iw, ih, p.id === "wisp" && wisp.on(), color);
                fill(x + ROUND, y + ih - 90, iw - 2 * ROUND, 60, color);
                for (const [ix, iy, wide, high] of iconOf(p.id)) fill(x + (iw - s) / 2 + ix * s, y + ih * 0.13 + iy * s, wide * s, high * s, color);
                line(labelOf(p.id), x + 150, y + ih * 0.7, iw - 300, Math.min(440, ih * 0.17), off ? GREY : p.can ? WHITE : GREY, 0.5);
                const second = off ? t("off")[p.id] : p.id === "wisp" ? t(wisp.on() ? "wispOn" : "wispOff") : "";
                if (second !== "") line(second, x + 150, y + ih * 0.7 + Math.min(440, ih * 0.17), iw - 300, 250, off ? GREY : SOFT, 0.5);
                const kind = p.id === "ammo" && p.can ? keys.ammo().list.find(k => k.on) : undefined;
                const count = p.id === "potions" ? things.reduce((n, x) => n + x.count, 0) : kind !== undefined ? kind.count : 0;
                if (count > 0) badge(String(count), x, y, iw, color, INK);
            });
            arrows();
            return out;
        }

        // the open one
        const message = (first, second = "") => { line(first, cx + 200, top + room / 2 - 420, cw - 400, 400, SOFT, 0.5); if (second !== "") line(second, cx + 200, top + room / 2 + 60, cw - 400, 300, GREY, 0.5); };
        const foot = words => line(words, cx, top + room - FOOT + 110, cw, 290, GREY);
        const columnsOf = cards => cw > 9000 && cards.length > 8 ? 6 : 4;
        /// cards in rows: [{id, name, right, chosen, dim, model, icon, hint}]; `tall`: the room for them, without the foot when there is none
        function grid(cards, columns, rows, tall = body) {
            const each = columns * rows, last = Math.max(0, Math.ceil(cards.length / each) - 1), w = (cw + GAP) / columns, h = (tall + GAP) / rows;
            pages = last + 1;
            page = Math.max(0, Math.min(last, page));
            cards.slice(page * each, (page + 1) * each).forEach((c, i) => {
                const x = cx + i % columns * w, y = top + Math.floor(i / columns) * h, iw = w - GAP, ih = h - GAP, ink = c.dim ? GREY : c.chosen ? GOLD : WHITE;
                card(c.id, x, y, iw, ih, c.chosen, accent);
                const pictured = c.model !== null && c.model !== undefined || c.icon !== undefined, s = Math.min(iw * 0.8, ih * 0.5);
                if (c.icon !== undefined) for (const [dx, dy, wide, high] of iconOf(c.icon)) fill(x + (iw - s) / 2 + dx * s, y + ih * 0.07 + dy * s, wide * s, high * s, c.dim ? DEAD : c.chosen ? GOLD : accent);
                else if (pictured) models.push({ ...c.model, x: X(x + (iw - s) / 2), y: Y(y + ih * 0.08), width: s * kx, height: s * ky });
                name(c.name, x + 110, y + ih * (pictured ? 0.6 : 0.2), iw - 220, ih * (c.hint !== undefined ? 0.2 : pictured ? 0.34 : 0.5), ink);
                if (c.hint !== undefined) name(c.hint, x + 110, y + ih * 0.81, iw - 220, ih * 0.16, c.dim ? GREY : SOFT);
                if (c.right !== undefined) badge(c.right, x, y, iw, c.dim ? TRACK : accent, c.dim ? GREY : INK);
            });
        }

        if (part === "ammo") {
            const a = keys.ammo();
            if (a === null) message(t("noAmmo"));
            else {
                const kinds = a.list.map(k => ({ id: `ammo ${k.item}`, name: k.name, right: String(k.count), chosen: k.on, dim: k.count <= 0, model: k.count > 0 ? pictureOf(k.item) : null }));
                grid(kinds, columnsOf(kinds), 2);
                foot(t("ammoHint"));
            }
        }
        else if (part === "summons") {
            if (creatures.length === 0) message(t("noSummons"));
            else {
                const target = keys.summons.target(), passive = keys.summons.isPassive(), wait = keys.summons.wait(), h = body * 0.27, w = (cw + GAP) / 2;
                [["attack", t("attack"), target === null ? t("noTarget") : `${t("attackHint")}: ${compact(target.name)}`, target === null, RED],
                    ["mode", t(passive ? "passive" : "active"), t(passive ? "passiveHint" : "activeHint"), false, passive ? GREY : GREEN],
                    ["teleport", t("teleport"), wait > 0 ? `${t("waitHint")}${wait} s` : t("teleportHint"), wait > 0, ACCENTS.focus],
                    ["reset", t("reset"), t("resetHint"), false, GREY]].filter(([what]) => keys.summons.can(what)).forEach(([what, label, hint, dim, mark], i) => {
                    const x = cx + i % 2 * w, y = top + Math.floor(i / 2) * (h + GAP);
                    card(`order ${what}`, x, y, w - GAP, h, false);
                    fill(x + 190, y + h * 0.24, 70, h * 0.52, dim ? TRACK : mark);
                    line(label, x + 400, y + h * 0.17, w - 600, h * 0.34, dim ? GREY : WHITE);
                    line(hint, x + 400, y + h * 0.56, w - 600, h * 0.24, GREY);
                });
                const from = top + 2 * (h + GAP) + 60, left = top + room - from, rows = 3, each = left / rows;
                creatures.slice(0, 2 * rows).forEach((c, i) => {
                    const x = cx + i % 2 * w, y = from + Math.floor(i / 2) * each, part = c.maxHealth > 0 ? Math.max(0, Math.min(1, c.health / c.maxHealth)) : 0;
                    line(compact(c.name) || c.instance, x + 60, y + each * 0.08, w - GAP - 120, each * 0.4, SOFT);
                    fill(x + 60, y + each * 0.6, w - GAP - 120, each * 0.16, TRACK);
                    if (part > 0) fill(x + 60, y + each * 0.6, (w - GAP - 120) * part, each * 0.16, part > 0.5 ? GREEN : part > 0.25 ? GOLD : RED);
                });
            }
        }
        else if (part === "focus") {
            const skips = calm.get(), h = body * 0.4;
            line(t("calm"), cx, top + 60, cw, 400, WHITE);
            [["skip", "calmOff", skips], ["aim", "calmOn", !skips]].forEach(([what, label, chosen], i) => {
                const y = top + 640 + i * (h + GAP);
                card(`calm ${what}`, cx, y, cw, h, chosen, accent);
                plate(cx + 260, y + h / 2 - 230, 460, 460, chosen ? accent : TRACK, 230);
                line(t(label), cx + 950, y + h * 0.18, cw - 1200, h * 0.34, chosen ? WHITE : SOFT);
                line(t(`${label}Hint`), cx + 950, y + h * 0.58, cw - 1200, h * 0.2, chosen ? SOFT : GREY);
            });
        }
        else if (part === "potions") {
            if (things.length === 0) message(t("noPotions"));
            else grid(things.map(i => ({ id: `potion ${i.instance.toUpperCase()}`, name: compact(i.description) || compact(i.name) || i.instance, right: String(i.count), chosen: false, dim: false, model: uses.lookOf(i) })), columnsOf(things), 2, room);
        }
        else if (part === "weapon") {
            const a = tools.styles();
            if (a === null) message(t("noWeapon"), t("noWeaponHint"));
            else {
                grid(a.list.map(s => ({ id: `style ${s.n}`, name: s.name || (a.own ? t("own") : t("styles")[s.n]), chosen: s.on, dim: !s.can, icon: a.own ? "weapon" : `style${s.n}`, hint: s.on ? t("used") : s.can ? t("ready") : s.need > 0 ? `${t("needs")}${s.need}%` : t("unlearned") })), a.list.length > 4 ? 5 : a.list.length, a.list.length > 4 ? 2 : 1);
                foot(`${t("kinds")[a.kind]}: ${a.skill}%`);
            }
        }
        else if (part === "tools") {
            grid(tools.tools(all).map(x => ({ id: `tool ${x.id}`, name: t("toolNames")[x.id], right: x.count > 1 ? String(x.count) : undefined, chosen: x.on, dim: !x.can, icon: x.id, hint: x.can ? t("toolHints")[x.id] : t("without") })), 3, 2, room);
        }
        else if (part === "wisp") {
            const c = wisp.counts(), names = wisp.names(), learned = wisp.learned(), high = room * 0.27, w3 = (cw + GAP) / 3, w2 = (cw + GAP) / 2;
            [["wispPlants", "plants"], ["wispRare", "rare"], ["wispPlates", "plates"]].forEach(([label, key], i) => {
                const x = cx + i * w3, w = w3 - GAP;
                plate(x, top, w, high, OFF);
                line(c === null ? "..." : String(c[key]), x + 150, top + high * 0.14, w - 300, high * 0.42, accent, 0.5);
                line(t(label), x + 150, top + high * 0.64, w - 300, high * 0.22, SOFT, 0.5);
            });
            const y1 = top + high + GAP, h1 = room * 0.17;
            [["talk", "wispTalk"], ["away", "wispAway"]].forEach(([what, label], i) => {
                card(`wisp ${what}`, cx + i * w2, y1, w2 - GAP, h1, false);
                line(t(label), cx + i * w2 + 200, y1 + h1 * 0.3, w2 - GAP - 400, h1 * 0.4, WHITE, 0.5);
            });
            const y2 = y1 + h1 + GAP * 2, h2 = 290, rows = y2 + h2 + 130, h = (top + room - rows + GAP) / 2;
            line(t(c === null ? "wispLooks" : learned ? "wispShows" : "wispLearn"), cx + 60, y2, cw - 120, h2, SOFT);
            t("wispKinds").forEach((label, i) => {
                const x = cx + i % 3 * w3, y = rows + Math.floor(i / 3) * h, w = w3 - GAP, tall = h - GAP, left = c === null ? 0 : c.kinds[i], can = learned && left > 0;
                if (can) card(`wisp ${i + 1}`, x, y, w, tall, false); else plate(x, y, w, tall, OFF);
                name(compact(names[i]) || label, x + 150, y + tall * 0.2, w - (c === null ? 300 : 900), tall * 0.6, can ? WHITE : GREY);
                if (c !== null) line(String(left), x + w - 700, y + tall * 0.3, 550, tall * 0.4, can ? accent : DEAD, 1);
            });
        }
        else if (part === "druid") {
            const every = shapes(), now = variable(SHAPE);
            grid(every.map(s => ({ id: `shape ${s.n}`, name: compact(text(`RX_STR_DRUID_${s.name}_TITLE`)) || s.name, chosen: s.known && s.n === now, dim: !s.known, icon: s.name, hint: t("shapes")[s.n - 1] })), 5, 2);
            foot(t(every.some(s => s.known) ? "shapeHint" : "noShapes"));
            if (describe !== null) {
                // the place of the tenth card
                const w = (cw + GAP) / 5, h = (body + GAP) / 2, x = cx + 4 * w, y = top + h;
                card("describe", x, y, w - GAP, h - GAP, false);
                name(t("describe"), x + 110, y + h * 0.25, w - GAP - 220, h * 0.45, ACCENTS.druid);
            }
        }
        arrows();
        return [...out, ...models];
    }
    /// the window: `side` of the screen in pixels are 8192 of its own parts, W and H are in them. It stays on the screen whatever its size is
    function frame() {
        const size = screen.size(), side = Math.min(size.width, size.height) * factor();
        return { side, W: Math.min(size.width / side * 8192 - 2 * BESIDE - 100, MOST), H: Math.min(size.height / side * 8192 - 300, HIGH) };
    }
    /// the picture of a kind of ammunition: the bag has it
    function pictureOf(item) { const i = all.find(x => x.instance.toUpperCase() === item); return i === undefined ? null : uses.lookOf(i); }
    const under = (x, y) => { const s = shape.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); return s === undefined ? "" : s.id; };

    return {
        /// `free`: a world is there, the game goes on, and no other window has the screen
        tick(dt, free) {
            if ((asked += dt) >= 1000) { asked = 0; exists = isThere(); }
            if (free && (seen += dt) >= EVERY && !open) { seen = 0; creatures = wanted("summons") && keys.summons.exist() && ready(hero()) ? keys.summons.list() : []; }
            able = free && ready(hero());
            there = able && (exists && wanted("nb") || direct);
            if (!free) uses.used(); else uses.tick(dt);
            if (!there) { close(); return []; }
            if (!open) return [];
            // nothing moves here by itself: the same picture until a finger does something or the next look into the bag
            since += dt;
            return shown === null || since >= EVERY ? shown = draw() : shown;
        },
        /// `still`: the game stands and the editor of the buttons may be open
        buttons(still) {
            const out = [];
            if (wanted("nb") && (still ? isThere() : able && exists)) out.push({ slot: 5, id: "nb", text: "NB", on: open && !direct });
            // the orders of a fight, while there is somebody to hear them
            if (wanted("summons") && (still ? keys.summons.exist() : able && creatures.length > 0)) out.push({ slot: 2, id: "summons", text: t("button"), on: direct });
            return out;
        },
        /// `id`: the button, "nb" or "summons"
        press(id = "nb") {
            const orders = id === "summons", same = open && direct === orders;
            close();
            if (same) return;
            open = true; direct = orders; part = orders ? "summons" : ""; page = tile = 0; since = Infinity;
        },
        isOpen: () => open,
        /// the page of the wisp is looked at: what is left in the world is wanted
        asksWisp: () => open && part === "wisp",
        close,
        /// the button "back" of the phone: to the tiles, from them out of the window; false: it was not open
        back: () => back() || close(),
        used: uses.used,
        /// another world, another game
        newGame() { close(); uses.newGame(); things = []; creatures = []; all = []; since = asked = seen = Infinity; },
        /// A finger that stays on its card chooses it; beside the window closes it
        touch({ x, y, phase }) {
            if (!open) return;
            shown = null;
            const id = under(x, y);
            if (phase === "down") { began = true; down = over = id; start = { x, y }; return; }
            if (!began) return;                     // the finger that has opened the window
            over = id === down ? id : "";
            if (phase !== "up") return;
            const from = down;
            began = false; down = over = "";
            // a finger that wipes to the side turns the page
            if (Math.abs(x - start.x) >= WIPE && Math.abs(x - start.x) > 2 * Math.abs(y - start.y) * screen.size().height / screen.size().width) { turn(x < start.x ? 1 : -1); return; }
            if (id === "" && from === "") { if (!inside(x, y)) close(); }
            else if (id !== "" && id === from) { act(id); since = Infinity; }
        }
    };

    function inside(x, y) {
        const size = screen.size(), { side, W, H } = frame();
        return Math.abs(x - 4096) < W / 2 * side / size.width && Math.abs(y - 4096) < H / 2 * side / size.height;
    }
}

module.exports = { createNbWindow, nbScript };
