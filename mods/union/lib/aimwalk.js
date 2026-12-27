// The hero aims with a bow or a crossbow (oCAIHuman::BowMode). A plugin that has its own aiming there gives him the aim with the camera, and he
// walks with the string drawn: the legs are animations of a layer of their own over the aim. The game tells in every frame where the held controls
// go and whether he shoots (Scripting::Place oCAIHuman::BowMode), what he plays is chosen here.
"use strict";

const BOW = 4, CROSSBOW = 5;                               // weaponState
const WAYS = ["F", "B", "L", "R", "LF", "RF", "LB", "RB"], LEGS = /^S_C?BOW_AIM_MOVE/;
const TRY_AGAIN = 2000;                                    // ms: the animations come with the overlays of the skill
const nameOf = state => state === BOW ? "BOW" : state === CROSSBOW ? "CBOW" : "";
const playing = c => (c.animation ? c.animation() || [] : []).map(a => String(a[0]).toUpperCase());

/// the aim of a plugin: the setting that gives the hero the old way (he turns to the one in the focus), the pictures in the middle of the screen by
/// their numbers and their sides in pixels of a screen that is 1080 high
const OLD_WAY = ["AST", "AutoAIM"], PICTURE = ["AST", "aimLastTextureId"], SIDE = ["AST", "aimLastTextureSize"];
const PICTURES = ["AIM", "RETICLECROSSFOUR", "RETICLEDOT", "RETICLECIRCLECROSS", "RETICLESQUIGGLE", "RETICLETRIOUTDOT", "RETICLETRIINDOT"];
const SIDES = [80, 88, 92, 96, 100, 104, 108, 112, 116, 120, 128, 136, 144, 152, 160], NORMAL_SIDE = 1080 / 20;

/// `setting(section, key)`: a number, 0 when it is not set. `rules` are the ones of the game, `exists(picture)`
function createAimWalk({ hero, rules = null, setting = () => 0, exists = () => false, log = () => { }, clock = () => Date.now() }) {
    let on = false, asked = false, legs = "", missing = new Map(), told = false, given = "";

    /// the legs stand again, the aim goes on; without the weapon they must not go on
    function stand(c) {
        if (legs === "") return;
        const weapon = legs.startsWith("S_CBOW") ? "CBOW" : "BOW";
        legs = "";
        if (c === null) return;
        if (nameOf(c.weaponState) === weapon && c.play(`T_${weapon}_AIM_MOVE_2_AIM_STAND`)) return;
        if (c.stopAnimation) for (const way of WAYS) c.stopAnimation(`S_${weapon}_AIM_MOVE${way}`);
    }

    /// the rules of the game as the plugin has them. Again when the player has changed them
    function apply() {
        if (rules === null) return;
        const free = on && setting(...OLD_WAY) === 0, name = `${PICTURES[setting(...PICTURE)] || PICTURES[0]}.TGA`;
        const next = { freeAim: free, aimImage: free && exists(name) ? name : "", aimSize: (SIDES[setting(...SIDE)] || SIDES[0]) / NORMAL_SIDE };
        const text = JSON.stringify(next);
        if (text === given || (!free && given === "")) return;
        given = text;
        rules.configure(next);
        log(`the hero aims ${free ? "with the camera" : "at the one in his focus"}`);
    }

    return {
        /// a plugin hooks the aiming now, or no more
        hooked(is) { on = is; apply(); },
        apply,
        /// the place of the game: [way, 1: he shoots], the original shoots
        place(self, args, original) {
            asked = true;
            const way = String(args[0] || ""), shoots = (args[1] | 0) !== 0, weapon = nameOf(self.weaponState), now = playing(self);
            const aims = now.includes(`S_${weapon}AIM`), wanted = way === "" || weapon === "" ? "" : `S_${weapon}_AIM_MOVE${way}`;
            if (wanted === "") stand(self);
            // he draws the string first, then he goes. The game has turned the animation off itself: a hit, a jump
            else if ((legs !== "" || aims) && !now.includes(wanted) && !(missing.get(wanted) > clock())) {
                if (self.play(wanted)) {
                    legs = wanted;
                    if (!told) { told = true; log(`[aim] the hero walks with the bow drawn: ${wanted}`); }
                } else missing.set(wanted, clock() + TRY_AGAIN);
            }
            // an arrow from the walk needs the string drawn, else it would go without its animation
            if (!shoots || (legs !== "" && !aims)) return 0;
            return original(args);
        },
        /// a frame: the hero does not aim any more
        tick() {
            if (!asked && legs !== "") stand(hero());
            asked = false;
        },
        enter() { legs = ""; missing = new Map(); }
    };
}

exports.createAimWalk = createAimWalk;
exports.LEGS = LEGS;
