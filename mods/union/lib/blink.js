// The Blink: with its rune or its scroll in the hand the hero stands at another place at once. A plugin looks where the camera looks while a key is held
// and jumps with the mouse. A phone has none of the two, so here two quick taps show the place, with the rules of the plugin: 30 m from the camera, a
// ground that is not steep, 60 mana for the rune and 30 for the scroll, and the scroll is used up. The game does not cast the spell itself.
"use strict";

const RUNE = "ITRU_BLINK", SCROLL = "ITSC_BLINK", MAGE = 6, COST = { [RUNE]: 60, [SCROLL]: 30 };
const REACH = 3000, FLAT = Math.cos(49 * Math.PI / 180);     // cm; the normal of the ground up to 49 degrees
const TWICE = 450, NEAR = 0.08 * 8192, WIDE = 16 / 9;        // two taps: ms, a part of the height of the screen
const KNEE = 40, HEAD = 170;                                 // cm: the room for the body
const EFFECT = "SPELLFX_TELEPORT_CASTNOSOUND", FORBIDDEN = "RX_BLOCKBLINK", PUT_AWAY = "UNION_PUT_AWAY";
const TEXTS = {
    pl: { mana: "Za mało many.", far: "Za daleko.", ground: "Nie można się tam przenieść." },
    en: { mana: "Not enough mana.", far: "Too far.", ground: "You cannot get there." }
};

/// `call(name, ...)`: a function of the scripts (lib/scriptcalls.js). `ray(x, y, z, tx, ty, tz)`: what is in the way, as world.ray. `effect(name, x, y, z)`, `sound(x, y, z)`: the one of the jump (lib/spellsounds.js), `variable(name)`: a number of the scripts or null
function createBlink({ hero, ray, effect, sound = () => false, call, variable, say, language, clock = () => Date.now(), log = () => { } }) {
    let last = null;

    function jump(h, item, e) {
        const t = TEXTS[language()] || TEXTS.en, cost = COST[item];
        if (variable(FORBIDDEN)) return say(t.ground);
        if (h.mana < cost) return say(t.mana);
        const from = [e.fromX, e.fromY, e.fromZ], to = [e.dirX, e.dirY, e.dirZ].map((d, i) => from[i] + d * REACH);
        const p = ray(...from, ...to);
        if (!p) return say(t.far);
        if (p.ny < FLAT || ray(p.x, p.y + KNEE, p.z, p.x, p.y + HEAD, p.z)) return say(t.ground);
        const old = [h.x, h.y, h.z];
        if (!h.setPosition(p.x, p.y, p.z)) return say(t.ground);
        h.setMana(h.mana - cost);
        if (item === SCROLL) { h.removeItem(SCROLL, 1); if (h.itemCount(SCROLL) === 0) call(PUT_AWAY, h); }
        effect(EFFECT, ...old); effect(EFFECT, p.x, p.y, p.z); sound(p.x, p.y, p.z);
        log(`[blink] ${item}: ${Math.round(Math.hypot(p.x - old[0], p.y - old[1], p.z - old[2]) / 100)} m, ${cost} mana`);
    }

    return {
        /// a tap on a free place of the game (touch:world)
        tap(e) {
            const h = hero(), item = h ? String(h.handItem || "").toUpperCase() : "", now = clock();
            if (!h || h.dead || h.unconscious || h.talking || h.weaponState !== MAGE || COST[item] === undefined) { last = null; return; }
            const twice = last !== null && now - last.at <= TWICE && Math.hypot((e.x - last.x) * WIDE, e.y - last.y) <= NEAR;
            last = twice ? null : { at: now, x: e.x, y: e.y };
            if (twice) jump(h, item, e);
        }
    };
}

exports.createBlink = createBlink;
