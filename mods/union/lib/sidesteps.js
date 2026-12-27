// The acrobatic hero of a plugin (HUMANS_ACROBATIC.MDS, zCRigidBody::SetVelocity): his step to the side is a roll that ends in the run. One press of
// the key is one roll, as on a PC: here the held key began the next one when the first one was over, and a roll went 4 m and not 2.75 m.
"use strict";

const OVERLAY = "HUMANS_ACROBATIC.MDS", ROLL = /^T_(1H|2H|FIST|MAG|BOW|CBOW)?RUNSTRAFE[LR]$/;
const SCALE = 275 / 394;                                    // the way of a roll on a PC, and the way of its animation
const BEGINS = 3;                                           // frames until a roll that has been asked for plays

function createSideSteps({ hero, log = () => { } }) {
    let side = 0, seen = false, asked = false, acrobat = false, scaled = 0, told = 0;
    const rolls = c => (c.animation ? c.animation() || [] : []).some(a => ROLL.test(String(a[0]).toUpperCase()));
    const scale = (c, k) => { if (c !== null && c.setMoveScale) c.setMoveScale(k); };
    return {
        /// the place of the game, in every frame of the held key: [-1 left, 1 right]
        place(self, args, original) {
            asked = true;
            const now = args[0] | 0;
            if (now !== side) {
                side = now; seen = false;
                acrobat = (self.overlays || []).some(o => String(o).toUpperCase() === OVERLAY);
                if (acrobat) { if (scaled === 0) scale(self, SCALE); scaled = BEGINS; }
            }
            if (!acrobat) return original(args);
            if (rolls(self)) seen = true;
            else if (seen) {
                if (told < 3) { ++told; log("[roll] the key is still held: one press is one roll"); }
                return 0;
            }
            return original(args);
        },
        tick() {
            if (!asked) side = 0;
            asked = false;
            if (scaled === 0) return;
            const c = hero();
            if (c !== null && rolls(c)) scaled = 1;
            else if (--scaled === 0) scale(c, 1);
        },
        enter() { side = 0; seen = false; if (scaled !== 0) { scaled = 0; scale(hero(), 1); } }
    };
}

exports.createSideSteps = createSideSteps;
