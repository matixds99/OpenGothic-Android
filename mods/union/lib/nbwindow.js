// The window "NB": what New Balance has behind the keys of a keyboard, in one place for a finger, behind one button. On the left the parts of the window,
// on the right the one that is open: SnC, the kinds of arrows and bolts, the summoned creatures, whether calm creatures come into the focus in a fight, the
// potions of the bag, and the shapes of a druid. A part is there only when the scripts have it; with none of them there is no button either.
"use strict";

const { isUseful, kindOf } = require("./wheel.js");
const { ready, busy } = require("./itemuse.js");

const FONT = "FONT_OLD_20_WHITE.TGA", WHITE = 0xFFFFFFFF, SOFT = 0xFFC8CCD4, GREY = 0xFF7C828E, GOLD = 0xFFFFD070, INK = 0xFF14161B, GREEN = 0xFF5FC777, RED = 0xFFD9534F;
const SHADE = 0x80000000, BACK = 0xF014161B, SIDE = 0xFF1B1E25, CARD = 0xFF262A33, LIT = 0xFF3A4050, TRACK = 0xFF101216;
const ACCENTS = { snc: 0xFFB58CFF, ammo: 0xFFFFB454, summons: 0xFF6FD3A0, focus: 0xFF6FB7FF, potions: 0xFFFF7A85, druid: 0xFF9BD45A };
const EVERY = 300;                      // ms between two looks into the bag and at the creatures while the window is open
const SHAPES = ["RABBIT", "KEILER", "DRAGONSNAPPER", "FIREWARAN", "SPIDER", "GOBLIN_SHAMAN", "HARPIE", "DRAKE", "SKELETON"];      // RX_STR_DRUID_*_TITLE, from the number 1 on
const PICTURES = ["RABBIT", "KEILER", "DS", "FW", "CRAWLER", "GH", "GOLEM", "DRAKE", "DRAC"];                                      // NB_DRUID_*.TGA
const SHAPE = "RX_DRUID_CURRENTTRFINDEX", KNOWN = "RX_DRUID_TRF_", SET_SHAPE = "UNION_DRUID_SHAPE";
// the shorter side of the screen is 8192
const MOST = 12800, HIGH = 7300, HEAD = 860, GAP = 90, ROUND = 170, STRIP = 30;

const TEXTS = {
    pl: {
        title: "NEW BALANCE", snc: "SnC", arrows: "STRZAŁY", bolts: "BEŁTY", ammo: "AMUNICJA", summons: "PRZYWOŁAŃCY", focus: "CELOWANIE", potions: "MIKSTURY", druid: "DRUID",
        noSnc: "Rozwój SnC jest wyłączony w tej grze.", sncHint: "To się wybiera na początku nowej gry.",
        noAmmo: "Załóż łuk albo kuszę.", ammoHint: "Dotknij, żeby zmienić rodzaj.", noSummons: "Nie masz teraz żadnego przywołańca.",
        attack: "ATAK", active: "AKTYWNI", passive: "PASYWNI", teleport: "PRZYWOŁAJ", reset: "ODEŚLIJ", attackHint: "na twój cel", noTarget: "najpierw wybierz cel",
        activeHint: "atakują sami", passiveHint: "czekają na rozkaz", teleportHint: "do ciebie", waitHint: "za ", resetHint: "wszystkich",
        calm: "SPOKOJNE STWORZENIA W WALCE", calmOff: "POMIJAJ", calmOn: "NAMIERZAJ", calmOffHint: "Cel nie przeskakuje na owce, chrząszcze i sojuszników.", calmOnHint: "Możesz namierzyć każdego, także owcę i sojusznika.",
        noPotions: "Nie masz żadnej mikstury.", notNow: "Teraz nie można.", noShapes: "Nie znasz jeszcze żadnej przemiany druida.", shapeHint: "Wybrana przemiana działa z runy druida.", unknownShape: "Tej przemiany jeszcze nie znasz.",
        describe: "OPISY PRZEMIAN"
    },
    en: {
        title: "NEW BALANCE", snc: "SnC", arrows: "ARROWS", bolts: "BOLTS", ammo: "AMMUNITION", summons: "SUMMONS", focus: "TARGETING", potions: "POTIONS", druid: "DRUID",
        noSnc: "The growth SnC is off in this game.", sncHint: "It is chosen at the start of a new game.",
        noAmmo: "Put on a bow or a crossbow.", ammoHint: "Tap to change the kind.", noSummons: "You have no summoned creature now.",
        attack: "ATTACK", active: "ACTIVE", passive: "PASSIVE", teleport: "CALL", reset: "DISMISS", attackHint: "your target", noTarget: "choose a target first",
        activeHint: "they attack themselves", passiveHint: "they wait for an order", teleportHint: "to you", waitHint: "in ", resetHint: "all of them",
        calm: "CALM CREATURES IN A FIGHT", calmOff: "SKIP", calmOn: "TARGET", calmOffHint: "The focus leaves out sheep, bugs and allies.", calmOnHint: "You can aim at anyone, also a sheep or an ally.",
        noPotions: "You have no potion.", notNow: "Not possible now.", noShapes: "You know no shape of a druid yet.", shapeHint: "The rune of the druid uses the chosen shape.", unknownShape: "You do not know this shape yet.",
        describe: "ABOUT THE SHAPES"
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
/// `describe`: opens the window of the plugin about the shapes of a druid, null: it cannot. `wanted()`: the player has the button
function createNbWindow({ screen, language, hero, keys, uses, bag, variable, text, call, calm, describe = null, wanted = () => true, say, log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    let open = false, part = "", page = 0, since = Infinity, things = [], creatures = [], shape = [], began = false, down = "", over = "", told = 0, there = false, exists = false, asked = Infinity, all = [];
    const note = s => { if (told < 40) { ++told; log(`[nb] ${s}`); } };

    const shapes = () => SHAPES.map((name, i) => ({ n: i + 1, name, picture: `NB_DRUID_${PICTURES[i]}.TGA`, known: variable(KNOWN + (i + 1)) === 1 }));
    /// the parts that these scripts have: [{id, text, can}]
    const PARTS = [
        ["snc", () => keys.growth.exists(), () => keys.growth.can()],
        ["ammo", () => keys.hasAmmo(), () => keys.ammo() !== null],
        ["summons", () => keys.summons.exist(), () => creatures.length > 0],
        ["focus", () => calm.exists(), () => true],
        ["potions", () => true, () => things.length > 0],
        ["druid", () => variable(SHAPE) !== null, () => shapes().some(s => s.known)]
    ];
    const parts = () => PARTS.filter(([, exists]) => exists()).map(([id, , can]) => ({ id, can: can() }));
    /// potions alone are no New Balance: every game has them, and there is the wheel for them
    const isThere = () => PARTS.some(([id, exists]) => id !== "potions" && exists());

    function look() {
        since = 0;
        all = bag() || [];
        things = all.filter(i => isUseful(i) && kindOf(i) === "potions");
        creatures = keys.summons.exist() ? keys.summons.list() : [];
    }
    function close() { const was = open; open = false; shape = []; began = false; down = over = ""; return was; }

    function act(id) {
        const at = id.indexOf(" "), what = at < 0 ? id : id.slice(0, at), n = at < 0 ? "" : id.slice(at + 1);
        if (what === "close") close();
        else if (what === "part") {
            // the window of SnC is the one of the plugin
            if (n === "snc" && keys.growth.can()) { close(); keys.growth.open(); return; }
            part = n; page = 0;
        }
        else if (what === "page") page += Number(n);
        else if (what === "ammo") { const a = keys.ammo(), k = a === null ? undefined : a.list.find(x => x.item === n); if (k !== undefined) keys.chooseAmmo(a.kind, k); }
        else if (what === "order") {
            // a blow is seen better without the window
            if (n === "attack" && keys.summons.target() !== null || n === "teleport" && keys.summons.wait() === 0) close();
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
        else if (what === "describe") { close(); describe(); }
    }

    // --- the picture. x and y are in parts of the shorter side of the screen, from the middle of it

    function draw() {
        const size = screen.size(), side = Math.min(size.width, size.height), kx = side / size.width, ky = side / size.height;
        const out = [], models = [], X = x => 4096 + x * kx, Y = y => 4096 + y * ky;
        shape = [];
        const area = (id, x, y, w, h) => shape.push({ id, x: X(x), y: Y(y), w: w * kx, h: h * ky });
        const fill = (x, y, w, h, color) => out.push({ fill: true, x: X(x), y: Y(y), width: w * kx, height: h * ky, color });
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

        const W = Math.min(size.width / side * 8192 - 400, MOST), H = Math.min(size.height / side * 8192 - 400, HIGH), x0 = -W / 2, y0 = -H / 2, sideW = Math.min(3300, W * 0.32);
        if (since >= EVERY) look();
        const list = parts();
        if (!list.some(p => p.id === part)) part = (list.find(p => p.can && p.id !== "snc") || list[0]).id;
        const accent = ACCENTS[part];
        fill(-size.width / side * 4096, -size.height / side * 4096, size.width / side * 8192, size.height / side * 8192, SHADE);
        plate(x0, y0, W, H, BACK, 260);
        // the head
        fill(x0 + 300, y0 + 270, 60, 330, GOLD);
        line(t("title"), x0 + 440, y0 + 230, W - 1800, 410, WHITE);
        plate(x0 + W - 980, y0 + 140, 800, 600, over === "close" ? LIT : CARD);
        line("X", x0 + W - 980, y0 + 270, 800, 340, WHITE, 0.5);
        area("close", x0 + W - 1100, y0, 1100, HEAD);

        // the parts
        const top = y0 + HEAD, room = H - HEAD - 200, high = Math.min(1100, (room + GAP) / list.length), sx = x0 + 200;
        plate(sx, top, sideW, room, SIDE);
        list.forEach((p, i) => {
            const id = `part ${p.id}`, y = top + i * high + GAP / 2, h = high - GAP, here = p.id === part, opens = p.id === "snc" && p.can;
            if (here || over === id) plate(sx + GAP / 2, y, sideW - GAP, h, here ? CARD : LIT);
            fill(sx + 190, y + h * 0.28, here ? 90 : 50, h * 0.44, p.can ? ACCENTS[p.id] : GREY);
            const kind = p.id === "ammo" && p.can ? keys.ammo().kind : p.id, count = p.id === "summons" ? creatures.length : p.id === "potions" ? things.reduce((n, x) => n + x.count, 0) : 0;
            line(t(kind), sx + 400, y + h * 0.27, sideW - 1150, h * 0.46, here ? WHITE : p.can ? SOFT : GREY);
            if (opens || count > 0) line(opens ? ">" : String(count), sx + sideW - 700, y + h * 0.31, 520, h * 0.38, opens ? SOFT : ACCENTS[p.id], 1);
            area(id, sx, y - GAP / 2, sideW, high);
        });

        // the open one
        const cx = sx + sideW + 250, cw = x0 + W - 200 - cx, FOOT = 420, body = room - FOOT;
        const message = (first, second = "") => { line(first, cx + 200, top + room / 2 - 420, cw - 400, 400, SOFT, 0.5); if (second !== "") line(second, cx + 200, top + room / 2 + 60, cw - 400, 300, GREY, 0.5); };
        const foot = words => line(words, cx, top + room - FOOT + 110, cw, 290, GREY);
        /// cards in rows: [{id, name, right, chosen, dim, model, picture}]
        function grid(cards, columns, rows) {
            const each = columns * rows, last = Math.max(0, Math.ceil(cards.length / each) - 1), w = (cw + GAP) / columns, h = (body + GAP) / rows;
            page = Math.max(0, Math.min(last, page));
            cards.slice(page * each, (page + 1) * each).forEach((c, i) => {
                const x = cx + i % columns * w, y = top + Math.floor(i / columns) * h, iw = w - GAP, ih = h - GAP, ink = c.dim ? GREY : c.chosen ? GOLD : WHITE;
                card(c.id, x, y, iw, ih, c.chosen, accent);
                const pictured = c.model !== null && c.model !== undefined || c.picture !== undefined, s = Math.min(iw * 0.8, ih * 0.5);
                if (c.picture !== undefined) out.push({ image: c.picture, x: X(x + (iw - s) / 2), y: Y(y + ih * 0.08), width: s * kx, height: s * ky, color: c.dim ? 0x50FFFFFF : WHITE });
                else if (pictured) models.push({ ...c.model, x: X(x + (iw - s) / 2), y: Y(y + ih * 0.08), width: s * kx, height: s * ky });
                name(c.name, x + 110, y + ih * (pictured ? 0.6 : 0.2), iw - 220, ih * (pictured ? 0.34 : 0.5), ink);
                if (c.right !== undefined) {
                    const wide = 200 + c.right.length * 110;
                    plate(x + iw - wide - 70, y + 70, wide, 330, c.dim ? TRACK : accent, 120);
                    line(c.right, x + iw - wide - 20, y + 115, wide - 100, 240, c.dim ? GREY : INK, 0.5);
                }
            });
            if (last === 0) return;
            const y = top + room - FOOT + 40, b = 800;
            [["page -1", "<", 0, page > 0], ["page 1", ">", b + 900, page < last]].forEach(([id, sign, dx, can]) => {
                const x = cx + cw - 2 * b - 900 + dx;
                plate(x, y, b, FOOT - 40, over === id ? LIT : CARD);
                line(sign, x, y + 60, b, FOOT - 160, can ? WHITE : GREY, 0.5);
                if (can) area(id, x, y - 60, b, FOOT + 60);
            });
            line(`${page + 1} / ${last + 1}`, cx + cw - b - 900, y + 70, 900, FOOT - 180, SOFT, 0.5);
        }

        if (part === "snc") message(t("noSnc"), t("sncHint"));
        else if (part === "ammo") {
            const a = keys.ammo();
            if (a === null) message(t("noAmmo"));
            else {
                grid(a.list.map(k => ({ id: `ammo ${k.item}`, name: k.name, right: String(k.count), chosen: k.on, dim: k.count <= 0, model: k.count > 0 ? pictureOf(k.item) : null })), 4, 2);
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
                line(t(`${label}Hint`), cx + 950, y + h * 0.58, cw - 1200, h * 0.2, GREY);
            });
        }
        else if (part === "potions") {
            if (things.length === 0) message(t("noPotions"));
            else grid(things.map(i => ({ id: `potion ${i.instance.toUpperCase()}`, name: compact(i.description) || compact(i.name) || i.instance, right: String(i.count), chosen: false, dim: false, model: uses.lookOf(i) })), 4, 2);
        }
        else if (part === "druid") {
            const every = shapes(), now = variable(SHAPE);
            grid(every.map(s => ({ id: `shape ${s.n}`, name: compact(text(`RX_STR_DRUID_${s.name}_TITLE`)) || s.name, chosen: s.known && s.n === now, dim: !s.known, picture: screen.hasImage(s.picture) ? s.picture : undefined })), 5, 2);
            foot(t(every.some(s => s.known) ? "shapeHint" : "noShapes"));
            if (describe !== null) {
                // the place of the tenth card
                const w = (cw + GAP) / 5, h = (body + GAP) / 2, x = cx + 4 * w, y = top + h;
                card("describe", x, y, w - GAP, h - GAP, false);
                name(t("describe"), x + 110, y + h * 0.25, w - GAP - 220, h * 0.45, ACCENTS.druid);
            }
        }
        return [...out, ...models];
    }
    /// the picture of a kind of ammunition: the bag has it
    function pictureOf(item) { const i = all.find(x => x.instance.toUpperCase() === item); return i === undefined ? null : uses.lookOf(i); }
    const under = (x, y) => { const s = shape.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); return s === undefined ? "" : s.id; };

    return {
        /// `free`: a world is there, the game goes on, and no other window has the screen
        tick(dt, free) {
            if ((asked += dt) >= 1000) { asked = 0; exists = isThere(); }
            there = free && exists && wanted() && ready(hero());
            if (!free) uses.used(); else uses.tick(dt);
            if (!there) { close(); return []; }
            if (!open) return [];
            since += dt;
            return draw();
        },
        /// `still`: the game stands and the editor of the buttons may be open
        buttons: still => still ? wanted() && isThere() ? [{ slot: 5, id: "nb", text: "NB", on: true }] : [] : there ? [{ slot: 5, id: "nb", text: "NB", on: true }] : [],
        press() { if (!close()) { open = true; page = 0; since = Infinity; } },
        isOpen: () => open,
        close,
        used: uses.used,
        /// another world, another game
        newGame() { close(); uses.newGame(); things = []; creatures = []; all = []; since = asked = Infinity; },
        /// A finger that stays on its card chooses it; beside the window closes it
        touch({ x, y, phase }) {
            if (!open) return;
            const id = under(x, y);
            if (phase === "down") { began = true; down = over = id; return; }
            if (!began) return;                     // the finger that has opened the window
            over = id === down ? id : "";
            if (phase !== "up") return;
            const from = down;
            began = false; down = over = "";
            if (id === "" && from === "") { if (!inside(x, y)) close(); }
            else if (id !== "" && id === from) { act(id); since = Infinity; }
        }
    };

    function inside(x, y) {
        const size = screen.size(), side = Math.min(size.width, size.height), W = Math.min(size.width / side * 8192 - 400, MOST) * side / size.width, H = Math.min(size.height / side * 8192 - 400, HIGH) * side / size.height;
        return Math.abs(x - 4096) < W / 2 && Math.abs(y - 4096) < H / 2;
    }
}

module.exports = { createNbWindow, nbScript };
