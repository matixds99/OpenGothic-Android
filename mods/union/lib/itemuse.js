// A thing of the bag that a window of this mod uses (lib/wheel.js, lib/nbwindow.js): the hero drinks or eats it as from the bag, and its picture.
"use strict";

const AGAIN = 150, TIMES = 6;           // ms: the hero has to stand for a potion, so one that he did not take is tried again
const LOOK = "UNION_ITEM_LOOK";         // a function of the scripts, lib/wheel.js puts it into them

const ready = h => h !== null && h.valid !== false && !h.dead && !h.unconscious && !h.talking;
function busy(h) {
    const s = h.compatibilityState;
    return !!h.casting || !!s && (s.swimming || s.diving || !!s.mob);
}
/// what he plays is of standing (BS_STAND); an older app does not say it
const stands = h => typeof h.animation !== "function" || h.animation().every(l => (l[3] & 31) === 0);

/// `call(name, index)`: a function of the scripts, undefined without it; `indexOf(instance)`: the number of the instance or null; `refuse()`: the player hears that it is not possible now
function createItemUse({ screen, hero, call, indexOf, refuse, note = () => { } }) {
    const looks = new Map();
    let trying = null;

    /// The hero stands still for a potion: when he ran, the game only stops him, and the thing is used a moment later. `used` tells that it was. The
    /// game has taken one from a hero that stood, whatever it says: it is never asked twice then
    function take() {
        const h = hero(), x = trying;
        if (!ready(h) || busy(h) || h.itemCount(x.instance) !== x.count) { trying = null; return; }
        x.wait = 0; --x.left;
        const still = stands(h);
        if (!still && x.left < TIMES - 1 && x.left > 0) return;
        const taken = h.useItem(x.instance);
        if (trying !== x) { note(`${x.instance} is used`); return; }
        if (taken && x.scripts && !still && x.left > 0) return;
        trying = null;
        if (!taken || x.scripts && !still) refuse();
    }
    return {
        /// `i`: a thing of focus.items
        use(i) { trying = { instance: i.instance, count: hero().itemCount(i.instance), left: TIMES, wait: 0, scripts: !!i.useFunction }; take(); },
        tick(dt) { if (trying !== null && (trying.wait += dt) >= AGAIN) take(); },
        /// the scripts have used a thing of the hero (the event "player:use")
        used() { trying = null; },
        /// the picture of a thing as the bag shows it, null: this app or these scripts do not have it
        lookOf(i) {
            const key = i.instance.toUpperCase();
            if (screen.models !== true) return null;
            if (!looks.has(key)) {
                const index = indexOf(key), line = index === null ? undefined : call(LOOK, index);
                if (line === undefined || line === null) return null;           // the scripts are not there yet, or they have no such function
                const [material, rotX, rotY, rotZ, ...visual] = String(line).split("|"), model = visual.join("|");
                looks.set(key, model ? { model, category: i.category, flags: i.flags, material: Number(material) | 0, rotX: Number(rotX) | 0, rotY: Number(rotY) | 0, rotZ: Number(rotZ) | 0 } : null);
            }
            return looks.get(key);
        },
        /// another world, another game: the numbers of the instances may be other ones
        newGame() { trying = null; looks.clear(); }
    };
}

module.exports = { createItemUse, ready, busy, LOOK };
