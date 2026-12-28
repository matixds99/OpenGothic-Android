// The characters far from the hero go on less often (world.setFarTicks of the game). The original engine takes those farther than 45..50 m out of the
// world (its spawn manager), OpenGothic makes all of them in every frame: New Balance and The Chronicles of Myrtana put hundreds and thousands of them
// into one world (2274 calls of Wld_InsertNpc for the mainland of Archolos), and they were the most of the frame.
"use strict";

const RANGE = 4500, STEP = 250;         // cm, ms
const CAMERA = 2000;                    // cm: a camera farther than this from the hero shows a scene, what it sees may be far from him
const LOOK = 100;                       // ms between two looks at the camera
const SECTION = "Union", KEY = "bFarCharacters";
const TEXT = { pl: ["Dalekie postacie rzadziej", "dalej niż 45 m od bohatera liczone 4 razy na sekundę, gra jest płynniejsza"],
    en: ["Far characters less often", "farther than 45 m from the hero 4 times in a second, the game is smoother"] };

/// `world`, `camera` of the game (or null), `hero()` the player or null, `value(section, key)` a setting or null
function createFarNpcs({ world, camera, hero, value = () => null, log = () => { } }) {
    const able = world !== null && typeof world.setFarTicks === "function";
    let wanted = false, on = null, waited = LOOK, setting = null, others = 0;

    function isSet() {
        if (setting === null) { const v = value(SECTION, KEY); setting = v === null || v === undefined || v === "" || Number(v) !== 0; }
        return setting;
    }
    /// the camera is with the hero; without the object of an older APK it is taken as there
    function isNear() {
        const c = camera !== null && typeof camera.state === "function" ? camera.state() : null, h = hero();
        if (c === null || h === null) return true;
        return !c.free && Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) <= CAMERA;
    }
    function apply() {
        const now = wanted && others === 0 && isSet() && isNear();
        waited = 0;
        if (now === on || !able) return;
        if (on === null && now) log("the characters farther than 45 m from the hero go on 4 times in a second");
        on = now;
        if (now) world.setFarTicks(RANGE, STEP); else world.setFarTicks(0, 0);
    }
    return {
        /// a modification with many characters: the plugins run, or its scripts have LeGo
        want(yes) { if (wanted !== yes || on === null) { wanted = yes; apply(); } },
        tick(dt) { if (wanted && (waited += dt) >= LOOK) apply(); },
        /// a player of another game came or left: what is far from the hero of this one may be near him
        player(more) { others = Math.max(0, others + more); apply(); },
        isOn: () => on === true,
        row: language => ({ label: (TEXT[language] || TEXT.en)[0], hint: (TEXT[language] || TEXT.en)[1], value: isSet() }),
        key: `${SECTION.toUpperCase()}.${KEY}`,
        /// the setting has changed
        changed() { setting = null; apply(); }
    };
}

module.exports = { createFarNpcs, RANGE, STEP };
