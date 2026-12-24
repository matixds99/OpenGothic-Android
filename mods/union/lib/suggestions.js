// What this mod knows of some plugins: places on the screen of a phone, files that they expect in a savegame.
"use strict";

/// The bar of Union_XP_Bar on a phone: the corner of the original is under the stick, so it goes between the bars of
/// the life and of the mana. The level and the points for learning stand over it.
function xpBar(display, key) {
    const { gap } = display.size();
    if (!gap) return undefined;
    const line = display.textSize("0", "FONT_OLD_10_WHITE.TGA").height;
    const points = display.textSize("LP: 000", "FONT_OLD_10_WHITE.TGA").width;
    const values = {
        xpPosX: gap.x + gap.width * 0.03, xpPosY: gap.y, xpSizeX: gap.width * 0.94, xpSizeY: gap.height,
        levelPosX: gap.x + gap.width * 0.03, levelPosY: gap.y - line * 2.6,
        levelPointsPosX: gap.x + gap.width * 0.97 - points, levelPointsPosY: gap.y - line * 2.6
    };
    return key in values ? Math.round(values[key]) : undefined;
}

/// a value for a setting of a plugin instead of the one that it takes, or undefined
exports.option = (display, section, key) => section === "UNION_XP_BAR" ? xpBar(display, key) : undefined;

/// [[name, content or null], ...]
exports.files = hero => {
    if (hero === null) return [];
    // where the level has begun. The scripts of the game: a level needs (level + 1) * 500 more than the last one
    const begin = hero.experienceNext - (hero.level + 1) * 500;
    return [["XP_BAR_DATA.SAV", begin >= 0 && begin <= hero.experience ? `prevXP=${begin}\n` : null]];
};
