// The trail that a weapon leaves in the air in a blow, and the streak behind an arrow, as the original engine draws them (oCAniCtrl_Human::ShowWeaponTrail,
// oCAIArrowBase::CreateTrail). They are ribbons of the particles of the game: a point that moves leaves one that fades. The particles are not to be seen.
"use strict";

const POINTS = [0.78, 0.82, 0.86, 0.90, 0.94, 0.98];    // of the weapon from its handle to its tip: a thin band and not a sheet of the whole blade
const NEAR = 3000, OVER = 120;                          // cm from the hero, ms after the last frame of a blow
// `rate` in a second, `life` in ms, `fade` in s, `width` in cm. The light is added to the picture, so the color is dark and the peak low
const SWORD = { name: "UNION_TRAIL_SWORD", rate: 10, life: 240, fade: 0.22, width: 4, color: [150, 160, 175], peak: 0.16 };
const ARROW = { name: "UNION_TRAIL_ARROW", rate: 30, life: 300, fade: 0.3, width: 4, color: [255, 255, 255], peak: 0.55 };

/// a picture 32x4, bright in the middle, soft at its two sides
function ribbon({ color, peak }) {
    const px = [];
    for (let y = 0; y < 4; ++y) for (let x = 0; x < 32; ++x) px.push(...color, Math.floor(Math.min(1, Math.sin((x + 0.5) / 32 * Math.PI) ** 2 * peak) * 255));
    return px;
}

/// `effects` of the game or null, `own` of lib/places.js, `wanted()`: the choice of the player, `ready()`: the plugins run
function createTrails({ effects, own, hero, wanted, ready, now = Date.now, log = () => { } }) {
    const able = effects !== null && typeof effects.texture === "function";
    const swings = new Map();           // the number of a character -> {ids of the ribbons, the time of the last frame}
    const made = new Map();
    const on = () => ready() && wanted();

    function make(trail) {
        if (made.has(trail.name)) return made.get(trail.name);
        const picture = `${trail.name}.TGA`;
        const ok = effects.texture(picture, 32, 4, ribbon(trail)) && effects.particles(trail.name, {
            ppsvalue: trail.rate, ppsislooping: 1, shptype_s: "POINT", shpfor_s: "OBJECT", dirmode_s: "RAND", dirfor_s: "WORLD", lsppartavg: trail.life,
            visname_s: picture, visorientation_s: "NONE", vistexisquadpoly: 1, vistexcolorstart_s: "255 255 255", vistexcolorend_s: "255 255 255", vissizestart_s: "1 1", vissizeendscale: 1,
            visalphafunc_s: "ADD", visalphastart: 0, visalphaend: 0, trlfadespeed: trail.fade, trltexture_s: picture, trlwidth: trail.width, useemittersfor: 1
        });
        if (!ok) log(`[trail] the game did not take ${trail.name}`);
        made.set(trail.name, ok);
        return ok;
    }
    const end = id => { for (const e of swings.get(id).ids) effects.remove(e); swings.delete(id); };

    if (able) {
        own("oCAniCtrl_Human::ShowWeaponTrail", (self, [ax, ay, az, bx, by, bz]) => {
            const h = on() ? hero() : null;
            if (!h || !self || Math.hypot(self.x - h.x, self.z - h.z) > NEAR || !make(SWORD)) return undefined;
            const at = POINTS.map(k => [ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k]), was = swings.get(self.id);
            if (was !== undefined && at.every((p, i) => effects.move(was.ids[i], ...p))) { was.at = now(); return undefined; }
            if (was !== undefined) end(self.id);
            const ids = at.map(p => effects.add(SWORD.name, ...p));
            swings.set(self.id, { ids, at: now() });
            return undefined;
        });
        // an arrow with an effect of its own (fire, magic) has its light already. The game carries the effect with the arrow and ends it
        own("oCAIArrowBase::CreateTrail", (self, [name, shines, x, y, z]) => !shines && on() && make(ARROW) ? effects.add(ARROW.name, x, y, z) : undefined);
    }
    return {
        able,
        tick() { const t = now(); for (const [id, s] of [...swings]) if (t - s.at > OVER) end(id); },
        /// the effects are gone with their world
        enter() { swings.clear(); }
    };
}

module.exports = { createTrails };
