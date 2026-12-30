// The frame of a blow of the hero that hits (oCAniCtrl_Human::HitCombo). The original works through the animation of the blow in it, and a plugin
// that hooks it does something of its own when the blow lands: a blow that goes through all the enemies in reach, the stamina that it costs.
// The game does the hit of its target itself, as before: for the hook the target stands far away after that, so it is not hit twice.
"use strict";

const CAN_HIT = 1 << 2;                                     // comboCanHit, one of the bits before comboNr (canEnableNextCombo, endCombo, comboCanHit)
const COMBO = { hitFrame: 4, endFrame: 8, from: 12, to: 16 };  // oTComboInfo, from the begin of its row
const NEVER = 1000000, AWAY = 1000000;                       // a frame that does not come; cm
const REACH = 600, MOST = 64;                               // around whom a plugin may look

/// `layout`: the fields of oCAniCtrl_Human (lib/sites.js)
function createHitFrame({ union, objects, layout, log = () => { } }) {
    const { u32, f32 } = union, ATTACK = /ATTACK/, flags = layout.comboNr - 4;
    let told = 0;
    /// call(ctrl, 0) runs the hooks. false without a blow in the model of the hero
    function run(self, target, call) {
        const ptr = objects.repaint(self, true), other = target ? objects.repaint(target, true) : 0, ctrl = objects.humanOf(ptr);
        if (ctrl === 0) return false;
        const around = objects.listAround(ptr, REACH, true, MOST);
        return objects.animated([ptr], () => {
            const blow = objects.playing(ptr).find(a => ATTACK.test(a.name));
            if (blow === undefined) return false;
            const places = [flags, layout.comboNr, layout.lastHitAniFrame, layout.hitAniID, layout.hitTarget, ...Object.values(COMBO).map(o => layout.comboInfo + o)].map(o => ctrl + o);
            const before = places.map(at => u32(at)), row = layout.comboInfo;
            // both ways: the range is measured on the ground, the angle and the parade in the air too
            const spot = other === 0 ? [] : [0xC, 0x1C].map(o => other + objects.trafo + o), stood = spot.map(at => u32(at));
            const health = around.map(p => objects.healthOf(p));
            u32(ctrl + flags, u32(ctrl + flags) & ~7 | CAN_HIT);
            u32(ctrl + layout.comboNr, 0);
            f32(ctrl + layout.lastHitAniFrame, 0);
            u32(ctrl + layout.hitAniID, blow.id);
            u32(ctrl + layout.hitTarget, other);
            for (const [name, v] of [["hitFrame", 0], ["endFrame", NEVER], ["from", NEVER], ["to", NEVER]]) u32(ctrl + row + COMBO[name], v);
            for (const at of spot) f32(at, f32(at) + AWAY);
            try { (objects.atWork || (fn => fn()))(() => call(ctrl, 0)); } finally {
                places.forEach((at, i) => u32(at, before[i]));
                spot.forEach((at, i) => u32(at, stood[i]));
            }
            for (const p of [ptr, ...(other === 0 ? [] : [other]), ...around]) objects.collectOf(p);
            const hurt = around.filter((p, i) => objects.healthOf(p) < health[i]).length;
            if (told < 5) { ++told; log(`[fight] a blow of the hero lands, the hooks have seen it (${around.length} around him${hurt === 0 ? "" : `, ${hurt} hurt`})`); }
            return true;
        });
    }
    return { run };
}

exports.createHitFrame = createHitFrame;
