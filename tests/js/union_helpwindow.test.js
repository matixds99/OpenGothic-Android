// The help of New Balance with a finger (mods/union/lib/helpwindow.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHelpWindow } = require("../../mods/union/lib/helpwindow.js");

const WHITE = 0xFFFFFFFF, GREEN = 0xFF00FF00;
/// the window as the plugin does it: the text in the corner once, 7 subjects, 5 pages, a key counts when it was up before
function make({ keys = {}, texts = true, allowed = true, opens = true } = {}) {
    const p = { open: false, subject: 0, page: 0, hint: true, pressed: [], log: [], ready: true, closed: 0, allowed };
    let down = [], before = [];
    p.w = createHelpWindow({
        text: n => !texts ? null : n === "RX_STR_HELP_SHOW_START" ? "Menu pomocy" : n === "RX_STR_HELP_MENU" ? "Menu pomocy" : null, setting: k => keys[k],
        press: k => { down = k; p.pressed.push(k); }, ready: () => p.ready, allowed: () => p.allowed, close: () => { ++p.closed; }, log: t => p.log.push(t)
    });
    p.frame = (n = 1) => {
        for (let i = 0; i < n; ++i) {
            before = down; down = []; p.w.before();
            const is = k => down.includes(k) && !before.includes(k), key = keys.KEY_SHOW_HELP === "J" ? 0x24 : 0x23;
            if (!p.open) { if (opens && is(key)) { p.open = true; p.hint = false; } }
            else if (is(0xD0)) p.subject = (p.subject + 1) % 7; else if (is(0xC8)) p.subject = (p.subject + 6) % 7;
            else if (is(0xCD)) ++p.page; else if (is(0xCB)) --p.page; else if (is(1)) p.open = false;
            p.w.after(p.open ? [{ image: "LOG_PAPER.TGA", x: 409, y: 409 }, { text: "Menu pomocy", x: 3600, y: 851, color: WHITE }, { text: "Zamknij: ESC", x: 5569, y: 7043, color: WHITE },
                ...[0, 1, 2, 3, 4, 5, 6].map(s => ({ text: `Temat ${s}`, x: 998, y: 1440 + 442 * s, color: s === p.subject ? GREEN : WHITE })),
                { text: "|", x: 2915, y: 1146, color: WHITE }, { text: "Tekst", x: 3062, y: 1440, color: WHITE }]
                : [{ text: "FPS: 60", x: 1, y: 1, color: WHITE }, ...(p.hint ? [{ text: "Menu pomocy: H", x: 7300, y: 900, color: GREEN }] : [])]);
        }
        return p;
    };
    p.finger = (x, y, x2 = x, y2 = y) => { p.w.touch({ x, y, phase: "down" }); p.w.touch({ x: x2, y: y2, phase: "move" }); p.w.touch({ x: x2, y: y2, phase: "up" }); return p.frame(16); };
    return p.frame();
}

test("a tap on the text in the corner opens the help, a tap beside it does not", () => {
    const p = make();
    assert.equal(p.w.tap({ x: 4000, y: 4000 }), false);
    assert.equal(p.w.tap({ x: 7500, y: 960 }), true);
    p.frame(3);
    assert.deepEqual([p.open, p.w.isOpen(), p.pressed], [true, true, [[0x23]]]);
    assert.equal(p.w.tap({ x: 7500, y: 960 }), false, "the text is gone");
    const own = make({ keys: { KEY_SHOW_HELP: "J" } });
    own.w.tap({ x: 7500, y: 960 }); own.frame(3);
    assert.equal(own.open, true, "the key of the player");
});

test("a finger chooses a subject and turns the pages", () => {
    const p = make();
    p.w.tap({ x: 7500, y: 960 }); p.frame(3);
    p.finger(1500, 3700); assert.equal(p.subject, 5);
    p.finger(1500, 1950); assert.equal(p.subject, 1);
    p.finger(1500, 1950); assert.equal(p.subject, 1, "the same one");
    p.finger(1500, 6500); assert.equal(p.subject, 1, "under the last one there is nothing");
    p.finger(7000, 4000); p.finger(7000, 4000); assert.equal(p.page, 2);
    p.finger(4000, 4000); assert.equal(p.page, 1);
    p.finger(6000, 4000, 4500, 4100); assert.equal(p.page, 2, "a swipe to the left");
    p.finger(4500, 4000, 6000, 4100); assert.equal(p.page, 1);
    p.finger(5000, 3000, 5100, 5000); assert.deepEqual([p.page, p.subject], [1, 1], "up and down is nothing");
});

test("the row in the settings of the mod opens the help when the game goes on, again and again", () => {
    const p = make();
    assert.equal(p.w.exists(), true);
    p.hint = false; p.ready = false;
    p.w.ask(); p.frame(5);
    assert.deepEqual([p.closed, p.open], [1, false], "the menu is still there");
    assert.match(p.w.row("pl")[1], /wróć do gry/);
    p.ready = true; p.frame(3);
    assert.equal(p.w.isOpen(), true);
    p.open = false; p.frame(2);
    assert.equal(p.w.isOpen(), false);
    p.w.ask(); p.frame(3);
    assert.equal(p.w.isOpen(), true);
    p.w.newGame(); assert.equal(p.w.isOpen(), false);
});

test("before the first talk with Xardas the plugin has no help, a mod without its texts never", () => {
    const p = make({ allowed: false });
    p.w.ask(); p.frame(3);
    assert.deepEqual([p.closed, p.pressed], [0, []]);
    assert.match(p.w.row("pl")[1], /Xardasem/);
    assert.match(p.w.row("de")[1], /Xardas/);
    const other = make({ texts: false });
    assert.deepEqual([other.w.exists(), other.w.tap({ x: 7500, y: 960 }), other.w.isOpen()], [false, false, false]);
    const shut = make({ opens: false });
    shut.w.ask(); shut.frame(70);
    assert.ok(shut.log.includes("the plugin has not opened its help"));
});
