// The camera with the plugins of Union (mods/union/lib/camera.js): the camera of a scene that goes round without a target looks at
// the middle of its way or at the hero, the camera of a dialog looks at the two from the direction between them, from a side with room.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createCamera, roundWay } = require("../../mods/union/lib/camera.js");

function fakeCamera(state, space = () => 1) {
    const calls = [];
    return {
        calls,
        state: () => state,
        look: (...a) => { calls.push(["look", ...a]); return true; },
        lookAt: (...a) => { calls.push(["lookAt", ...a]); return true; },
        space: (...a) => space(...a),
        point: npc => ({ x: npc.x, y: npc.y + 160, z: npc.z })
    };
}
const round = [[0, 0, 0, 1, 0, 0], [500, 0, 0, 1, 0, 0], [500, 0, 500, 1, 0, 0], [0, 0, 500, 1, 0, 0]];

test("a scene without a target that goes round: the middle of its way, the hero inside it", () => {
    assert.deepStrictEqual(roundWay({ targets: 0, way: round }), { min: { x: 0, y: 0, z: 0 }, max: { x: 500, y: 0, z: 500 } });
    assert.strictEqual(roundWay({ targets: 1, way: round }), null);
    assert.strictEqual(roundWay({ targets: 0, way: round.map((k, i) => [...k.slice(0, 3), i, 0, 0]) }), null);

    const state = { cutscene: true, free: false, scene: { name: "INTRO", targets: 0, way: round }, talk: null };
    let hero = { x: 2000, y: 0, z: 2000 };
    const cam = fakeCamera(state), c = createCamera(cam, () => hero);
    c.frame();
    assert.deepStrictEqual(cam.calls.pop(), ["lookAt", 250, -150, 250]);
    hero = { x: 100, y: 10, z: 100 };
    c.frame();
    assert.deepStrictEqual(cam.calls.pop(), ["lookAt", 100, 170, 100]);

    state.scene = { name: "OTHER", targets: 2, way: round };
    c.frame();
    assert.strictEqual(cam.calls.length, 0);
});

test("a dialog: the camera looks at the middle of the two, the free side when the asked one is at a wall", () => {
    const state = { cutscene: false, free: false, scene: null,
        talk: { player: { x: 0, y: 0, z: 0 }, partner: { x: 200, y: 0, z: 0 }, playerSpeaks: false } };
    const hero = { x: 0, y: -100, z: 0, rotation: 0 };
    const cam = fakeCamera(state), c = createCamera(cam, () => hero);
    c.frame();
    const [what, x, y, z, tx, ty, tz] = cam.calls.pop();
    assert.strictEqual(what, "look");
    assert.deepStrictEqual([tx, ty, tz], [100, 50, 0]);
    assert.ok(Math.abs(Math.hypot(x - tx, z - tz) - 200) < 0.01 && y === 50);

    // a wall behind the asked side: another side with room
    const walled = fakeCamera(state, (x0, y0, z0, x1, y1, z1) => (z1 - z0) < -10 ? 0.1 : 1);
    createCamera(walled, () => hero).frame();
    const l = walled.calls.pop();
    assert.ok(l[3] - l[6] >= 0, "the camera is on the side with room");

    // no dialog: the game keeps its camera
    state.talk = null;
    c.frame();
    assert.strictEqual(cam.calls.length, 0);
});

test("a partner far away: the camera looks at the face of the hero", () => {
    const state = { cutscene: false, free: false, scene: null,
        talk: { player: { x: 0, y: 100, z: 0 }, partner: { x: 3000, y: 0, z: 0 }, playerSpeaks: true } };
    const cam = fakeCamera(state);
    createCamera(cam, () => ({ x: 0, y: 0, z: 0, rotation: 90 })).frame();
    const [, x, , z, tx, ty, tz] = cam.calls.pop();
    assert.deepStrictEqual([tx, ty, tz], [0, 150, 0]);
    assert.ok(Math.abs(Math.hypot(x, z) - 220) < 0.01 && z > 0, "in front of the hero");
});

test("a menu of the hero alone (the rune of the teleport): the camera stays where it was behind him, not over his head", () => {
    const state = { cutscene: false, free: false, scene: null, mode: "Normal", x: -300, y: 200, z: 0, target: { x: 0, y: 150, z: 0 }, talk: null };
    const hero = { x: 0, y: 0, z: 0, rotation: 0 }, near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.01, `${a} is not ${b}`));
    const cam = fakeCamera(state), c = createCamera(cam, () => hero);
    c.frame(); assert.strictEqual(cam.calls.length, 0);
    // the camera of the game goes up, the one of the mod does not
    Object.assign(state, { mode: "Dialog", x: 0, y: 500, talk: { player: { x: 0, y: 160, z: 0 }, partner: { x: 0, y: 160, z: 0 }, playerSpeaks: true } });
    c.frame(); c.frame();
    assert.strictEqual(cam.calls.length, 2);
    near(cam.calls[0].slice(1), [-300, 200, 0, 0, 150, 0]); near(cam.calls[1].slice(1), [-300, 200, 0, 0, 150, 0]);
    // the hero has turned meanwhile: it is behind him all the same
    const talk = state.talk; state.talk = null; c.frame(); state.talk = talk; hero.rotation = 90; c.frame();
    near(cam.calls.pop().slice(1), [0, 200, -300, 0, 150, 0]);
    // nothing is known of the camera before: behind him, nearer with a wall
    const fresh = fakeCamera(state); createCamera(fresh, () => ({ x: 0, y: 0, z: 0, rotation: 0 })).frame();
    near(fresh.calls.pop().slice(1), [-300, 190, 0, 0, 190, 0]);
    const wall = fakeCamera(state, () => 0.5); createCamera(wall, () => ({ x: 0, y: 0, z: 0, rotation: 0 })).frame();
    near(wall.calls.pop().slice(1), [-137.5, 190, 0, 0, 190, 0]);
});
