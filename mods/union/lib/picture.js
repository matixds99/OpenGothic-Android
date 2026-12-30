// The picture of the game among the settings of the graphics: how bright it is (world.setBrightness: the light before the tonemapping, so the sky and the
// ground together) and the trails of the weapons. Without a choice of the player the picture is as bright as in the game.
"use strict";

const SECTION = "Union", LIGHT = "iBrightness", TRAILS = "bWeaponTrails";
const RANGE = { least: 100, most: 400, step: 25 };      // %
const TEXT = {
    pl: { light: "Jasność obrazu", normal: "jak w grze", times: n => `x${String(n).replace(".", ",")}, świat i niebo razem`, trails: "Smugi broni i strzał", what: "ślad ostrza przy ciosie i lecącej strzały" },
    en: { light: "Brightness of the picture", normal: "as in the game", times: n => `x${n}, the world and the sky`, trails: "Trails of weapons and arrows", what: "behind the blade in a blow and behind an arrow" }
};

/// `world` of the game or null, `value(section, key)` a setting or null, `set(id, value)` keeps one, `trails()`: the game can draw them
function createPicture({ world, value, set, trails = () => false }) {
    const able = world !== null && typeof world.setBrightness === "function";
    const read = () => { const v = value(SECTION, LIGHT), n = v === null || v === undefined || v === "" ? NaN : Number(v); return Number.isFinite(n) ? Math.max(RANGE.least, Math.min(RANGE.most, n)) : RANGE.least; };
    const hasTrails = () => { if (drawn === null) { const v = value(SECTION, TRAILS); drawn = v === null || v === undefined || v === "" || Number(v) !== 0; } return drawn; };
    let given = 100, drawn = null;      // what the game has without this mod; the choice of the trails, it is asked in every frame of a blow

    function apply() {
        const now = read();
        if (!able || now === given) return;
        given = now;
        world.setBrightness(now / 100);
    }
    return {
        apply, hasTrails,
        rows(language) {
            const t = TEXT[language] || TEXT.en, now = read();
            return [...(able ? [{ id: "light", type: "slider", label: t.light, hint: now === RANGE.least ? t.normal : t.times(now / 100), value: (now - RANGE.least) / (RANGE.most - RANGE.least) }] : []),
                ...(trails() ? [{ id: "trails", type: "switch", label: t.trails, hint: t.what, value: hasTrails() }] : [])];
        },
        change(id, now) {
            if (id === "light") {
                const x = Math.max(0, Math.min(1, Number(now) || 0));
                set(`${SECTION.toUpperCase()}.${LIGHT}`, RANGE.least + Math.round(x * (RANGE.most - RANGE.least) / RANGE.step) * RANGE.step);
                apply();
            } else if (id === "trails") { drawn = !!now; set(`${SECTION.toUpperCase()}.${TRAILS}`, now ? 1 : 0); }
        }
    };
}

module.exports = { createPicture };
