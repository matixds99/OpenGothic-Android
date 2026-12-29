// The settings that a plugin draws itself over a page of the menu of the game that its MENU.DAT leaves empty (UNION_ABI of New Balance over
// MENU_OPT_CONTROLS_NEWOPTIONS, "Ustawienia gry"). The window of the plugin belongs to the menu of the old engine; here a page of the options
// (menu.page) shows the same settings. The keys in Gothic.ini and what the plugin takes without them are the ones of the plugin, the
// titles, the descriptions and the names of the values are in the scripts of the modification.
"use strict";

// category: "[SECTION] NAME key=normal, ..."; a name with "=" has a list of values. Without the switches of Windows and of the renderer, the
// numbers (places in pixels) and the settings that the game has in its own menu. Also without the ones that could change nothing here: the page
// of the savegames, of the journal and of the bag of the plugin itself (bShowSaveSlotText, bUseOldSavegameMenu, bShowDiaryNumbers, bNewInvView,
// pInvWithCategory: the game has its own ones), bodies that OpenGothic never takes away (bSafeHumanBodies), the turn of the old fight
// (bDontForceRotateHero), the trail of blood (bKarmaPactBlood) and one that the plugin itself does not read (bToggleDynamicNpcFocus)
const MENUS = {
    "UNION_ABI.DLL": {
        page: "MENU_OPT_CONTROLS_NEWOPTIONS", prefix: "RX_MENU_",
        lists: {
            GAMEPLAY_CRIT_DUALS: ["STR_DUAL_DEPENDS_1H", "STR_DUAL_DEPENDS_2H"], BR_VISUAL_SHOW: ["STR_DETAILS_BR_POS"],
            GAMEPLAY_MANUAL_AIM_TYPE: ["STR_GAMEPLAY_MANUAL_AIM_TYPE"], GAMEPLAY_MANUAL_AIM_SIZE: ["STR_GAMEPLAY_MANUAL_MAGIC_SIZE"],
            GAMEPLAY_MANUAL_MAGIC_TYPE: ["STR_GAMEPLAY_MANUAL_MAGIC_TYPE"], GAMEPLAY_MANUAL_MAGIC_SIZE: ["STR_GAMEPLAY_MANUAL_MAGIC_SIZE"]
        },
        categories: {
            0: "[AST] SHOW_DAMAGE_ABOVE_ENEMY bToggleDamageAboveHead=1, SHOW_DAMAGE_SCREEN bToggleDamageShow, " +
               "SHOW_SHIELD_BLOCK bToggleShieldBlockShow=1, SHOW_MES_ANIMATE bAnimateMessages, SHOW_DAMAGE_SUMMONS bTogglePetDamageShow, " +
               "SHOW_ENEMY_HEALTH_AS_NUMBER bShowEnemyHealth=1, SHOW_GODS_KARMA bShowKarma=1, SHOW_HUNGER bHFTStatus=1, " +
               "SHOW_DAYTIME bWatchTime=1, SHOW_FPS bToggleFPS=1, SHOW_BUFFS bShowBuffInfo=1, " +
               "SHOW_MONSTERS_SKILLS bShowMonstersSkillEffect=1, SHOW_PLACES_NAMES bShowNotice=1, SHOW_COLOR_NAMES bSetColorNames=1, " +
               "SHOW_THIEF_SYMBOL bToggleShowCanSteal=1, SHOW_HEALTHBAR_ABOVE bHealthAboveTarget=1, SHOW_DPS bEnableDPSCounter, " +
               "SHOW_DAMAGE_ON_HERO bShowDamagePlayerGot, SHOW_HIDE_STATUS_BARS bHideStatusBars, SHOW_LAST_SAVE enableSaveReminder=1, " +
               "SHOW_HERO_POCKET bShowPocket, SHOW_HERO_BAG bShowBag, SHOW_SKIP_LOGO bSkipLogo, SHOW_CURSED_FIST_HELP bFistBattleTip, " +
               "SHOW_SCALE_NPC bScaleStr, SHOW_MAGIC_LEVEL_CHARGE bToggle_SightColorAimBySpellLevel=1, " +
               "SHOW_MAGIC_SPELL_TOOLTIP bToggleSpellHint, SHOW_HIDE_SMOKE_POTION_EFFECT bHidePotionSmokeEffect, " +
               "SHOW_POISON_DAM_SEPARATE bSeparatePoisonDam, SHOW_DEATH_SCREEN bShowDeadScreen=1, SHOW_HERO_HEALING bToggleHealAboveHead, " +
               "SHOW_HERO_REGEN_SEPARATE bToggleSeparateHealNumbers, SHOW_MANAREGEN bToggleManaAboveHead, " +
               "SHOW_HERO_REGENMANA_SEPARATE bToggleSeparateManaNumbers, SHOW_BLOOD_MELEE_PROC bShowBleedMeleeProcBloodEffect=1, " +
               "SHOW_BLOOD_ARROW bShowArrowBloodEffect, SHOW_PLATO_STORM bShowPlatoSandStorm, " +
               "SHOW_HIDE_WATERMAGE_SHIELD bHideWaterMageIceShield, SHOW_PET_BAR bShowSummonHealthBar=1, " +
               "SHOW_DEATH_COUNTER bDeathCounterShow=1, SHOW_SCOUT_CURSOR bKeepScoutCursor, SHOW_HIDE_BARS_TEXT bHideBarsText, " +
               "SHOW_HIDE_BARS_VALUES bHideBarsTextValues, SHOW_HIDE_NPC_POCKETS bHidePocketsNpc=1, " +
               "SHOW_PAL_UNDEAD_PROC bShowEffectPalUndeadProc=1, SHOW_MAGIC_ADD_ICE bShowMagicIceAddEffects=1, " +
               "SHOW_POISON_HERO bShowPoisonHero=1, SHOW_WIND_FIRE bWindFire=1, " +
               "SHOW_HOTBARS_HELP bShowHelpTextForHotbars=1",
            1: "[AST] INV_ITEM_CENTER_RENDER bShowInvRender=1, INV_ITEM_NEW bShowNewItems=1, " +
               "INV_ITEM_QUEST bInvShowQuestItems=1, INV_ITEM_WEAPON_TYPE bToggleInventoryLabels, " +
               "INV_SHOW_STAMINA bShowStaminaWhenInvOpen",
            2: "[AST] GAMEPLAY_SAVES bCanSaveLeg=1, GAMEPLAY_AUTO_AIM AutoAIM, GAMEPLAY_HOTBAR bToggleHotbar=1, " +
               "GAMEPLAY_HOTBAR_BATTLE bCanRenderHotbarInBattle=1, GAMEPLAY_MAGIC_PANEL bToggleSpellBar=1, " +
               "GAMEPLAY_HARDBOSSES bToggleHardBosses=1, GAMEPLAY_PARTY_SPRINT bTogglePartySprint, " +
               "GAMEPLAY_REMOVE_EMPTIES bRemoveEmptyBodys, " +
               "GAMEPLAY_MANUAL_AIM_TYPE= aimLastTextureId, GAMEPLAY_MANUAL_AIM_SIZE= aimLastTextureSize, " +
               "GAMEPLAY_MANUAL_MAGIC bToggleNontargetMagic=1, GAMEPLAY_MANUAL_MAGIC_TYPE= ntmLastCursorId, " +
               "GAMEPLAY_MANUAL_MAGIC_SIZE= ntmLastTextureSize, " +
               "GAMEPLAY_FOCUS_PEACE bHideBadFocus, GAMEPLAY_FOCUS_MELEE bStrafeNFocusMelee=1, GAMEPLAY_FOCUS_RANGE bStrafeNFocusBow=1, " +
               "GAMEPLAY_FOCUS_MAGIC bStrafeNFocusMag=1, GAMEPLAY_MUSIC_BOSS bToggleBossMusic=1, " +
               "GAMEPLAY_MUSIC_BOSS_ANIMAL bToggleMusicAnimalBoss, GAMEPLAY_HERO_REACTIONS bToggleHeroVoice=1, " +
               "GAMEPLAY_STAGGER bGlobalStaggerEnabled=1, GAMEPLAY_STAGGER_VISUAL bShowStaggerVisual, " +
               "GAMEPLAY_POISON_VISUAL bShowPoisonBarVisual=1, GAMEPLAY_FAST_SMOKE bFastSmoking, GAMEPLAY_CRIT_DUALS= bDualDepends, " +
               "GAMEPLAY_TIME_ACC bToggleWorldTimeAcceleration, GAMEPLAY_COMBOS_G1 bG1ComboEnable, " +
               "GAMEPLAY_NO_SPEED_BONUS FreezeHeroSpeedNormal, " +
               "GAMEPLAY_LOCKPICK_HELPER bToggleLockPickHelper=1, GAMEPLAY_WISP_REACTION bWispLootReaction, GAMEPLAY_STRAFE_NEW bNewStrafe, " +
               "GAMEPLAY_QUICKLOOT bQuickLootEnabled=1, GAMEPLAY_SETS_PANEL bToggleHotbarSets",
            4: "[BELIARS_RAGE] BR_SPAWN_MONSTERS RX_BeliarRage_Opt_SpawnMonsters=1, BR_HARD_CURSE RX_BeliarRage_Opt_HardCurse, " +
               "BR_STAMINA_REDUCE RX_BeliarRage_Opt_StaminaReduce=1, BR_DAMAGE_REDUCE RX_BeliarRage_Opt_AddDamageReduce=1, " +
               "BR_REGEN_ENEMIES RX_BeliarRage_Opt_RegenEnemies=1, BR_SOUND_BELIAR bSoundActive=1, " +
               "BR_VISUAL_SHOW= RX_BeliarRage_ShowVisualPos=1",
            5: "[AST] KARMA_SHOW_BLESS bKarmaShowBless=1"
        }
    }
};

const TEXT = {
    pl: { title: "Ustawienia gry", apply: "Zastosuj teraz", applyHint: "wtyczki uruchomią się od nowa", no: "nie", yes: "tak", first: "Nazwy ustawień", firstHint: "polskie nazwy i opisy pojawią się po pierwszym wczytaniu gry" },
    en: { title: "Game settings", apply: "Apply now", applyHint: "the plugins start again", no: "no", yes: "yes", first: "The names", firstHint: "the names and the descriptions come from the scripts of the game when it is loaded for the first time" }
};

/// {category: [{name, section, key, normal, list}]}
function read(categories) {
    return Object.entries(categories).map(([id, all]) => {
        let section = "";
        return { id, rows: all.split(", ").map(one => {
            const [, sec, name, list, key, normal] = /^(?:\[(\w+)\] )?(\w+)(=?) (\w+)(?:=(\d+))?$/.exec(one);
            if (sec !== undefined) section = sec;
            return { name, section, key, normal: Number(normal || 0), list: list === "=" };
        }) };
    });
}

/// `text(symbol)` a text of the scripts or null (there are none before a game is loaded), `value(section, key)` a setting or null, `keep` what
/// stays for the next start: {get(), set(texts)}, `own` pages of this mod among the categories, they are used at once:
/// [{id, after: the category before it, title(language), view(language), change(id, value)}], `switches` of this mod at the beginning of a category, used at
/// once too: [{in: the category, id, label(language): [label, hint], value(), set(on)}], `buttons` before them: [{in, id, label(language), press(), when(): it is there now}]
function createGameSettings({ plugin, text, value, set, restart, keep, own = [], switches = [], buttons = [] }) {
    const menu = MENUS[plugin.toUpperCase()];
    if (menu === undefined) return null;
    const categories = read(menu.categories);
    let texts = keep.get(), open = "", changed = false;

    const known = name => texts[name] || "";
    /// the texts of the scripts of the game that runs now
    function learn() {
        const names = ["SETTINGS_TITLE", "TOGGLE_OFF", "TOGGLE_ON", ...Object.values(menu.lists).flat()];
        for (const c of categories) names.push(`CAT_${c.id}`, ...c.rows.flatMap(r => [`TITLE_STR_${r.name}`, `DESC_STR_${r.name}`]));
        const now = {};
        for (const n of names) { const t = text(menu.prefix + n); if (t) now[n] = t; }
        if (Object.keys(now).length === 0 || JSON.stringify(now) === JSON.stringify(texts)) return;
        texts = now;
        keep.set(texts);
    }

    /// the name of a setting without the scripts: SHOW_GODS_KARMA -> "Show gods karma"
    const plain = name => name[0] + name.slice(1).toLowerCase().replace(/_/g, " ");
    // the scripts of another version of the modification do not have the later settings
    const isThere = r => Object.keys(texts).length === 0 || known(`TITLE_STR_${r.name}`) !== "";

    function rowOf(r, t) {
        const now = value(r.section, r.key), v = now === null ? r.normal : now === true ? 1 : now === false ? 0 : Math.trunc(Number(now)) || 0;
        const row = { id: `set ${r.section}.${r.key}`, label: known(`TITLE_STR_${r.name}`) || plain(r.name), hint: known(`DESC_STR_${r.name}`).replace(/[|\n]+/g, " ") };
        const items = r.list ? (menu.lists[r.name] || []).flatMap(n => known(n).split("|")).filter(s => s !== "") : [];
        if (items.length > 1) return { ...row, type: "choice", value: Math.max(0, Math.min(items.length - 1, v)), items };
        return r.list ? null : { ...row, type: "switch", value: v !== 0, items: [known("TOGGLE_OFF") || t.no, known("TOGGLE_ON") || t.yes] };
    }

    function view(language) {
        const t = TEXT[language] || TEXT.en;
        learn();
        const title = known("SETTINGS_TITLE") || t.title;
        const first = changed ? [{ id: "restart", type: "button", label: t.apply, hint: t.applyHint }] : [];
        const mine = own.find(p => p.id === open);
        if (mine !== undefined) return { ...mine.view(language), back: true };
        const at = categories.find(c => c.id === open);
        if (at !== undefined) return { title: known(`CAT_${at.id}`) || title, back: true, rows: [...first, ...buttons.filter(b => b.in === at.id && (b.when === undefined || b.when())).map(b => ({ id: `press ${b.id}`, type: "button", label: b.label(language)[0], hint: b.label(language)[1] })), ...switches.filter(s => s.in === at.id).map(s => ({ id: `own ${s.id}`, type: "switch", label: s.label(language)[0], hint: s.label(language)[1], value: s.value(), items: [known("TOGGLE_OFF") || t.no, known("TOGGLE_ON") || t.yes] })),
            ...at.rows.filter(isThere).map(r => rowOf(r, t)).filter(r => r !== null)] };
        if (Object.keys(texts).length === 0) first.push({ id: "", type: "text", label: t.first, hint: t.firstHint });
        const names = { 0: "Interface", 1: "Inventory", 2: "Gameplay", 4: "Beliar", 5: "Gods" };
        const button = (id, label) => ({ id: `open ${id}`, type: "button", label });
        const rows = categories.filter(c => c.rows.some(isThere)).map(c => button(c.id, known(`CAT_${c.id}`) || names[c.id] || c.id));
        for (const p of own) {
            const i = rows.findIndex(r => r.id === `open ${p.after}`);
            rows.splice(i < 0 ? rows.length : i + 1, 0, button(p.id, p.title(language)));
        }
        return { title, rows: [...first, ...rows] };
    }

    function change(id, now) {
        const mine = own.find(p => p.id === open);
        if (id === "back") open = "";
        else if (mine !== undefined) mine.change(id, now);
        else if (id === "restart") { changed = false; restart(); }
        else if (id.startsWith("own ")) { const s = switches.find(x => `own ${x.id}` === id); if (s !== undefined) s.set(!!now); }
        else if (id.startsWith("press ")) { const b = buttons.find(x => `press ${x.id}` === id); if (b !== undefined) b.press(); }
        else if (id.startsWith("open ")) open = id.slice(5);
        else if (id.startsWith("set ")) {
            const [section, key] = id.slice(4).split(".");
            changed = true;
            set(section, key, now === true ? 1 : now === false ? 0 : now);
        }
    }
    return { page: menu.page, view, change, learn, keys: () => categories.flatMap(c => c.rows.map(r => [r.section, r.key])) };
}

exports.createGameSettings = createGameSettings;
