// The bars that the scripts of a mod show with the functions of a plugin (Bar_SetShow, Bar_SetValue...): the stamina of New Balance, which
// turns into the bar of the poison. The plugin draws them together with new bars of the life and the mana; those the game has already, so
// only the ones that the scripts ask for are made here. The numbers and the pictures are the ones of the scripts, in every frame.
"use strict";

const FONT = "FONT_OLD_10_WHITE.TGA", WHITE = 0xFFFFFFFF;
const BACK = "BAR_BACK.TGA", NORMAL = "BAR_MISC.TGA";
const MOST = 8;                         // bars of the plugin: 0..5
const DESK = { x: 3546, y: 7900, width: 1100, height: 150 };       // without a touch interface, 0..8192 is the whole screen
const ROW = 2.4;                        // of the height of a bar: from one to the next, the text is between them
const XP_TEXT = 2.1;                    // lines of the text over the bar of the experience

/// `display` is {size, textSize} of the screen, `player()` the hero or null, `under()`: a bar of the experience is in the gap between the
/// life and the mana, `own()` the place that the player has given the first bar or null, `write(bar, place)` its text (lib/barplace.js)
function createStatusBars({ display, player, under = () => false, wanted = () => true, own = () => null, write = () => [] }) {
    const bars = new Map();              // index -> {show, image, value, most}
    const bar = i => { let b = bars.get(i); if (b === undefined && i >= 0 && i < MOST) bars.set(i, b = { show: false, image: "", value: 0, most: 0 }); return b; };
    const change = fn => (i, v) => { const b = bar(i | 0); if (b !== undefined) fn(b, v); return 0; };

    /// instead of the functions of the plugin
    const externals = {
        BAR_SETSHOW: change((b, v) => { b.show = (v | 0) !== 0; }),
        BAR_GETSHOW: i => { const b = bars.get(i | 0); return b !== undefined && b.show ? 1 : 0; },
        BAR_SETBARTEX: change((b, v) => { b.image = String(v || "").toUpperCase(); }),
        BAR_SETVALUE: change((b, v) => { b.value = v | 0; }),
        BAR_SETMAXRANGE: change((b, v) => { b.most = v | 0; })
    };

    function draw(b, place) {
        const { x, y, width, height } = place, part = Math.max(0, Math.min(1, b.value / b.most)), side = Math.trunc(width * 0.05);
        return [
            { image: BACK, x, y, width, height, color: WHITE },
            { image: b.image || NORMAL, x: x + side, y: y + Math.trunc(height * 0.15), width: Math.trunc((width - 2 * side) * part), height: Math.trunc(height * 0.7), color: WHITE },
            ...write(valueOf(b), place)
        ];
    }
    const valueOf = b => ({ value: Math.max(0, b.value), max: b.most, image: b.image || NORMAL });
    const list = () => [...bars.values()].filter(b => b.show && b.most > 0);

    /// where the first bar is when the player has not moved it
    function place() {
        const { gap } = display.size();
        let at = DESK;
        if (gap) {
            const height = Math.round(gap.height * 0.8);
            at = { x: Math.round(gap.x + gap.width * 0.15), y: Math.round(gap.y + (gap.height - height) / 2), width: Math.round(gap.width * 0.7), height };
        }
        if (under()) at = { ...at, y: Math.round((gap ? gap.y : at.y) - display.textSize("0", FONT).height * XP_TEXT - at.height) };
        return at;
    }

    /// a frame of the game: what is to draw on the screen. One bar over the other when there are more: each has its text over it
    function tick() {
        const shown = list();
        if (shown.length === 0 || !wanted()) return [];
        const hero = player();
        if (hero === null || hero.talking || hero.dead === true) return [];
        const at = own() || place();
        return shown.flatMap((b, i) => draw(b, { ...at, y: Math.max(0, Math.round(at.y - i * at.height * ROW)) }));
    }

    return {
        externals, tick, place, newGame: () => bars.clear(),
        /// {value, max, image} of the bar that the player can move, null: there is none
        first: () => { const [b] = wanted() ? list() : []; return b === undefined ? null : valueOf(b); }
    };
}

exports.createStatusBars = createStatusBars;
