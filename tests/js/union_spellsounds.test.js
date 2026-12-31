// The sounds of the runes and scrolls (mods/union/lib/spellsounds.js)
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { createSpellSounds } = require("../../mods/union/lib/spellsounds.js");

function game({ infos = {}, lengths = {}, names = [] } = {}) {
    const g = { played: [], lines: [], asked: 0, place: null };
    const effects = { info: n => { ++g.asked; return infos[n] === undefined ? null : { sound: infos[n] }; },
        sound: (n, ...at) => at.length === 0 ? lengths[n] || 0 : (g.played.push([n, ...at]), true) };
    g.sounds = createSpellSounds({ effects, first: (n, f) => { g.place = [n, f]; return true; }, text: (n, at) => n === "SPELLFXINSTANCENAMES" ? names[at] : null, log: t => g.lines.push(t) });
    return g;
}

test("the Blink sounds as the teleport of the scripts, looked for once", () => {
    const g = game({ infos: { SPELLFX_TELEPORT_CAST: "NB_TELEPORT" }, lengths: { NB_TELEPORT: 900, MFX_TELEPORT_CAST: 900 } });
    g.sounds.jump(1, 2, 3);
    const asked = g.asked;
    g.sounds.jump(4, 5, 6);
    assert.deepEqual([g.played, g.asked], [[["NB_TELEPORT", 1, 2, 3], ["NB_TELEPORT", 4, 5, 6]], asked]);
});

test("a sound that is named and not there is no sound: the next one, the one of the original, or none", () => {
    const g = game({ infos: { SPELLFX_TELEPORT_CAST: "GONE", SPELLFX_TELEPORT: "" }, lengths: { MFX_TELEPORT_CAST: 900 } });
    g.sounds.jump(1, 2, 3);
    assert.equal(g.played[0][0], "MFX_TELEPORT_CAST");
    const none = game();
    assert.equal(none.sounds.jump(1, 2, 3), false);
    assert.deepEqual([none.played, none.lines], [[], ["[blink] the game has no sound of a teleport"]]);
});

test("the log tells the sound of each spell of the hero once, and the game casts it as before", () => {
    const g = game({ names: ["Light", "Firebolt", "IceCube"], infos: { SPELLFX_LIGHT: "", SPELLFX_FIREBOLT: "MFX_FIREBOLT", SPELLFX_ICECUBE: "LOST" }, lengths: { MFX_FIREBOLT: 500 } });
    const [name, cast] = g.place;
    assert.equal(name, "oCSpell::Cast");
    for (const s of [0, 1, 1, 2]) assert.equal(cast({ isPlayer: true }, [s, null, 1, 5]), undefined);
    cast({ isPlayer: false }, [1, null, 1, 5]);
    assert.deepEqual(g.lines, ["[spell] SPELLFX_LIGHT of the hero: no sound in its effect", "[spell] SPELLFX_FIREBOLT of the hero: the sound MFX_FIREBOLT", "[spell] SPELLFX_ICECUBE of the hero: the game has no sound LOST"]);
});

test("an older program without the sounds", () => {
    for (const effects of [null, {}]) {
        let cast = null;
        const s = createSpellSounds({ effects, first: (n, f) => { cast = f; } });
        assert.deepEqual([s.jump(1, 2, 3), cast({ isPlayer: true }, [1])], [false, undefined]);
    }
});
