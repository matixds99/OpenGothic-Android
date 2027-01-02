// The fire and the light of a thing that a plugin puts on a bone of the hero (New Balance: the torch in the left hand, the lantern at the thigh).
// The original engine plays C_ITEM.EFFECT of a thing in a slot. A newer app does it itself at the bone (npc.setDecor with a third argument); an older
// one only draws the thing, so here are its particles and a light where a man has his hand. Only for the things that shine by the name of
// their effect: the others would be beside their place.
"use strict";

const SHINES = /TORCH|CANDLE|LANTERN|LIGHT/, NOTHING = "UNION_NO_PARTICLES";
/// cm from the feet of a man: before him, to the left, up. The flame of a torch is above the hand
const PLACES = { "BIP01 L HAND": [35, 42, 155], ZS_LEFTHAND: [35, 42, 155], "BIP01 R HAND": [35, -42, 155], ZS_RIGHTHAND: [35, -42, 155],
    "BIP01 L THIGH": [8, 24, 85], "BIP01 R THIGH": [8, -24, 85] };
const TORCH = { light: 1200, color: "#ffc080" }, SMALL = { light: 800, color: "#ffd090" };

/// whether the app plays the effect of the thing itself
const isNative = h => typeof h.setDecor === "function" && h.setDecor.length >= 3;

/// `effects`: the object of the game or null. `effectOf(instance)`: C_ITEM.EFFECT, null while the scripts are not read
function createWornLight({ hero, effects, effectOf, log = () => { } }) {
    const lit = new Map();
    let nothing = false;

    function empty() {
        if (!nothing) { nothing = true; effects.texture(NOTHING + ".TGA", 1, 1, [0, 0, 0, 0]); effects.particles(NOTHING, { ppsvalue: 0, visname_s: NOTHING + ".TGA" }); }
        return NOTHING;
    }
    const off = l => { if (l.id !== 0) effects.remove(l.id); l.id = 0; };
    function begin(l, slot) {
        const effect = effectOf(l.instance);
        if (effect === null) return false;
        l.effect = String(effect).trim().toUpperCase();
        l.works = SHINES.test(l.effect);
        if (!l.works) return false;
        const info = effects.info(l.effect);
        l.particles = info !== null && info.particles || "";
        l.look = { ...(/TORCH/.test(l.effect) ? TORCH : SMALL), loop: true };
        if (info !== null && info.light > 0) l.look.light = info.light;
        log(`[worn] ${l.instance} on ${slot} shines: ${l.effect}, particles ${l.particles || "none"}, light ${l.look.light} cm`);
        return true;
    }
    function where(h, [front, left, up]) {
        const a = h.rotation * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
        return [h.x + c * front - s * left, h.y + up, h.z + s * front + c * left];
    }

    return {
        /// the thing on a bone now, "" for none
        set(slot, instance) {
            const l = lit.get(slot);
            if (l !== undefined && l.instance === instance) return;
            if (l !== undefined) { off(l); lit.delete(slot); }
            if (instance !== "" && effects !== null && PLACES[slot] !== undefined) lit.set(slot, { instance, effect: null, works: true, id: 0, particles: "", look: null });
        },
        tick() {
            if (lit.size === 0) return;
            const h = hero();
            if (h === null) return;
            for (const [slot, l] of lit) {
                if (!l.works || l.effect === null && !begin(l, slot)) continue;
                const at = where(h, PLACES[slot]);
                if (l.id !== 0 && effects.move(l.id, ...at)) continue;
                l.id = l.particles === "" ? 0 : effects.add(l.particles, ...at, l.look);
                if (l.id === 0) l.id = effects.add(empty(), ...at, l.look);
                if (l.id === 0) { l.works = false; log(`[worn] ${l.effect} cannot be shown`); }
            }
        },
        /// another world: its effects are gone with the old one
        enter() { for (const l of lit.values()) off(l); lit.clear(); }
    };
}

module.exports = { createWornLight, isNative };
