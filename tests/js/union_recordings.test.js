// The recordings of The Chronicles of Myrtana (mods/union/lib/recordings.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { useRecordings } = require("../../mods/union/lib/recordings.js");

function run(files, { result = true, old = false } = {}) {
    const calls = [], log = [];
    const music = { has: f => files.includes(f), recorded: (...a) => { calls.push(a); return result; } };
    if (old) delete music.recorded;
    return { used: useRecordings({ music, log: t => log.push(t) }), calls, log };
}

test("the edition 2.0: the first recording of the menu once, then the second one", () => {
    const { used, calls, log } = run(["02A.OGA", "02.OGA", "03.OGA"]);
    assert.deepEqual(calls, [["OGA", ["02A", "02"]]]);
    assert.equal(used.ext, "OGA");
    assert.match(log[0], /the game has them/);
});

test("the older edition is known by the game, the other games have no recordings", () => {
    for (const files of [["02.OGG", "02A.OGA", "02.OGA"], [], ["02.OGA"], ["GAMESTART.WAV", "MENU.MP3"]]) {
        const { used, calls, log } = run(files);
        assert.equal(used, null);
        assert.deepEqual([calls, log], [[], []]);
    }
    assert.equal(useRecordings({ music: null }), null);
});

test("a program without the bridge, and scripts without the recordings", () => {
    const old = run(["02A.OGA", "02.OGA"], { old: true });
    assert.equal(old.used, null);
    assert.match(old.log[0], /newer program/);
    const none = run(["02A.OGA", "02.OGA"], { result: false });
    assert.equal(none.used, null);
    assert.match(none.log[0], /cannot use them/);
});
