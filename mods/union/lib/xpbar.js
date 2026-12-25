// Union_XP_Bar: the bar of the experience, the level and the points for learning. The plugin itself worked here too, but the
// program of the game and Shw32.dll had to be read and run for it at every start: this file draws the same without them.
"use strict";

const FILE = "UNION_XP_BAR.DLL", SECTION = "union_xp_bar";
const FONT = "FONT_OLD_10_WHITE.TGA";
const WHITE = 0xFFFFFFFF;
const GAP = 50;                         // between the texts, 0..8192 is the whole screen
const PHONE_TEXT = 130;                 // percent: the letters of the original are small on a phone
const OUTLINE = 0.09;                   // of the height of a line
const EVERY = 500;                      // ms: the picture is made again even when nothing has changed (the size of the letters)

// the settings of the plugin with what it takes without one
const DEFAULTS = {
    xpPosX: 1100, xpPosY: 8000, xpSizeX: 1000, xpSizeY: 100, levelPosX: -1, levelPosY: -1, levelPointsPosX: -1, levelPointsPosY: -1,
    xpAddShiftNamePosX: 0, xpAddShiftNamePosY: 0, levelText: "LVL:", levelPointsText: "LP:", xpTextFont: FONT,
    // the plugin has a green level (57,172,115) and red points (204,51,0), they are hard to read on snow
    xpBarColorXP: "255,255,255", xpBarColorLevel: "255,255,255", xpBarColorLP: "255,255,255",
    textSizePercent: 100, bTextOutline: true,           // these two are not in the plugin
    bShowTextDigits: true, bShowTextPercent: true, bNeedShowsLevelAndLP: true, bNeedShowsLevelAndLPNearXP: false,
    bNeedTexturesG3: false, bShowsOldValuesView: false, enableHideMode: false
};

/// "r, g, b" -> 0xAARRGGBB
function colorOf(text) {
    const c = String(text).split(",").map(Number);
    return c.length === 3 && c.every(v => v >= 0 && v <= 255) ? (0xFF000000 | c[0] << 16 | c[1] << 8 | c[2]) >>> 0 : WHITE;
}

/// On a phone the corner of the original is under the stick, so the bar goes between the bars of the life and of the mana.
/// The level and the points are on the bar, at its ends, the experience is over it.
function phoneLayout({ gap }, textSize, points, percent = PHONE_TEXT) {
    if (!gap) return {};
    const scale = percent / 100, line = textSize("0", FONT).height * scale, x = gap.x + gap.width * 0.03, width = gap.width * 0.94;
    const inside = width * 0.07, y = gap.y + (gap.height - line) / 2;       // the frame of the bar is not a place for letters
    const all = { xpPosX: x, xpPosY: gap.y, xpSizeX: width, xpSizeY: gap.height, levelPosX: x + inside, levelPosY: y, levelPointsPosX: x + width - inside - textSize(points, FONT).width * scale, levelPointsPosY: y, textSizePercent: PHONE_TEXT };
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Math.round(v)]));
}

/// `chosen(section, key)` is what the player has set or undefined, `seen(id, normal)` keeps what is taken without it, for the menu.
/// `display` is {size, textSize} of the screen, `player()` the hero or null
function createXpBar({ display, player, chosen, seen }) {
    for (const [k, v] of Object.entries(DEFAULTS)) if (typeof v === "boolean") seen(`${SECTION.toUpperCase()}.${k}`, v);

    let hidden = false, picture = [], made = "", age = 0;
    let level = null, begin = -1, next = 0;

    function options() {
        const percent = Number(chosen(SECTION, "textSizePercent")), hero = player();
        const points = `${chosen(SECTION, "levelPointsText") || DEFAULTS.levelPointsText} ${hero === null ? 0 : hero.learningPoints}`;
        const normal = { ...DEFAULTS, ...phoneLayout(display.size(), display.textSize, points, percent > 0 ? percent : undefined) };
        return Object.entries(normal).map(([key, value]) => {
            const kind = typeof value === "boolean" ? "bool" : typeof value === "number" ? "int" : "text", set = chosen(SECTION, key);
            const now = set === undefined ? value : kind === "bool" ? Number(set) !== 0 : kind === "int" ? Math.trunc(Number(set)) || 0 : String(set);
            return { id: `${SECTION.toUpperCase()}.${key}`, section: SECTION, key, kind, normal: value, value: now };
        });
    }

    /// Where the level has begun: what the last level needed, when the mod has seen it, else as in the scripts of the game,
    /// where a level needs (level + 1) * 500 more than the last one.
    function levelBegin(hero) {
        if (level !== hero.level) {
            begin = level !== null && hero.level === level + 1 ? next : -1;
            level = hero.level;
        }
        next = hero.experienceNext;
        return [begin, next - (hero.level + 1) * 500].find(b => b >= 0 && b <= hero.experience && b < next) || 0;
    }

    function draw(hero) {
        const o = Object.fromEntries(options().map(x => [x.key, x.value]));
        const from = levelBegin(hero), done = hero.experience - from, all = Math.max(1, next - from);
        const part = Math.max(0, Math.min(1, done / all));
        const { xpPosX: x, xpPosY: y, xpSizeX: width, xpSizeY: height } = o, prefix = o.bNeedTexturesG3 ? "G3_" : "";
        const side = Math.trunc(width * 0.05);
        const bars = [
            { image: `${prefix}BAR_BACK_XP.TGA`, x, y, width, height, color: WHITE },
            { image: `${prefix}BAR_XP.TGA`, x: x + side, y: y + Math.trunc(height * 0.15), width: Math.trunc((width - 2 * side) * part), height: Math.trunc(height * 0.75), color: WHITE }
        ];

        const scale = Math.max(50, Math.min(300, o.textSizePercent)) / 100, line = display.textSize("0", o.xpTextFont).height * scale;
        const size = text => { const s = display.textSize(text, o.xpTextFont); return { width: s.width * scale, height: s.height * scale }; };
        const texts = [], write = (text, tx, ty, color) => { if (text !== "") texts.push({ text, font: o.xpTextFont, x: tx, y: Math.max(0, ty), color, scale }); };
        const percent = `${Math.trunc(part * 100)}%`, digits = o.bShowsOldValuesView ? `${hero.experience}/${next}` : `${done}/${next - from}`;
        const value = o.bShowTextDigits ? (o.bShowTextPercent ? `${digits} (${percent})` : digits) : o.bShowTextPercent ? percent : "";
        const wide = value === "" ? 0 : size(value).width;
        const vx = x + width / 2 - wide / 2 + o.xpAddShiftNamePosX, vy = y - line * 1.5 + o.xpAddShiftNamePosY;
        write(value, vx, vy, colorOf(o.xpBarColorXP));
        if (o.bNeedShowsLevelAndLP) {
            const name = `${o.levelText} ${hero.level}`, points = `${o.levelPointsText} ${hero.learningPoints}`;
            const green = colorOf(o.xpBarColorLevel), red = colorOf(o.xpBarColorLP);
            if ([o.levelPosX, o.levelPosY, o.levelPointsPosX, o.levelPointsPosY].every(v => v !== -1)) {
                write(name, o.levelPosX, o.levelPosY, green);
                write(points, o.levelPointsPosX, o.levelPointsPosY, red);
            } else if (o.bNeedShowsLevelAndLPNearXP) {
                write(name, vx - GAP - size(name).width, vy, green);
                write(points, vx + wide + GAP, vy, red);
            } else {
                const nx = x + width + GAP, ny = y + (height - line) / 2;
                write(name, nx, ny, green);
                write(` ${points}`, nx + size(name).width, ny, red);
            }
        }
        // the plugin writes the texts twice, that makes the thin letters easier to read
        return [...bars, ...(o.bTextOutline ? outline(texts, line) : []), ...texts, ...texts];
    }

    /// black copies around the letters, so they can be read on snow and on the bar
    function outline(texts, line) {
        const { width, height } = display.size(), dy = line * OUTLINE, dx = dy * height / Math.max(1, width);
        return [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].flatMap(([x, y]) => texts.map(t => ({ ...t, x: t.x + x * dx, y: Math.max(0, t.y + y * dy), color: 0xFF000000 })));
    }

    /// a frame of the game: what is to draw on the screen
    function tick(dt) {
        const hero = player();
        if (hero === null || hero.talking || (hidden && options().some(o => o.key === "enableHideMode" && o.value))) return [];
        age += dt;
        const { width, height } = display.size(), now = [hero.level, hero.experience, hero.experienceNext, hero.learningPoints, width, height].join();
        if (now !== made || age >= EVERY) { made = now; age = 0; picture = draw(hero); }
        return picture;
    }

    return {
        tick, options,
        apply: () => { made = ""; },
        newGame: () => { made = ""; level = null; },
        /// Shift+H, as in the plugin: only when its setting allows it
        key: () => { hidden = !hidden; }
    };
}

exports.FILE = FILE;
exports.createXpBar = createXpBar;
