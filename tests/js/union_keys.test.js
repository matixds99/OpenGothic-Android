// The keys of the keyboard for the plugins of Union (mods/union/lib/pointer.js): zCInput::KeyPressed, KeyToggled, GetState
"use strict";
const test = require("node:test");
const assert = require("node:assert");

test("the keys of the keyboard are the keys of DirectInput of the plugins", () => {
    const down = new Set(["Q", "Shift"]);
    globalThis.input = { isDown: name => down.has(name) };
    try {
        const { createPointer, dikOf } = require("../../mods/union/lib/pointer.js");
        assert.strictEqual(dikOf("Escape"), 0x01);
        assert.strictEqual(dikOf("F1"), 0x3B);
        assert.strictEqual(dikOf("A"), 0x1E);
        assert.strictEqual(dikOf("M"), 0x32);
        assert.strictEqual(dikOf("9"), 0x0A);
        assert.strictEqual(dikOf("Enter?"), 0);
        const p = createPointer({ union: {}, display: { size: () => ({}) }, views: { hasCursor: () => false, hasWindow: () => false } });
        assert.ok(p.isDown(0x10), "Q is down");
        assert.ok(p.isDown(0x2A) && !p.isDown(0x36), "a Shift is the left one: \"LSHIFT + G\" wants the right one up");
        assert.ok(!p.isDown(0x11), "W is up");
        // zCInput::GetState has numbers of actions of the game: 1 is GAME_LEFT, not Escape, 14 is GAME_END, 18 the step to the left
        assert.ok(!p.isActive(1) && !p.isActive(14) && !p.isActive(18));
        down.add("Escape");
        assert.ok(p.isActive(14) && !p.isActive(1));
        down.delete("Escape");
        assert.ok(p.withKey(0x01, () => p.isActive(14)));
        assert.ok(!p.isActive(14), "only for the call");
        assert.ok(p.isActive(0x2A), "the numbers after the actions are keys");
        // a hook that runs as if the player held some actions, and no other ones
        const LEFT = 0x20C, asIf = left => p.withActions([5, 25], left, () => [p.isActive(5), p.isActive(25), p.isActive(14), p.isDown(LEFT), p.isDown(0x10)]);
        assert.deepStrictEqual([asIf(true), asIf(false)], [[true, true, false, true, true], [true, true, false, false, true]]);
        assert.ok(!p.isActive(5) && !p.isActive(25) && !p.isDown(LEFT));
        // a key pressed: toggled in the next frame of the plugins only, and not a key of a window
        assert.strictEqual(p.key("E"), false);
        assert.ok(!p.isToggled(0x12));
        p.next();
        assert.ok(p.isToggled(0x12));
        p.next();
        assert.ok(!p.isToggled(0x12));
    } finally {
        delete globalThis.input;
    }
});
