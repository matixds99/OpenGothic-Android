// What a plugin shows with the one in the focus and with the bars of the hero (oCGame::UpdatePlayerStatus of the original engine, which OpenGothic
// does not have): the color of the name by the attitude, "$" for the one who can be robbed, the mark of the rage of Beliar, the health over the
// name and as a number, the bar of the stagger, the texts of the bars. The game draws it (hud.configure, hud:focus), here are the rules. The
// settings are the ones of the plugin [AST]; without a plugin that has asked for them nothing changes.
"use strict";

const SECTION = "AST", BELIAR = "BELIARS_RAGE";
const ABOVE = 1, INSIDE = 3;                               // hud.configure: the numbers are over the bar as in the plugin, or in it
const COLORS = [0xAC1207, 0xDF7900, 0xF5F7E1, 0x34C804];   // hostile, angry, neutral, friendly
const PICKPOCKET = 6, HAS_PICKED = 6;                      // NPC_TALENT_PICKPOCKET, AIV_PLAYERHASPICKEDMYPOCKET
// the own values of a character in the plugin (RX_GetNpcVar): the stagger, 1000 is all of it, and whether the rage of Beliar has changed him
const NPC_VAR = "RX_GETNPCVAR", STAGGER = 0x98, STAGGER_ALL = 1000, RAGE = 0xD0;
const MELEE = 1, RANGED = 2, MAGIC = 4;                    // rules.configure: turnFree
// the pictures of the bar of an enemy by its rank, AIVAR 94: rare, legendary, epic; the last row is for all the others
const RANK = 94, FRAMES = [[30, "BAR_EPIC.TGA", "BAR_HEALTH_EPIC.TGA"], [20, "BAR_LEGEND.TGA", "BAR_HEALTH_LEGE.TGA"], [10, "BAR_RARE.TGA", "BAR_HEALTH_RARE.TGA"],
    [null, "BAR_BACK_NEW.TGA", "BAR_HEALTH_NEW.TGA"]];
const AGAIN = 200;                                         // ms: what is asked about the one in the focus

/// `setting(section, key)`: a number, null when no plugin has asked for it. `npcVar(who, index)`: 0 without the plugin. `drawn()`: another part of this
/// mod (the bars of ItemsAndStatusbar) decides about the names and the numbers already
function createFocusInfo({ game, setting, npcVar = () => 0, drawn = () => false, hasImage = () => false, language = () => "pl", log = () => { } }) {
    let given = "", turns = 0, clock = 0, last = { id: null, at: 0 };
    const known = key => setting(SECTION, key) !== null, on = key => (setting(SECTION, key) || 0) !== 0;

    function apply() {
        const next = {};
        if (known("bHideStatusBars")) next.hideBars = on("bHideStatusBars");
        if (!drawn()) {
            if (known("bHealthAboveTarget")) next.focusBar = on("bHealthAboveTarget");
            if (known("bShowEnemyHealth")) next.focusValues = on("bShowEnemyHealth") ? INSIDE : 0;
            if (known("bHideBarsTextValues")) next.barValues = on("bHideBarsTextValues") ? 0 : ABOVE;
        }
        // the other part has numbers and no names: the names of the plugin are there too
        if (known("bHideBarsTextValues")) next.barNames = on("bHideBarsText") ? ["", "", ""] : language() === "pl" ? ["Zdrowie", "Mana", "Powietrze"] : ["Health", "Mana", "Air"];
        const text = JSON.stringify(next);
        if (text !== "{}" && text !== given) { given = text; game.hud.configure(next); log(`[focus] the bars: ${text}`); }
        const free = (on("bStrafeNFocusMelee") ? MELEE : 0) | (on("bStrafeNFocusBow") ? RANGED : 0) | (on("bStrafeNFocusMag") ? MAGIC : 0);
        if (free !== turns && game.rules) { turns = free; game.rules.configure({ turnFree: free }); }
        last.id = null;
    }

    function ask(who, hero) {
        const names = !drawn(), alive = !who.dead;
        const color = names && alive && on("bSetColorNames") ? COLORS[who.attitude(hero)] : undefined;
        const steal = names && alive && on("bToggleShowCanSteal") && hero.weaponState === 0 && hero.talent(PICKPOCKET) > 0 && !who.aiVar(HAS_PICKED) && who.canPickpocket(hero);
        const place = alive ? setting(BELIAR, "RX_BeliarRage_ShowVisualPos") || 0 : 0, rage = place !== 0 && npcVar(who, RAGE) !== 0 ? place : 0;
        const stagger = alive && on("bGlobalStaggerEnabled") && on("bShowStaggerVisual") ? Math.max(0, Math.min(1, npcVar(who, STAGGER) / STAGGER_ALL)) : 0;
        const rank = names && alive && known("bHealthAboveTarget") ? who.aiVar(RANK) : null, frame = rank === null ? undefined : FRAMES.find(f => f[0] === rank || f[0] === null);
        return { id: who.id, at: clock, frame: frame !== undefined && hasImage(frame[1]) && hasImage(frame[2]) ? frame : undefined, color, begin: (rage === 1 ? "* " : "") + (steal ? "$ " : ""), end: rage === 2 ? " *" : "", stagger };
    }

    return {
        apply, enter() { last = { id: null, at: 0 }; }, tick(dt = 16) { clock += dt; },
        /// hud:focus
        focus(e) {
            const hero = game.player;
            if (e.kind !== "npc" || hero === null) return;
            const who = e.npc;
            if (last.id !== who.id || clock - last.at > AGAIN) last = ask(who, hero);
            if (last.color !== undefined) e.color = last.color;
            if (last.begin !== "" || last.end !== "") e.name = last.begin + (e.name || who.name) + last.end;
            if (last.stagger > 0) e.barPart = last.stagger;
            if (last.frame !== undefined) { e.barBack = last.frame[1]; e.barFill = last.frame[2]; }
        }
    };
}

exports.createFocusInfo = createFocusInfo;
exports.NPC_VAR = NPC_VAR;
