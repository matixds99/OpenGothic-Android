// The window of the button "NB" (mods/union/lib/nbwindow.js): its parts, what a finger does in them, and the window about the shapes of a druid
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createNbWindow, nbScript } = require("../../mods/union/lib/nbwindow.js");
const { createNbTools, toolScript } = require("../../mods/union/lib/nbtools.js");
const { createItemUse } = require("../../mods/union/lib/itemuse.js");
const { createWindows } = require("../../mods/union/lib/windows.js");

const POTION = 1 << 7;
function game(size = { width: 2400, height: 1080 }) {
    const g = { said: [], did: [], used: [], on: true, skips: false, orders: true, wisp: null, fns: {}, there: { gods: false, recipes: false, snc: true, ammo: true, summons: true, calm: true }, grows: true, weapon: null, target: null, wait: 0, creatures: [], logs: [],
        vars: { RX_DRUID_CURRENTTRFINDEX: 0, RX_DRUID_TRF_2: 1 }, things: [{ instance: "ITPO_HEALTH", name: "x", description: "Esencja lecznicza", count: 5, category: POTION, flags: 0, useFunction: "U" }, { instance: "ITMI_ORE", name: "Ruda", count: 9, category: 1, flags: 0 }] };
    g.hero = { valid: true, compatibilityState: {}, animation: () => [["S_RUN", 0, 0, 0]], itemCount: n => g.things.find(i => i.instance === n).count, useItem(n) { g.used.push(n); --g.things.find(i => i.instance === n).count; g.nb.used(); return true; } };
    const screen = { models: true, size: () => size, hasImage: () => true, textSize: x => ({ width: x.length * 60, height: 230 }) }, call = (n, ...a) => { g.did.push([n, ...a]); if (n === "UNION_DRUID_SHAPE") g.vars.RX_DRUID_CURRENTTRFINDEX = a[0]; return n === "UNION_ITEM_LOOK" ? "1|0|0|0|P.3DS" : undefined; };
    g.nb = createNbWindow({
        screen, language: () => "pl", hero: () => g.hero, bag: () => g.things, variable: n => g.vars[n] === undefined ? null : g.vars[n], text: n => `<${n}>`, call, wanted: id => id === "nb" ? g.on : g.orders,
        tools: createNbTools({ hero: () => g.hero, variable: n => g.vars[n] === undefined ? null : g.vars[n], has: n => g.fns[n] !== undefined, call: (n, ...a) => { g.did.push([n, ...a]); return g.fns[n] && g.fns[n](...a); } }),
        wisp: { exists: () => g.wisp !== null, can: () => g.wisp.can, on: () => g.wisp.on, call: on => { g.wisp.on = on; g.did.push(["wisp", on]); }, talk: () => { g.did.push(["talk"]); return g.wisp.why || ""; }, counts: () => g.wisp.counts || null, names: () => ["", "Jagoda goblina", "", "", ""], learned: () => g.wisp.learned === true, show: n => g.did.push(["show", n]) },
        recipes: { exists: () => g.there.recipes, open: () => g.did.push(["recipes"]) }, say: t => g.said.push(t), log: t => g.logs.push(t),
        uses: createItemUse({ screen, hero: () => g.hero, call, indexOf: () => 7, refuse: () => g.said.push("no") }),
        keys: { hasAmmo: () => g.there.ammo, ammo: () => g.weapon, chooseAmmo: (kind, k) => g.did.push([kind, k.item]), growth: { exists: () => g.there.snc, can: () => g.grows, open: () => g.did.push(["snc"]) }, gods: { exists: () => g.there.gods, open: () => g.did.push(["gods"]) },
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
    g.hero.dead = true; g.tick(); assert.deepEqual(g.nb.buttons(false), []); assert.equal(g.nb.buttons(true).length, 2, "the editor of the buttons");
    g.hero.dead = false; g.on = g.orders = false; g.tick(); assert.deepEqual([g.nb.buttons(false), g.nb.buttons(true)], [[], []]);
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
        assert.deepEqual(["SnC", "BEŁTY", "CELOWANIE", "MIKSTURY", "DRUID"].filter(t => !g.texts().includes(t)), []);
        check("the tiles");
        g.nb.press("summons"); assert.ok(g.texts().includes("PRZYWOŁAŃCY")); check("the orders"); g.nb.press("summons");
        g.open(); for (const part of ["BEŁTY", "CELOWANIE", "MIKSTURY", "DRUID"]) {
            g.tap(part);
            check(part);
        }
    }
    const g = game(); g.there.snc = false; delete g.vars.RX_DRUID_CURRENTTRFINDEX; g.open();
    const t = g.texts(); assert.ok(t.includes("AMUNICJA") && t.includes("CELOWANIE") && !t.includes("SnC") && !t.includes("DRUID"));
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

    g.nb.close(); g.tick(); assert.equal(g.nb.buttons(false).length, 1, "no creature, no button for it"); assert.equal(g.nb.buttons(true).length, 2);
    g.creatures = [{ name: "Golem", health: 20, maxHealth: 100 }]; g.did.length = 0; g.tick();
    assert.deepEqual(g.nb.buttons(false)[1], { slot: 2, id: "summons", text: "STWORY", on: false });
    g.orders = false; g.tick(); assert.equal(g.nb.buttons(false).length, 1); g.orders = true; g.tick();
    g.nb.press("summons"); assert.ok(g.nb.buttons(false)[1].on && !g.nb.buttons(false)[0].on && !g.texts().includes("<"), "its orders at once");
    g.tap("ATAK"); assert.ok(g.nb.isOpen(), "no target yet");
    g.tap("AKTYWNI"); g.target = { name: "Wilk" }; assert.ok(g.texts().includes("na twój cel: Wilk")); g.tap("ATAK"); assert.ok(!g.nb.isOpen());
    g.wait = 12; g.nb.press("summons"); assert.ok(g.texts().includes("za 12 s")); g.nb.press(); assert.ok(g.texts().includes("NEW BALANCE"), "the other button"); g.nb.press("summons"); g.tap("ODEŚLIJ"); assert.ok(!g.nb.isOpen());
    g.nb.press("summons"); assert.ok(g.nb.back() && !g.nb.isOpen(), "the button back does not go to the tiles"); g.on = false; g.tick(); g.nb.press("summons"); assert.ok(g.texts().includes("ATAK"), "without the button NB"); g.nb.close(); g.on = true; g.open();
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
    // the arrow is beside the window; the last page has none to the right, so a finger there is one beside the window
    g.open("MIKSTURY"); const right = () => { const all = g.tick().filter(p => p.fill && p.color === 0xF014161B), x = Math.max(...all.map(p => p.x + p.width)); return x; };
    const place = right() - 200; tapAt(place, 4096);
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

test("more than six tiles: an arrow beside the window, a finger that wipes, and the grey tiles last", () => {
    const g = game(); g.there.recipes = g.there.gods = true; g.grows = false; g.fns.RX_QUICKPANEL_TORCH = () => { }; g.open();
    let t = g.texts(); assert.ok(t.includes("1 / 2") && t.includes("PRZEPISY") && !t.includes("SnC") && !t.includes("DRUID"), t.join());
    const wipe = (from, to) => { g.nb.touch({ x: from, y: 4000, phase: "down" }); g.nb.touch({ x: to, y: 4050, phase: "move" }); g.nb.touch({ x: to, y: 4050, phase: "up" }); };
    wipe(5000, 3000); t = g.texts(); assert.ok(t.includes("2 / 2") && t.includes("SnC") && t.includes("DRUID") && !t.includes("PRZEPISY"));
    wipe(5000, 3000); assert.ok(g.texts().includes("2 / 2"), "there is no third one");
    g.open("DRUID"); g.nb.back(); assert.ok(g.texts().includes("2 / 2"), "back to the same page"); wipe(3000, 5000); assert.ok(g.texts().includes("1 / 2"));
    g.tap("PRZEPISY"); assert.deepEqual([g.did.pop(), g.nb.isOpen()], [["recipes"], false]);
    g.open(); wipe(3000, 3200); assert.ok(g.nb.isOpen() && g.texts().includes("1 / 2"), "too short");
});

test("the style of fighting: what the skill and the growth allow, and the scripts do it", () => {
    const g = game(); Object.assign(g.vars, { RX_LASTANIM_1H: 1, RX_LASTANIM_2H: 0, EQUIPEDINDEX_1H: 0, EQUIPEDINDEX_2H: 0 }); let full = 0, panel = 0, works = true;
    Object.assign(g.fns, { UNION_FIGHT: () => "0 10 64 95 0 0", UNION_QUICKPANEL: n => { panel = n; }, RX_QUICKPANEL_CHANGEANIM: () => { if (works) g.vars[g.vars.EQUIPEDINDEX_1H === 1 ? "RX_LASTANIM_1H" : "RX_LASTANIM_2H"] = panel; }, RX_ISFULLSNC: () => full, RX_GETLEARNEDANIMLEVEL_ASNC: () => 1 });
    g.open("STYL WALKI"); assert.ok(g.texts().includes("Załóż broń białą."));
    g.vars.EQUIPEDINDEX_1H = 1; let t = g.texts(); assert.ok(t.includes("Broń jednoręczna: 64%") && t.includes("od 90%") && t.includes("używany"), t.join());
    g.tap("MISTRZ"); assert.deepEqual([g.vars.RX_LASTANIM_1H, g.said.pop()], [1, "od 90%"]);
    g.tap("EKSPERT"); assert.deepEqual([g.vars.RX_LASTANIM_1H, g.said.length, g.nb.isOpen()], [2, 0, true]);
    works = false; g.tap("NOWICJUSZ"); assert.deepEqual([g.vars.RX_LASTANIM_1H, g.said.pop()], [2, "Teraz nie można."], "in a blow"); works = true;
    full = 1; g.vars.RX_LASTANIM_1H = 1; t = g.texts(); assert.ok(t.some(x => x.startsWith("jeszcze")), t.join()); g.tap("EKSPERT"); assert.deepEqual([g.vars.RX_LASTANIM_1H, g.said.pop()], [1, "jeszcze nienauczony"]);
    g.vars.EQUIPEDINDEX_1H = 0; g.vars.EQUIPEDINDEX_2H = 1; full = 0; assert.ok(g.texts().includes("Broń dwuręczna: 95%")); g.tap("MISTRZ"); assert.equal(g.vars.RX_LASTANIM_2H, 3);
    g.vars.AIV_ORCWEAPONEQUIP = 1; assert.ok(g.texts().includes("Załóż broń białą."));
    g.vars.AIV_ORCWEAPONEQUIP = 0; Object.assign(g.fns, { RX_ISEXP1SCRIPTSACTIVE: () => 1, GETQUICKPANEL_WEAPONANIMCHOICE: (one, n) => `Wybrano: Miecz, poziom ${n}`, RX_QUICKPANEL_CHANGEANIMNEW: () => { g.vars.RX_LASTANIM_2H = panel; } }); g.vars.ANIM_2H_INDEX_02 = 2;
    t = g.texts(); assert.ok(t.includes("PODSTAWOWY") && !t.includes("MISTRZ")); g.tap(t.find(x => x.endsWith("poziom 2") || x === "poziom 2" || x.includes("Miecz"))); assert.equal(g.vars.RX_LASTANIM_2H, 2);
});

test("the tools: only what is in the bag, not in the water and not with a weapon in the hand", () => {
    const g = game(); for (const n of ["TORCH", "LIGHTER", "WEAPONSHARP", "SLEEPBAG", "FISHING", "RESSURECT"]) g.fns[`RX_QUICKPANEL_${n}`] = () => { };
    g.things.push({ instance: "ITLSTORCH", name: "Pochodnia", count: 4, category: 1, flags: 0 }, { instance: "ITMI_SLEEPSACK", name: "x", count: 1, category: 1, flags: 0 }); g.hero.weaponState = 0;
    const last = () => g.did.filter(d => d[0].startsWith("RX_Q")).map(d => d[0]);
    g.open("NARZĘDZIA"); g.tap("WĘDKA"); assert.deepEqual([g.said.pop(), last()], ["WĘDKA: nie masz", []]);
    g.tap("POCHODNIA"); assert.deepEqual([last(), g.nb.isOpen()], [["RX_QUICKPANEL_TORCH"], false]);
    g.hero.weaponState = 3; g.open("NARZĘDZIA"); g.tap("ŚPIWÓR"); assert.deepEqual([g.said.pop(), last().length], ["Najpierw schowaj broń.", 1]);
    g.hero.weaponState = 0; g.hero.animation = () => [["S_SWIM", 0, 0, 5]]; g.tap("ŚPIWÓR"); assert.deepEqual([g.said.pop(), last().length], ["Teraz nie można.", 1]);
    const sc = names => ({ find: n => names.includes(n) ? {} : null });
    assert.match(toolScript(sc(["RX_QUICKPANELSUBINDEX"])), /UNION_QUICKPANEL\(var int n\)/); assert.equal(toolScript(sc([])), "");
});

test("the wisp of the amulet: one tap calls it, then the tile has a page; grey without the amulet", () => {
    const g = game(); g.wisp = { can: false, on: false }; g.open();
    const look = () => { if (!g.nb.isOpen()) g.open(); if (!g.texts().includes("OGNIK")) { g.nb.touch({ x: 5000, y: 4000, phase: "down" }); g.nb.touch({ x: 3000, y: 4000, phase: "up" }); } return g.texts(); };
    assert.ok(look().includes("nie masz amuletu")); g.tap("OGNIK"); assert.ok(g.nb.isOpen() && g.did.length === 0);
    g.wisp.can = true; assert.ok(look().includes("dotknij, żeby przywołać")); g.tap("OGNIK"); assert.deepEqual([g.did, g.nb.isOpen()], [[["wisp", true]], false]);
    g.wisp.can = false; assert.ok(look().includes("przywołany"), "a called one can be sent away"); g.tap("OGNIK"); assert.ok(g.nb.isOpen() && g.nb.asksWisp()); assert.ok(g.texts().includes("Ognik liczy, co zostało w lokacji..."));
    g.wisp.counts = { plants: 712, rare: 2, plates: 8, kinds: [0, 2, 0, 0, 0, 8] };
    assert.deepEqual(["712", "Rzadkie rośliny", "Tabliczki", "korzeń", "POROZMAWIAJ"].filter(x => !g.texts().includes(x)), []); g.tap("Tabliczka"); assert.ok(g.nb.isOpen(), "not learned yet");
    g.wisp.learned = true; g.tap("korzeń"); assert.ok(g.nb.isOpen(), "there is none"); g.tap("goblina"); assert.deepEqual([g.did.pop(), g.nb.isOpen(), g.nb.asksWisp()], [["show", 2], false, false]);
    look(); g.tap("OGNIK"); g.wisp.why = "weapon"; g.tap("POROZMAWIAJ"); assert.deepEqual([g.said.pop(), g.nb.isOpen()], ["Najpierw schowaj broń.", true]); g.wisp.why = ""; g.tap("POROZMAWIAJ"); assert.ok(!g.nb.isOpen());
    look(); g.tap("OGNIK"); g.tap("ODEŚLIJ"); assert.deepEqual([g.did.pop(), g.nb.isOpen()], [["wisp", false], false]);
});
