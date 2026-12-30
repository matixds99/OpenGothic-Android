// zUtilities: the colors of the names, the numbers of the damage, the bars, the labels of the inventory and the rest of it. The plugin
// draws all that by itself over the engine of the original, so here OpenGothic draws it (hud, screen, combat:damage) and this
// file has the rules. The pictures (LABEL_*, DMGICON_*, ICON_*) are taken from the volume of the plugin.
"use strict";

const { createQuickSaves } = require("./quicksaves.js");
const { createTheft } = require("./theft.js");

const FILE = "ZUTILITIES.DLL", SECTION = "zUtilities";
const FONT = "FONT_OLD_10_WHITE.TGA";

const DEFAULTS = {
    TrampleMeatbugs: 1, LogBookColoring: 1, UseTimeMultiplier: 0, QuickSaveMode: 1, PrintQuickSaveLoadInfo: 0, ShowSystemTime: 0, ShowGameTime: 0, ShowMunitionAmount: 0,
    RememberLockCombination: 0, AlternativeDialogueBoxes: 0, CenterInvItems: 1, ActivateUsedMunition: 1, LabelItems: 1, LabelMissionItems: 0,
    StatusBarValueMode: 1, ShowEnemyBarAboveHim: 1, RecoveryVisualization: 1, ShowPickpocketIcon: 1, ColorNpcs: 1, ColorLockables: 1, ColorItems: 1, ColorInter: 1,
    DamagePopupMode: 1, DamagePopupShowIcons: 1, DamagePopupColorDmgTypes: 1, DamagePopupColorOnlyIcon: 0,
    ShowTargetProtection: 1, ShowProtOnlyInFight: 1, ShowProtAllDamageTypes: 0, SaveReminder: 5
};

const HOSTILE = 0, ANGRY = 1, FRIENDLY = 3;
const WHITE = 0xFFFFFF, GRAY = 0xAFAFAF, RED = 0xFF0000, ORANGE = 0xFFB400, CYAN = 0x33EBFF, GREEN = 0x00FF00, PALE_GREEN = 0xAFFFAF, YELLOW = 0xFFC864, OPEN = 0x1EDC1E;

// the kinds of damage: the bit is 1 << the place. [picture, color]
const DAMAGE = [["UNKNOWN", WHITE], ["BLUNT", 0xFFDA79], ["EDGE", 0xF0DCC2], ["FIRE", 0xE67E22], ["FLY", 0x6BF4FF], ["MAGIC", 0xE056FD], ["POINT", 0xD3FF75], ["FALL", 0xBFDEFF]];
const DAMAGE_ORDER = [2, 1, 6, 3, 5, 4, 7];                 // as the plugin lists them
const MAIN_DAMAGE = [5, 3, 6, 2, 1, 4, 7, 0];               // the one of a hit with many kinds

const TEXT = {
    pl: { saved: "Gra zapisana.", loaded: "Gra wczytana.", immune: "ODP", minutes: m => `${m} min`, off: "wył.", reminder: "Przypomnienie o zapisie", reminderHint: "czas od ostatniego zapisu na czerwono" },
    en: { saved: "Game saved.", loaded: "Game loaded.", immune: "IMM", minutes: m => `${m} min`, off: "off", reminder: "Save reminder", reminderHint: "the time since the last save in red" }
};
const LOG_NEW = 0x00FF00, LOG_CHANGED = 0xFFA000;            // the topics of the journal that were not read, the ones with a new entry
const REMINDERS = [-1, 5, 10, 15, 30, 60];

// the menu of the plugin is English only: [name, what it does]
const NAMES = {
    TrampleMeatbugs: ["Deptanie chrząszczy", "chrząszcz ginie, gdy na niego wejdziesz"], LogBookColoring: ["Kolory w dzienniku", "nowe wpisy zielone, zmienione pomarańczowe"],
    UseTimeMultiplier: ["Przyspieszanie czasu", "przycisk na ekranie, na klawiaturze Z"], QuickSaveMode: ["Szybki zapis", "alternatywny zachowuje też starsze zapisy"],
    PrintQuickSaveLoadInfo: ["Informacja o szybkim zapisie", "nazwa i numer zapisu"], ShowSystemTime: ["Godzina telefonu", ""], ShowGameTime: ["Godzina w grze", ""],
    ShowMunitionAmount: ["Liczba strzał i bełtów", ""], RememberLockCombination: ["Zamek pamięta kombinację", "po błędzie nie zaczynasz od nowa"],
    AlternativeDialogueBoxes: ["Szerokie okna dialogów", "tekst na środku"], CenterInvItems: ["Duży model przedmiotu", "wybrany przedmiot w plecaku"],
    ActivateUsedMunition: ["Oznaczanie używanej amunicji", "strzały do noszonego łuku"], LabelItems: ["Ikony na przedmiotach", "rodzaj przedmiotu w plecaku"],
    LabelMissionItems: ["Ikona przedmiotów z zadań", "zamiast zwykłej ikony"], StatusBarValueMode: ["Liczby na paskach", ""], ShowEnemyBarAboveHim: ["Pasek życia nad postacią", ""],
    RecoveryVisualization: ["Podgląd leczenia", "ile da wybrana mikstura lub jedzenie"], ShowPickpocketIcon: ["Ikona kradzieży", "moneta przy imieniu, gdy możesz okraść (Gothic 2)"],
    ColorNpcs: ["Kolory imion", "wróg czerwony, przyjaciel zielony"], ColorLockables: ["Kolory skrzyń i drzwi", "zależnie od klucza i wytrychu"],
    ColorItems: ["Kolory przedmiotów", "pomarańczowy: ktoś zauważy kradzież"], ColorInter: ["Kolory pulpitów z księgami", "zielony: jeszcze nieprzeczytana"],
    DamagePopupMode: ["Liczby obrażeń", ""], DamagePopupShowIcons: ["Ikony obrażeń", "rodzaj obrażeń obok liczby"], DamagePopupColorDmgTypes: ["Kolory obrażeń", "według rodzaju"],
    DamagePopupColorOnlyIcon: ["Koloruj tylko ikonę", ""], ShowTargetProtection: ["Ochrona celu", "broń: tylko to, czym teraz walczysz"], ShowProtOnlyInFight: ["Ochrona tylko w walce", ""],
    ShowProtAllDamageTypes: ["Pokazuj też zerową ochronę", ""],
    "Miscellaneous 1": ["Różne 1", "dziennik, czas, zapis"], "Miscellaneous 2": ["Różne 2", "plecak, zamki, dialogi"], "StatusBars & Focus": ["Paski i kolory", ""],
    DamagePopup: ["Liczby obrażeń", ""], ProtectionIcon: ["Ochrona celu", ""]
};
const ITEMS = { Off: "wył.", On: "wł.", Standard: "zwykły", Alternative: "alternatywny", Above: "nad", ToCenter: "obok", Inside: "w środku", "Style 1": "styl 1", "Style 2": "styl 2", Weapon: "broń", All: "wszystko" };

/// the names of the menu in the language of the game: {label, hint, items} of a row, or the same row
function translate(row, language) {
    if (language !== "pl") return row;
    const name = NAMES[row.key] || NAMES[row.label];
    return { ...row, ...(name ? { label: name[0], hint: name[1] } : {}), items: row.items && row.items.map(i => ITEMS[i] || i) };
}

// the labels of the inventory: the first line that fits. ITEM_KAT_* and ITEM_* of the scripts
const KAT = { NONE: 1, NF: 2, FF: 4, MUN: 8, ARMOR: 16, FOOD: 32, DOCS: 64, POTION: 128, LIGHT: 256, RUNE: 512, MAGIC: 0x80000000 };
const FLAG = { AXE2: 1 << 17, SWD2: 1 << 16, MISSION: 1 << 12, BOW: 1 << 19, CROSSBOW: 1 << 20, SHIELD: 1 << 18, RING: 1 << 11, AMULET: 1 << 22, BELT: 1 << 24, MULTI: 1 << 21, TORCH: 1 << 28 };
const MANA = 3, DEXTERITY = 5, HEAD = 2, GLASS = 5, STONE = 1;
const BLUE = 0x3498DB, STEEL = 0xBDC3C7, BRONZE = 0xCD7F32, GOLD = 0xF1C40F, PINK = 0xFFABF3;

/// `isRead(function)`: the player knows the text
function labelOf(i, { missionFirst, isGothic2, constant, isRead }) {
    const is = bits => ((i.category | i.flags) & bits) !== 0;
    const named = (...begins) => begins.some(b => i.instance.startsWith(b));
    if (missionFirst && is(FLAG.MISSION)) return ["MISSION", 0xF368E0];
    if (constant("ITEM_ARMREIF") !== null && is(KAT.MAGIC)) {
        if (named("ITBR")) return ["BRACELET", 0x5340D6];
        if (named("ITAR")) return ["SHOES", 0xC7A995];
    }
    const shield = is(FLAG.SHIELD), axe2 = is(FLAG.AXE2), swd2 = is(FLAG.SWD2);
    const bow = is(FLAG.BOW), crossbow = is(FLAG.CROSSBOW);
    if (is(KAT.NF) && !shield) {
        const blunt = (i.damageType & 2) !== 0;
        const color = i.condition === MANA || i.magicCircle > 0 ? BLUE : i.condition === DEXTERITY ? 0x4CD137 : blunt ? 0xFFDA79 : 0xE74C3C;
        const name = i.damageType & 32 ? "WPN_MANA" : i.damageType & 64 ? "WPN_DEX" : blunt ? "WPN_MACE" : axe2 ? "WPN_AXE" : "WPN_SWORD";
        return [name + (axe2 || swd2 ? "_2H" : ""), color];
    }
    if (is(KAT.FF)) { if (bow) return ["WPN_BOW", 0x1ABC9C]; if (crossbow) return ["WPN_CROSSBOW", 0xFFA801]; }
    if (is(KAT.MUN)) { if (bow) return ["MUN_BOW", STEEL]; if (crossbow) return ["MUN_CROSSBOW", STEEL]; }
    if (shield) return ["SHIELD", 0xF78FB3];
    if (is(KAT.ARMOR)) return i.wear === HEAD ? ["ARM_HELMET", STEEL] : i.condition === DEXTERITY ? ["ARM_DEX", 0x4CD137] : i.condition === MANA ? ["ARM_MANA", BLUE] : ["ARM_STR", 0xE74C3C];
    if (!is(KAT.NONE)) {
        if (is(FLAG.AMULET)) return ["AMULET", 0xBE2EDD];
        if (is(FLAG.RING)) return ["RING", 0x4834D4];
        if (isGothic2 && is(FLAG.BELT)) return ["BELT", 0x3DC1D3];
    }
    if (is(KAT.FOOD)) return i.material === GLASS ? ["FOOD_DRINK", BRONZE] : named("ITPL", "ITFO_PLANTS") ? ["FOOD_HERB", 0x2ECC71] : ["FOOD_ELSE", BRONZE];
    if (is(KAT.POTION)) return ["POTION", 0x9B59B6];
    if (is(KAT.RUNE)) return is(FLAG.MULTI) ? ["SPELL", 0xED4C67] : ["RUNE", 0xD980FA];
    if (is(KAT.MAGIC)) return ["MAGIC", 0xFDA7DF];
    if (is(KAT.DOCS)) {
        const [name, color] = i.material === STONE ? ["TABLET", STEEL] : i.instance.includes("MAP") ? ["MAP", GOLD] : ["DOCS", 0x9980FA];
        return [name, isRead(i.useFunction) ? color : PINK];
    }
    if (is(FLAG.TORCH) || is(KAT.LIGHT)) return ["TORCH", 0xF0932B];
    if (i.gold) return ["MONEY", GOLD];
    if (named("ITSE")) return ["SECRET", GOLD];
    const known = isGothic2 && /SILVER|GOLD/.test(i.instance) ? ["VALUABLES", 0x48DBFB] : named("ITAT") ? ["TROPHY", BRONZE] : named("ITKE") ? ["KEY", 0x718093] : ["UNKNOWN", WHITE];
    return i.useFunction !== "" ? [known[0] === "UNKNOWN" ? "USABLE" : known[0], PINK] : known;
}

// all pictures of labelOf
const WEAPONS = ["WPN_MANA", "WPN_DEX", "WPN_MACE", "WPN_AXE", "WPN_SWORD"];
const LABELS = [...WEAPONS, ...WEAPONS.map(w => w + "_2H"), "WPN_BOW", "WPN_CROSSBOW", "MUN_BOW", "MUN_CROSSBOW", "SHIELD", "ARM_HELMET", "ARM_DEX", "ARM_MANA", "ARM_STR", "AMULET", "RING", "BELT", "BRACELET", "SHOES",
    "FOOD_DRINK", "FOOD_HERB", "FOOD_ELSE", "POTION", "SPELL", "RUNE", "MAGIC", "TABLET", "MAP", "DOCS", "TORCH", "MONEY", "SECRET", "VALUABLES", "TROPHY", "KEY", "UNKNOWN", "USABLE", "MISSION"];

/// the color of a chest or of a door
function lockColor(l) {
    if (!l.locked) return !l.container ? WHITE : l.empty ? GRAY : OPEN;
    if (l.key && l.pick) return l.hasKey ? 0xE164C8 : 0xFF8796;
    if (l.key) return l.hasKey ? 0xC800C8 : 0xFF1414;
    return l.pick ? 0xFFAF00 : 0x4B4B4B;
}

/// The speed as the player has set it. An older program gives the one of the last frame (67 ms for 27: 2.4814815521240234), the steps are 0.5
function speedText(speed) {
    const exact = Math.round(speed * 100) / 100;
    return `x${Math.abs(speed - exact) < 1e-5 ? exact : Math.round(speed * 2) / 2}`;
}

/// `value(section, key)` is a setting or null, `seen(id, normal)` keeps what is taken without one.
/// `game` are the objects of the game: {hud, savegame, screen, world, player, npcs, effects, touch, inventory}
function createTools({ game, gothic, value, seen, language }) {
    const isGothic2 = gothic === "G2";
    for (const [k, v] of Object.entries(DEFAULTS)) seen(`${SECTION.toUpperCase()}.${k}`, v);

    const t = () => TEXT[language()] || TEXT.en;
    const setting = key => { const v = Number(value(SECTION, key)); return value(SECTION, key) === null || Number.isNaN(v) ? DEFAULTS[key] : v; };
    const on = key => setting(key) !== 0;

    // --- the scripts of the game
    const symbols = new Map(), functions = new Set();
    function constant(name) {
        if (!symbols.has(name)) { const s = game.world.symbol(name); symbols.set(name, s === null ? null : s.value); if (s !== null) functions.add(name); }
        return symbols.get(name);
    }
    const exists = name => { constant(name); return functions.has(name); };
    const aiVar = (who, name) => { const at = constant(name); return at === null ? 0 : who.aiVar(at) || 0; };
    const isParty = who => aiVar(who, "AIV_PARTYMEMBER") !== 0;

    // --- the texts that the player has read, they are in the savegame
    const readTexts = () => game.savegame.get("read", []);
    const isRead = fn => fn === "" || readTexts().includes(fn);
    function used(fn) {
        if (/_S\d+$/.test(fn) && !fn.endsWith("_S1")) return;
        const all = readTexts();
        if (fn === "" || all.includes(fn) || all.length > 2000) return;
        game.savegame.set("read", [...all, fn]);
        game.hud.refreshLabels();
    }

    function apply() {
        const quick = setting("QuickSaveMode");
        const print = on("PrintQuickSaveLoadInfo");
        game.hud.configure({
            active: true, barValues: setting("StatusBarValueMode"), focusBar: on("ShowEnemyBarAboveHim"), recovery: on("RecoveryVisualization"), usedAmmo: on("ActivateUsedMunition"),
            largeItem: on("CenterInvItems"), labels: on("LabelItems"), keepLock: on("RememberLockCombination"), wideDialog: on("AlternativeDialogueBoxes"), logColors: on("LogBookColoring"),
            logNew: LOG_NEW, logChanged: LOG_CHANGED,
            // a program before 0.9.112 names the quick saves itself
            quickSave: quick, saveText: print ? t().saved : "", loadText: print ? t().loaded : ""
        });
        preload();
    }

    /// The pictures are big and packed. Without this the game would stop for a moment at the first hit and at the first look into the inventory.
    function preload() {
        if (!game.screen.preload || !game.player.valid) return;
        const names = [];
        if ((setting("DamagePopupMode") !== 0 && on("DamagePopupShowIcons")) || setting("ShowTargetProtection") !== 0) names.push(...DAMAGE.map(d => `DMGICON_${d[0]}.TGA`), "ICON_PROTECTIONS.TGA");
        if (setting("SaveReminder") >= 0 || setting("ShowSystemTime") > 0 || on("ShowGameTime")) names.push("ICON_CLOCK.TGA");
        if (on("LabelItems")) names.push(...LABELS.map(l => `LABEL_${l}.TGA`));
        game.screen.preload(names.filter(n => game.screen.hasImage(n)));
        if (setting("DamagePopupMode") !== 0) game.screen.textSize("0", FONT);       // the font too
    }

    // --- the name in the focus
    /// Gothic 2: the crimes that are forgiven after a payment, by the place where the man lives
    function paidCrimes(who) {
        const guild = name => constant(name) === who.guild, type = name => constant(name) !== null && constant(name) === who.npcType;
        const level = name => constant(name) || 0;
        const town = guild("GIL_PAL") || guild("GIL_MIL") || guild("GIL_VLK");
        if (type("NPCTYPE_OCAMBIENT") || type("NPCTYPE_OCMAIN")) return town ? level("ABSOLUTIONLEVEL_OLDCAMP") : 0;
        if (town) return level("ABSOLUTIONLEVEL_CITY");
        if (guild("GIL_KDF") || guild("GIL_NOV")) return level("ABSOLUTIONLEVEL_MONASTERY");
        if (guild("GIL_BAU")) return level("ABSOLUTIONLEVEL_FARM");
        return type("NPCTYPE_BL_AMBIENT") || type("NPCTYPE_BL_MAIN") ? level("ABSOLUTIONLEVEL_BL") : 0;
    }

    function isAngryForCrime(who) {
        const crime = aiVar(who, "AIV_NPCSAWPLAYERCOMMIT"), murder = constant("CRIME_MURDER") || 4;
        if (crime === 0) return false;
        const forgotten = crime < murder && aiVar(who, "AIV_NPCSAWPLAYERCOMMITDAY") < game.world.time().day - 2;
        return !forgotten && aiVar(who, "AIV_CRIMEABSOLUTIONLEVEL") >= paidCrimes(who);
    }

    /// the reasons of a fight that ends with a death
    const DEADLY = [13, 14, 15, 17, 18, 19];
    const wantsToKill = who => !isGothic2 ? aiVar(who, "AIV_ATTACKREASON") !== 0 :
        aiVar(who, "AIV_NPCSAWPLAYERCOMMIT") === (constant("CRIME_MURDER") || 4) || DEADLY.includes(aiVar(who, "AIV_ATTACKREASON")) || aiVar(who, "AIV_DROPDEADANDKILL") !== 0;

    function npcColor(who, hero) {
        if (who.dead) return who.bodyEmpty ? GRAY : WHITE;
        const attitude = who.attitude(hero), state = who.state.toUpperCase();
        const enemy = who.target !== null && who.target.isPlayer, attacks = state === "ZS_ATTACK", hurt = state === "ZS_REACTTODAMAGE";
        if ((attitude === HOSTILE && who.permAttitude(hero) === HOSTILE) || (enemy && attacks && wantsToKill(who))) return RED;
        if (isGothic2 ? attitude === ANGRY || (enemy && attacks) || isAngryForCrime(who) : (attitude === ANGRY || enemy) && (attacks || hurt)) return ORANGE;
        if (hurt) return WHITE;
        if (isParty(who)) return CYAN;
        const friend = constant("NPCTYPE_FRIEND");
        if (attitude === FRIENDLY || (friend !== null && who.npcType === friend)) return GREEN;
        return who.guildAttitude(hero) === FRIENDLY ? PALE_GREEN : WHITE;
    }

    const watched = createTheft({ isGothic2, around: r => game.npcs.nearby(r), constant });
    function itemColor(i) {
        if (i.dropped || i.mine || !watched(game.player, i, clock)) return WHITE;
        return isGothic2 && !i.foreignRoom ? WHITE : YELLOW;        // Gothic 1: only a thing of somebody is watched
    }

    /// the protections of the one in the focus
    function protection(who, hero) {
        const mode = setting("ShowTargetProtection"), fight = hero.weaponState !== 0;
        if (mode === 0 || who.dead || (!fight && (mode === 1 || on("ShowProtOnlyInFight")))) return [];
        if ((who.flags() & 2) !== 0) return [{ image: "ICON_PROTECTIONS.TGA", color: 0x949088 }];
        const values = who.protection, kinds = mode === 2 ? DAMAGE_ORDER : DAMAGE_ORDER.filter(i => (hero.damageType & 1 << i) !== 0);
        return kinds.filter(i => mode === 1 || on("ShowProtAllDamageTypes") || values[i] !== 0)
            .map(i => ({ image: `DMGICON_${DAMAGE[i][0]}.TGA`, color: DAMAGE[i][1], text: values[i] < 0 ? t().immune : String(values[i]) }));
    }

    // what is asked in every frame, but does not change so fast
    let last = { id: null, at: 0, color: WHITE, steal: false }, clock = 0;

    function focus(e) {
        const hero = game.player;
        if (e.kind === "npc") {
            const who = e.npc;
            if (last.id !== who.id || clock - last.at > 200) {
                const steal = isGothic2 && on("ShowPickpocketIcon") && !who.dead && who.canPickpocket(hero);
                last = { id: who.id, at: clock, color: on("ColorNpcs") ? npcColor(who, hero) : null, steal };
            }
            e.color = last.color;
            if (last.steal) e.nameIcons = [{ image: "LABEL_MONEY.TGA", color: GOLD }];
            e.barIcons = protection(who, hero);
        }
        else if (e.kind === "lock") { if (on("ColorLockables")) e.color = lockColor(e.lock); }
        else if (e.kind === "item") { if (on("ColorItems")) e.color = itemColor(e.item); }
        else if (e.kind === "mob" && on("ColorInter") && e.scheme === "BOOK" && e.useFunction !== "")
            e.color = !exists(e.useFunction) || isRead(e.useFunction) ? WHITE : OPEN;
    }

    function label(e) {
        const [image, color] = labelOf(e, { missionFirst: on("LabelMissionItems"), isGothic2, constant, isRead });
        e.image = `LABEL_${image}.TGA`;
        e.color = color;
    }

    // --- the numbers of the damage
    const LIFE = 1500, BIG = 300, SHRINK = 400, FADE = 200;
    let popups = [];
    const random = (from, size, both) => { const d = from + Math.random() * size; return both && Math.random() < 0.5 ? -d : d; };

    function damage(e) {
        const mode = setting("DamagePopupMode"), party = !e.attacker.isPlayer;
        if (mode === 0 || e.victim.isPlayer || (party && !isParty(e.attacker))) return;
        const kind = MAIN_DAMAGE.find(i => (e.type & 1 << i) !== 0) || 0;
        let color = on("DamagePopupColorDmgTypes") ? DAMAGE[kind][1] : DAMAGE[2][1];
        if (party) color = CYAN;
        else if (e.critical && e.value > 0) color = 0xE74C3C;
        if (e.value === 0) color = 0x949088;
        const share = e.value / Math.max(1, e.victim.maxHealth);
        const scale = Math.min(3.5, (1 + share / 1.75) * (e.critical && e.value > 0 ? 1.4 : 1)) * 1.1;
        const crowd = popups.filter(p => p.victim === e.victim.id && p.age < 400).length;
        popups.push({
            victim: e.victim.id, age: 0, text: String(e.value), image: `DMGICON_${DAMAGE[kind][0]}.TGA`, color, scale,
            at: { x: e.x, y: e.y + e.height * (mode === 1 ? 1.1 : 0.95) - crowd * 18, z: e.z },
            side: mode === 1 ? random(25, 75) : random(50, 50, true), sideTime: mode === 1 ? 300 : LIFE, up: mode === 1 ? 100 : random(0, 100, true)
        });
        if (popups.length > 24) popups.shift();
    }

    const argb = (color, alpha) => ((Math.max(0, Math.min(255, Math.round(alpha * 255))) << 24 | color) >>> 0);

    function drawPopups(dt, size) {
        const out = [];
        for (const p of popups) p.age += dt;
        popups = popups.filter(p => p.age < LIFE);
        for (const p of popups) {
            const grow = p.age < BIG ? Math.sqrt(p.age / BIG) * 1.5 : p.age < SHRINK ? 1.5 - (p.age - BIG) / (SHRINK - BIG) * 0.5 : 1;
            const scale = Math.max(0.1, p.scale * grow), alpha = Math.min(1, (LIFE - p.age) / FADE);
            const text = game.screen.textSize(p.text, FONT), width = text.width * scale, height = text.height * scale;
            const icon = on("DamagePopupShowIcons") ? height * size.height / Math.max(1, size.width) : 0, gap = icon * 0.1;
            const world = { ...p.at, y: p.at.y + Math.sqrt(p.age / 3000) * p.up, side: Math.sqrt(Math.min(1, p.age / p.sideTime)) * p.side };
            const left = -(width + icon + gap) / 2;
            out.push({ text: p.text, font: FONT, x: left, y: -height / 2, scale, world, color: argb(on("DamagePopupColorOnlyIcon") ? DAMAGE[2][1] : p.color, alpha) });
            if (icon > 0) out.push({ image: p.image, x: left + width + gap, y: -height / 2, width: icon, height, world, color: argb(p.color, alpha) });
        }
        return out;
    }

    // --- the lines at the left side: the time, the arrows, the reminder
    const two = n => String(n).padStart(2, "0");
    const pictures = new Map();
    /// not every version of the plugin has all pictures
    function picture(...names) {
        const key = names.join();
        if (!pictures.has(key)) pictures.set(key, names.find(n => game.screen.hasImage(n)) || "");
        return pictures.get(key);
    }

    function lines(hero) {
        const out = [], now = new Date(), clockMode = setting("ShowSystemTime");
        if (clockMode > 0) out.push([picture("ICON_WATCH.TGA", "ICON_CLOCK.TGA"), WHITE, `${two(now.getHours())}:${two(now.getMinutes())}` + (clockMode > 1 ? `:${two(now.getSeconds())}` : "")]);
        const speed = game.touch.speed();
        if (on("ShowGameTime") || speed !== 1) {
            const time = game.world.time(), parts = [];
            if (on("ShowGameTime")) parts.push(`${time.hour}:${two(time.minute)}`);
            if (speed !== 1) parts.push(speedText(speed));
            out.push([picture("ICON_CLOCK.TGA"), speed !== 1 ? RED : WHITE, parts.join(" ")]);
        }
        const ammo = on("ShowMunitionAmount") ? hero.ammo : null;
        if (ammo) out.push([ammo.crossbow ? "LABEL_MUN_CROSSBOW.TGA" : "LABEL_MUN_BOW.TGA", ammo.count === 0 ? RED : ammo.count < 10 ? 0xE74C3C : ammo.count < 25 ? 0xFFAF00 : ammo.count < 50 ? 0xFFDA79 : WHITE, String(ammo.count)]);
        const reminder = setting("SaveReminder"), age = Math.floor(game.savegame.age() / 1000);
        if (reminder >= 0 && age >= reminder * 60) out.push([picture("ICON_SAVE.TGA", "ICON_CLOCK.TGA"), RED, `${two(Math.floor(age / 60))}:${two(age % 60)}`]);
        return out;
    }

    function drawLines(hero, size) {
        const line = game.screen.textSize("0", FONT).height, icon = line * 0.9, wide = icon * size.height / Math.max(1, size.width);
        // under the upper buttons of a phone
        const x = size.gap ? line * 0.8 : line * size.height / Math.max(1, size.width), top = size.gap ? 1400 : line * 2.5, step = size.gap ? line * 1.5 : line * 2.5;
        return lines(hero).flatMap(([image, color, text], i) => {
            const y = top + step * i, at = image ? x + wide * 1.2 : x;
            const words = { text, font: FONT, x: at, y, color: argb(color, 1) };
            return image ? [{ image, x, y: y + (line - icon) / 2, width: wide, height: icon, color: argb(color, 1) }, words] : [words];
        });
    }

    // --- the meatbugs under the feet
    let sinceBugs = 0, step = null;
    function trample(hero, dt) {
        sinceBugs += dt;
        if (sinceBugs < 100) return;
        sinceBugs = 0;
        const from = step, bug = constant("GIL_MEATBUG");
        step = { x: hero.x, y: hero.y, z: hero.z };
        if (!on("TrampleMeatbugs") || bug === null || from === null || hero.guild > Math.max(16, (constant("GIL_SEPERATOR_HUM") || 0) - 1) || Math.hypot(step.x - from.x, step.z - from.z) < 5) return;
        for (const n of game.npcs.nearby(90)) {
            if (n.guild !== bug || n.dead || (n.flags() & 2) !== 0 || Math.hypot(n.x - hero.x, n.z - hero.z) > 65 || Math.abs(n.y - hero.y) > 60) continue;
            n.kill(hero);
            game.effects.sound(`CS_IAM_UD_FLX_0${1 + Math.floor(Math.random() * 5)}.WAV`, n.x, n.y, n.z);
        }
    }

    // --- the ammunition of the weapon that the hero wears is marked in his bag
    let marked = "", ammoAt = 0;
    function markAmmo(hero) {
        if (!game.inventory || typeof game.inventory.used !== "function" || clock < ammoAt) return;
        ammoAt = clock + 100;
        const ammo = on("ActivateUsedMunition") && hero.valid ? hero.ammo : null, now = ammo ? ammo.instance : "";
        if (now !== marked) { marked = now; game.inventory.used(now === "" ? [] : [now]); }
    }

    /// a frame of the game: what is to draw on the screen
    function tick(dt) {
        const hero = game.player;
        clock += dt;
        markAmmo(hero);
        if (!hero.valid) { popups = []; step = null; return []; }
        const size = game.screen.size(), paused = game.world.isPaused();
        if (!paused && !hero.dead) trample(hero, dt);
        const numbers = drawPopups(paused ? 0 : Math.min(dt, 100), size);
        return hero.dead ? numbers : [...numbers, ...drawLines(hero, size)];
    }

    function key(name) {
        if (name === "F12" && on("QuickSaveMode")) game.savegame.quickLoad();
    }

    const quick = createQuickSaves({ mode: () => setting("QuickSaveMode"), text: () => on("PrintQuickSaveLoadInfo") ? t() : null });

    apply();
    return {
        quickSave: quick.save, quickLoad: quick.load,
        apply, focus, label, damage, tick, key, used,
        newGame: () => { symbols.clear(); functions.clear(); pictures.clear(); popups = []; step = null; game.hud.refreshLabels(); preload(); },
        /// the row of this mod in the page of the plugin, see pages.js
        rows: () => [{ id: "tools reminder", type: "choice", label: t().reminder, hint: t().reminderHint, value: Math.max(0, REMINDERS.indexOf(setting("SaveReminder"))), items: REMINDERS.map(m => m < 0 ? t().off : t().minutes(m)) }],
        reminder: at => REMINDERS[at]
    };
}

exports.FILE = FILE;
exports.SECTION = SECTION;
exports.createTools = createTools;
exports.translate = translate;
exports.labelOf = labelOf;
exports.lockColor = lockColor;
exports.speedText = speedText;
