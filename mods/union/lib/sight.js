// The sight of an animal as in the original engine (oCNpc::CanSee): it looks from the top of its body to the middle of the other one. OpenGothic looks from
// the bone of the head, and a low animal (a mole rat) has it right above the ground: a small rise of the ground hid the hero, it did not notice him before a
// blow. The scripts of the Chronicles of Myrtana let a character turn only to the enemy that it sees, the smell is not enough there.
"use strict";

const SEE = "oCNpc::CanSee", FREE = "oCNpc::FreeLineOfSight", NOTICE = "oCNpc::AssessEnemy_S";
const VIEW = 90;            // degrees to each side, CanSee of the original
const LOW = 150;            // cm: a higher body has its head at the top anyway
const FAR = 1500;           // cm, PERC_DIST_MONSTER_ACTIVE_MAX, when the character does not mind enemies now
const ENEMY = 2;            // PERC_ASSESSENEMY
const NEAR = 800, LINES = 40;       // cm: a line of the log only for an enemy that is so near, and so many of them

const angleTo = (a, b) => { const d = Math.abs(a.rotation - Math.atan2(b.z - a.z, b.x - a.x) * 180 / Math.PI) % 360; return d > 180 ? 360 - d : d; };
const heightOf = c => { const b = c.body; return b && Array.isArray(b.box) ? (b.box[4] - b.box[1]) * (Array.isArray(b.scale) ? b.scale[1] : 1) : 0; };

/// `around` and `first` of lib/places.js, `ray(x, y, z, x, y, z)` of the world or null
function createSight({ around, first, ray, log = () => { } }) {
    if (ray === null) return;
    const told = new Set();
    /// one line for a character and a reason
    const note = (self, other, reason, text) => {
        const id = `${self.id} ${reason}`;
        if (!other.isPlayer || told.size >= LINES || told.has(id)) return;
        told.add(id);
        log(`[sight] ${self.name || self.instance} (${self.id}), ${Math.round(Math.hypot(self.x - other.x, self.y - other.y, self.z - other.z))} cm from the hero, ${text()}`);
    };
    const look = all => (self, [other], original) => {
        const seen = original();
        if (seen !== 0 || !self || !other || self.isPlayer) return seen;
        const far = Math.hypot(self.x - other.x, self.y - other.y, self.z - other.z);
        if (far > (typeof self.perceives === "function" ? self.perceives(ENEMY) || FAR : FAR)) return seen;
        const height = heightOf(self);
        if (height <= 0 || height > LOW) return seen;
        const angle = angleTo(self, other);
        if (!all && angle > VIEW) { if (far < NEAR) note(self, other, "back", () => `does not see him: he is ${Math.round(angle)} degrees from where it looks`); return seen; }
        const hit = ray(self.x, self.y + height, self.z, other.x, other.y + heightOf(other) / 2, other.z);
        if (hit === null || hit === undefined) { note(self, other, "over", () => `sees him over what is before its head (${Math.round(height)} cm high)`); return 1; }
        if (far < NEAR) note(self, other, "wall", () => `does not see him: ${hit.object ? "an object" : "the ground or a wall"} is ${Math.round(Math.hypot(hit.x - self.x, hit.z - self.z))} cm from it`);
        return seen;
    };
    around(SEE, look(false));
    around(FREE, look(true));
    first(NOTICE, (self, [other]) => { if (self && other && !self.isPlayer) note(self, other, "notice", () => "notices him"); return undefined; });
}

exports.createSight = createSight;
