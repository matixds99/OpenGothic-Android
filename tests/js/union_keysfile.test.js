// The file with the keys of a plugin (mods/union/lib/keysfile.js): the buttons on the screen and the plugin mean the same keys
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { giveKeys, withKeys } = require("../../mods/union/lib/keysfile.js");

const KEYS = { KEY_SHOW_SNC: "LSHIFT + Z", KEY_SPRINT: "GRAVE ACCENT" };

test("a file with other keys: the ones of the buttons come in, the others stay, another work on the same keys is off", () => {
    const { text, changed } = withKeys("; mine\r\n[OTHER]\r\nKEY_SHOW_SNC=A\r\n[KEYS]\r\nkey_show_snc = LSHIFT + X ; old\r\nKEY_MOUNT=lshift + z\r\nKEY_MAINSTATS=B\r\n\r\n[MORE]\r\nA=1\r\n", KEYS);
    assert.equal(text, "; mine\r\n[OTHER]\r\nKEY_SHOW_SNC=A\r\n[KEYS]\r\nKEY_SHOW_SNC=LSHIFT + Z\r\nKEY_MOUNT=DISABLED\r\nKEY_MAINSTATS=B\r\n\r\nKEY_SPRINT=GRAVE ACCENT\r\n[MORE]\r\nA=1\r\n".replace("\r\n\r\nKEY", "\r\nKEY"));
    assert.deepEqual(changed, ["KEY_SHOW_SNC LSHIFT + X -> LSHIFT + Z", "KEY_MOUNT lshift + z -> DISABLED"]);
});

test("no file, an empty one, one without the section: the keys of the buttons only", () => {
    const own = "[KEYS]\r\nKEY_SHOW_SNC=LSHIFT + Z\r\nKEY_SPRINT=GRAVE ACCENT\r\n";
    assert.equal(withKeys(null, KEYS).text, own);
    assert.equal(withKeys("", KEYS).text, own);
    assert.equal(withKeys("[A]\nB=1\n", KEYS).text, `[A]\r\nB=1\r\n${own}`);
    assert.deepEqual(withKeys(own, KEYS), { text: own, changed: [] });
});

test("the plugins get it by its place in the folder; an older APK does not show the file", () => {
    const given = [], log = [], union = { file: (...a) => given.push(a), text: n => { assert.equal(n, "SYSTEM/GOTHIC_KEYS.INI"); return "[KEYS]\nKEY_SHOW_SNC=O"; } };
    giveKeys({ union, keys: KEYS, log: t => log.push(t) });
    assert.equal(given[0][0], "SYSTEM\\GOTHIC_KEYS.INI");
    assert.ok(given[0][1].includes("KEY_SHOW_SNC=LSHIFT + Z") && log[0].includes("KEY_SHOW_SNC O -> LSHIFT + Z"));
    giveKeys({ union: { ...union, text: () => null }, keys: KEYS, log: t => log.push(t) });
    assert.equal(given.length, 2);
    giveKeys({ union: {}, keys: KEYS });
});
