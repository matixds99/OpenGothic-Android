// The window of the button "NB" (mods/union/lib/nbwindow.js): its parts, what a finger does in them, and the window about the shapes of a druid
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createNbWindow, nbScript } = require("../../mods/union/lib/nbwindow.js");
const { createItemUse } = require("../../mods/union/lib/itemuse.js");
const { createWindows } = require("../../mods/union/lib/windows.js");

const POTION = 1 << 7;
function game(size = { width: 2400, height: 1080 }) {
    const g = { said: [], did: [], used: [], on: true, skips: false, there: { snc: true, ammo: true, summons: true, calm: true }, grows: true, weapon: null, target: null, wait: 0, creatures: [], logs: [],
        vars: { RX_DRUID_CURRENTTRFINDEX: 0, RX_DRUID_TRF_2: 1 }, things: [{ instance: "ITPO_HEALTH", name: "x", description: "Esencja lecznicza", count: 5, category: POTION, flags: 0, useFunction: "U" }, { instance: "ITMI_ORE", name: "Ruda", count: 9, category: 1, flags: 0 }] };
    g.hero = { valid: true, compatibilityState: {}, animation: () => [["S_RUN", 0, 0, 0]], itemCount: n => g.things.find(i => i.instance === n).count, useItem(n) { g.used.push(n); --g.things.find(i => i.instance === n).count; g.nb.used(); return true; } };
    const screen = { models: true, size: () => size, hasImage: () => true, textSize: x => ({ width: x.length * 60, height: 230 }) }, call = (n, ...a) => { g.did.push([n, ...a]); if (n === "UNION_DRUID_SHAPE") g.vars.RX_DRUID_CURRENTTRFINDEX = a[0]; return n === "UNION_ITEM_LOOK" ? "1|0|0|0|P.3DS" : undefined; };
    g.nb = createNbWindow({
        screen, language: () => "pl", hero: () => g.hero, bag: () => g.things, variable: n => g.vars[n] === undefined ? null : g.vars[n], text: n => `<${n}>`, call, wanted: () => g.on, say: t => g.said.push(t), log: t => g.logs.push(t),
        uses: createItemUse({ screen, hero: () => g.hero, call, indexOf: () => 7, refuse: () => g.said.push("no") }),
        keys: { hasAmmo: () => g.there.ammo, ammo: () => g.weapon, chooseAmmo: (kind, k) => g.did.push([kind, k.item]), growth: { exists: () => g.there.snc, can: () => g.grows, open: () => g.did.push(["snc"]) },
            summons: { exist: () => g.there.summons, list: () => g.creatures, can: () => true, isPassive: () => false, wait: () => g.wait, target: () => g.target, do: w => g.did.push(["order", w]) } },
        calm: { exists: () => g.there.calm, get: () => g.skips, set: on => { g.skips = on; } }, describe: () => g.did.push(["describe"])
    });
    g.tick = () => g.nb.tick(400, true);
    g.texts = () => g.tick().filter(p => p.text !== undefined).map(p => p.text);
    g.tap = text => { const e = g.tick().find(p => p.text === text); assert.ok(e, `${text} is on the screen`); for (const phase of ["down", "up"]) g.nb.touch({ x: e.x + 5, y: e.y + 5, phase }); };
    /// from another part: back to the tiles first
    const tap = g.tap; g.tap = text => { if (!g.texts().includes(text) && g.texts().includes("<")) { const e = g.tick().find(p => p.text === "<"); for (const phase of ["down", "up"]) g.nb.touch({ x: e.x + 5, y: e.y + 5, phase }); } tap(text); };
    g.open = part => { g.tick(); if (!g.nb.isOpen()) g.nb.press(); if (part) g.tap(part); };
    return g;
}

test("the button is there in a game that has something of New Balance, and only while the hero can use it", () => {
    const g = game(); g.tick();
    assert.deepEqual(g.nb.buttons(false), [{ slot: 5, id: "nb", text: "NB", on: false }]);
    assert.deepEqual(g.nb.tick(16, true), [], "nothing is drawn while it is closed");
    g.hero.dead = true; g.tick(); assert.deepEqual(g.nb.buttons(false), []); assert.equal(g.nb.buttons(true).length, 1, "the editor of the buttons");
    g.hero.dead = false; g.on = false; g.tick(); assert.deepEqual([g.nb.buttons(false), g.nb.buttons(true)], [[], []]);
    const plain = game(); for (const k of Object.keys(plain.there)) plain.there[k] = false; plain.vars = {};
    plain.tick(); plain.tick(); plain.tick(); assert.deepEqual([plain.nb.buttons(false), plain.nb.buttons(true)], [[], []], "potions alone are no reason");
    g.on = true; g.open(); assert.ok(g.nb.isOpen()); g.nb.tick(16, false); assert.ok(!g.nb.isOpen(), "a window of the game");
});

test("its parts; what the scripts do not have is not there, and the picture stays inside of the screen", () => {
    for (const size of [{ width: 2400, height: 1080 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 900, height: 1600 }]) {
        const g = game(size);
        g.weapon = { kind: "bolts", list: Array.from({ length: 7 }, (_, i) => ({ item: `I${i}`, name: `Rodzaj ${i}`, count: i, on: i === 1 })) };
        g.creatures = Array.from({ length: 9 }, (_, i) => ({ name: `Golem ${i}`, health: 50, maxHealth: 100 }));
        g.things = Array.from({ length: 19 }, (_, i) => ({ instance: `P${i}`, name: `Mikstura długiego imienia ${i}`, count: 120, category: POTION, flags: 0, useFunction: "U" }));
        const check = part => {
            for (const e of g.tick()) {
                assert.ok([e.x, e.y].every(v => Number.isFinite(v) && v >= -1 && v <= 8200), `${part} ${JSON.stringify(e)}`);
                if (e.width !== undefined) assert.ok(e.width > 0 && e.height > 0 && e.x + e.width <= 8200 && e.y + e.height <= 8200, `${part} ${JSON.stringify(e)}`);
            }
        };
        g.open();
        assert.deepEqual(["SnC", "BEŁTY", "PRZYWOŁAŃCY", "CELOWANIE", "MIKSTURY", "DRUID"].filter(t => !g.texts().includes(t)), []);
        check("the tiles");
        for (const part of ["BEŁTY", "PRZYWOŁAŃCY", "CELOWANIE", "MIKSTURY", "DRUID"]) {
            g.tap(part);
            check(part);
        }
    }
    const g = game(); g.there.snc = g.there.summons = false; delete g.vars.RX_DRUID_CURRENTTRFINDEX; g.open();
    const t = g.texts(); assert.ok(t.includes("AMUNICJA") && t.includes("CELOWANIE") && !t.includes("SnC") && !t.includes("PRZYWOŁAŃCY") && !t.includes("DRUID"));
});

test("SnC opens the window of the plugin; where it is off its tile is grey", () => {
    const g = game(); g.open("SnC"); assert.deepEqual([g.did, g.nb.isOpen()], [[["snc"]], false]);
    // another way of the game: the tile is grey and does nothing
    g.grows = false; g.open(); g.tap("SnC"); assert.ok(g.nb.isOpen() && g.texts().includes("wyłączony w tej grze") && g.texts().includes("NEW BALANCE")); assert.equal(g.did.length, 1);
});

test("arrows, potions, creatures, calm creatures and the shapes: one tap each", () => {
    const g = game();
    g.open("AMUNICJA"); assert.ok(g.texts().includes("Załóż łuk albo kuszę."));
    g.weapon = { kind: "arrows", list: [{ item: "ITRW_ARROW", name: "Zwykłe", count: 5, on: true }, { item: "ITRW_FIRE", name: "Ogniste", count: 3, on: false }] };
    g.tap("Ogniste"); assert.deepEqual(g.did.filter(d => d[0] === "arrows"), [["arrows", "ITRW_FIRE"]]); assert.ok(g.nb.isOpen(), "the choice is seen");
    g.tap("MIKSTURY"); const t = g.texts(); assert.ok(t.includes("lecznicza") && !t.includes("Ruda"));
    g.tap("lecznicza"); assert.deepEqual([g.used, g.nb.isOpen()], [["ITPO_HEALTH"], false]);
    g.hero.casting = true; g.open("MIKSTURY"); g.tap("lecznicza"); assert.deepEqual([g.used.length, g.said], [1, ["Teraz nie można."]]); g.hero.casting = false;

    g.tap("PRZYWOŁAŃCY"); assert.ok(g.texts().includes("Nie masz teraz żadnego przywołańca."));
    g.creatures = [{ name: "Golem", health: 20, maxHealth: 100 }]; g.did.length = 0;
    g.tap("ATAK"); assert.ok(g.nb.isOpen(), "no target yet");
    g.tap("AKTYWNI"); g.target = { name: "Wilk" }; assert.ok(g.texts().includes("na twój cel: Wilk")); g.tap("ATAK"); assert.ok(!g.nb.isOpen());
    g.wait = 12; g.open("PRZYWOŁAŃCY"); assert.ok(g.texts().includes("za 12 s")); g.tap("ODEŚLIJ");
    assert.deepEqual(g.did.filter(d => d[0] === "order").map(d => d[1]), ["attack", "mode", "attack", "reset"]);

    g.tap("CELOWANIE"); g.tap("POMIJAJ"); assert.equal(g.skips, true); g.tap("NAMIERZAJ"); assert.equal(g.skips, false);

    g.did.length = 0; g.tap("DRUID");
    const names = g.tick().filter(p => p.text !== undefined && p.text.startsWith("<RX")); assert.equal(names.length, 9);
    g.tap("<RX_STR_DRUID_RABBIT_TITLE>"); assert.deepEqual([g.did, g.said.pop()], [[], "Tej przemiany jeszcze nie znasz."]);
    g.tap("<RX_STR_DRUID_KEILER_TITLE>"); assert.deepEqual(g.did, [["UNION_DRUID_SHAPE", 2]]);
    g.tap("OPISY"); assert.deepEqual([g.did.pop(), g.nb.isOpen()], [["describe"], false]);
});

test("the finger: the one that has opened it, one that slides away, beside the window, the cross; the pages of a full bag", () => {
    const g = game(); g.open("MIKSTURY");
    const e = g.tick().find(p => p.text === "lecznicza"), at = { x: e.x + 5, y: e.y + 5 };
    g.nb.touch({ ...at, phase: "up" }); g.nb.touch({ ...at, phase: "down" }); g.nb.touch({ x: at.x, y: 8000, phase: "move" }); g.nb.touch({ x: at.x, y: 8000, phase: "up" });
    assert.deepEqual([g.used, g.nb.isOpen()], [[], true]);
    const tapAt = (x, y) => { g.nb.touch({ x, y, phase: "down" }); g.nb.touch({ x, y, phase: "up" }); };
    tapAt(20, 20); assert.ok(!g.nb.isOpen(), "beside it"); g.open(); g.tap("X"); assert.ok(!g.nb.isOpen());
    g.things = Array.from({ length: 19 }, (_, i) => ({ instance: `P${i}`, name: `M${i}`, count: 1, category: POTION, flags: 0, useFunction: "U" }));
    g.open("MIKSTURY"); assert.ok(g.texts().includes("1 / 2")); g.tap("M7");
    assert.deepEqual(g.used, ["P7"]);
    g.open("MIKSTURY"); const next = g.tick().filter(p => p.text === ">").pop(); tapAt(next.x + 5, next.y + 5); g.tick(); tapAt(next.x + 5, next.y + 5);
    assert.ok(g.texts().includes("2 / 2") && g.texts().includes("M18"));
});

test("the tile of the druid is grey until the hero goes this way or knows a shape", () => {
    const g = game(), grey = () => { const t = g.texts(), is = t.includes("nie grasz druidem"); g.tap("DRUID"); assert.equal(!g.texts().includes("NEW BALANCE"), !is); g.nb.back(); return is; };
    g.vars.RX_DRUID_TRF_2 = 0; g.vars.RX_ISDRUIDWAY = 0; g.open(); assert.equal(grey(), true);
    if (!g.nb.isOpen()) g.open(); g.vars.RX_ISDRUIDWAY = 1; assert.equal(grey(), false);
    delete g.vars.RX_ISDRUIDWAY; g.vars.RX_DRUID_TRF_1 = 1; if (!g.nb.isOpen()) g.open(); assert.equal(grey(), false, "other scripts, a shape that is known");
});

test("the function of the scripts for the shape is there only where the scripts have shapes", () => {
    const sc = names => ({ find: n => names.includes(n) ? {} : null });
    assert.match(nbScript(sc(["RX_DRUID_CURRENTTRFINDEX"])), /func void UNION_DRUID_SHAPE\(var int n\) \{ RX_DRUID_CURRENTTRFINDEX = n; \};/);
    assert.deepEqual([nbScript(sc([])), nbScript(sc(["RX_DRUID_CURRENTTRFINDEX", "UNION_DRUID_SHAPE"]))], ["", ""]);
});

test("the window of the plugin about the shapes: a finger up or down goes through the list, a tap chooses, its key opens it", () => {
    const pressed = []; let drawn = [], there = true;
    const w = createWindows({ setting: () => undefined, press: k => pressed.push(k), has: () => there, drawn: () => drawn });
    const frame = () => { w.before(); w.after([]); }, take = () => pressed.splice(0);
    drawn = [{ back: "LOG_PAPER.TGA" }]; frame(); assert.ok(!w.isOpen(), "the same paper in another window");
    drawn = []; assert.ok(w.ask("KEY_OPEN_DRUID_MENU")); assert.ok(w.isWaited()); frame(); assert.deepEqual(take(), [[0x2A, 0x19]]);
    drawn = [{ back: "LOG_PAPER.TGA" }]; frame(); assert.ok(w.isOpen() && !w.isWaited());
    const swipe = (...ys) => ys.forEach((y, i) => w.touch({ x: 4000, y, phase: i === 0 ? "down" : i === ys.length - 1 ? "up" : "move" }));
    swipe(5000, 4000, 3000, 3000); for (let i = 0; i < 4; ++i) frame(); assert.deepEqual(take(), [[0xD0], [0xD0]]);
    drawn.push({ back: "NB_DRUID_DS.TGA" }); swipe(3000, 4000, 4000); frame(); frame(); assert.deepEqual(take(), [[0xC8]]);
    swipe(3000, 3050); frame(); frame(); assert.deepEqual(take(), [[0x21]]);
    drawn = []; frame(); assert.ok(!w.isOpen());
    there = false; assert.ok(!w.ask("KEY_OPEN_DRUID_MENU")); assert.ok(!w.opens(""), "no menu of the game stands for it");
});

test("the tiles come first; the button back goes to them, and from them out of the window", () => {
    const g = game(); g.open("MIKSTURY"); assert.ok(!g.texts().includes("DRUID"));
    assert.ok(g.nb.back() && g.nb.isOpen() && g.texts().includes("DRUID"));
    assert.ok(g.nb.back() && !g.nb.isOpen()); assert.equal(g.nb.back(), false, "the key is for somebody else");
    g.open("MIKSTURY"); g.nb.press(); g.nb.press(); assert.ok(g.texts().includes("DRUID"), "opened again: the tiles");
    assert.ok(g.tick().length < 1500, `${g.tick().length} things in the picture`);
});

test("the picture is made again only after a finger or when it is time to look into the bag", () => {
    const g = game(); g.open(); const first = g.tick();
    assert.ok(g.nb.tick(16, true) === first && g.nb.tick(16, true) === first);
    g.nb.touch({ x: 4096, y: 4096, phase: "down" }); const second = g.nb.tick(16, true);
    assert.ok(second !== first && g.nb.tick(16, true) === second && g.nb.tick(300, true) !== second);
});

test("the strips of a round corner and of an icon lie on whole pixels, without a gap and without lying on each other", () => {
    const g = game(); g.open();
    // as common/game/modoverlay.cpp cuts them: the panel is one color that one sees through, every pixel of it is painted once
    const seen = new Map();
    for (const e of g.tick().filter(e => e.fill && e.color === 0xF014161B)) {
        const y = Math.trunc(e.y * 1080 / 8192);
        for (let i = 0; i < Math.trunc(e.height * 1080 / 8192); ++i) seen.set(y + i, (seen.get(y + i) || 0) + 1);
    }
    const rows = [...seen.keys()].sort((a, b) => a - b);
    assert.ok(rows.length > 900 && rows.every((y, i) => i === 0 || y === rows[i - 1] + 1) && [...seen.values()].every(n => n === 1));
});
