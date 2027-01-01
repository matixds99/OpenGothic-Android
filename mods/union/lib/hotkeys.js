// Buttons on the screen for keys that a mod gives its own work: the sprint, the summoned creatures, the kinds of arrows and bolts. A phone has no
// "LSHIFT + G", so a button presses the key and the plugin does the rest itself, with its own conditions. A button is there only when the scripts have
// what it needs, so the game itself and the mods without these things have none.
"use strict";

const { combinationOf } = require("./keynames.js");

const FONT = "FONT_OLD_20_WHITE.TGA", WHITE = 0xFFFFFFFF, GOLD = 0xFFFFD070, GREY = 0xFF909090;
const EVERY = 300;                      // ms between two looks at the hero and the creatures around him
const AROUND = 6000;                    // cm: the summoned creatures that count
const AIV_SUMMONED = 91;                // aivar of a summoned creature: RX_SUMMON_ID
const NOT_COMMANDED = /^(WISP_DETECTOR|NIXDOG|PET_JINA|HERO_TOTEM_VOB)/;    // they follow the hero, the commands are not for them
const PATIENCE = 300;                   // ms that a plugin has for a command before the button does it itself
const CALL_AGAIN = 30, CALL_SOONER = 15;        // s between two calls of the creatures, the second one with the talent of the necromancer
// ms from the tap, found by the player in New Balance: how long the step to the left is down, when the blow comes, how long it is down
const COMBO = { left: 25, after: 150, blow: 75 };
const NEAR = 600, PLACE = 180;          // cm: a creature that has come, how far from the hero it is put
const SCENE = "RX_ISCUTSCENEACTIVE", SKIP = "SCRIPT_USE_BUTTON_CUTSCENE";
const CREDITS = "RX_TITLESSTARTED", ESCAPE = 1;      // the credits at the end run (the game is over after them); the plugin leaves them out with Escape
const LEAST = 520, TEXT_PART = 0.5;     // of 8192: the least height of a row for a finger, how much of it the letters take

// what the plugin takes itself (its Gothic_Keys.ini is seldom there, and nobody changes the keys of a keyboard on a phone)
const NORMAL = { KEY_SPRINT: "GRAVE ACCENT", KEY_ATTACK_SUMMONS: "G", KEY_SUMMON_CHANGEMOD: "LSHIFT + R", KEY_SUMMON_TELEPORT: "LSHIFT + E", KEY_RESET_SUMMONS: "LSHIFT + G", KEY_SHOW_SNC: "LSHIFT + Z" };

const TEXTS = {
    pl: {
        skip: "POMIŃ", combo: "COMBO", sprint: "BIEG", summons: "STWORY", arrows: "STRZAŁY", bolts: "BEŁTY", close: "ZAMKNIJ", snc: "SnC",
        attack: "ATAK", active: "AKTYWNE", passive: "PASYWNE", teleport: "PRZYWOŁAJ", reset: "ODEŚLIJ",
        none: "Nie masz takiej amunicji: ", now: "Już używasz: ", noFocus: "Najpierw wybierz cel.", wait: "Przywołanie możliwe za (s): ",
        ITRW_ARROW: "Zwykłe", ITRW_ADDON_FIREARROW: "Ogniste", ITRW_ADDON_MAGICARROW: "Magiczne", ITRW_HOLYARROW: "Poświęcone", ITRW_POISONARROW: "Zatrute", ITRW_EXPLOSIVEARROW: "Wybuchające",
        ITRW_BOLT: "Zwykłe", ITRW_ADDON_MAGICBOLT: "Magiczne", ITRW_HOLYBOLT: "Poświęcone", ITRW_PIERCINGBOLT: "Przebijające", ITRW_SHARPBOLT: "Ostre", ITRW_CRUSHINGBOLT: "Miażdżące", ITRW_EXPLOSIVEBOLT: "Wybuchające"
    },
    en: {
        skip: "SKIP", combo: "COMBO", sprint: "SPRINT", summons: "SUMMONS", arrows: "ARROWS", bolts: "BOLTS", close: "CLOSE", snc: "SnC",
        attack: "ATTACK", active: "ACTIVE", passive: "PASSIVE", teleport: "CALL", reset: "DISMISS",
        none: "You have none of these: ", now: "In use already: ", noFocus: "Choose a target first.", wait: "They can be called again in (s): ",
        ITRW_ARROW: "Common", ITRW_ADDON_FIREARROW: "Fire", ITRW_ADDON_MAGICARROW: "Magic", ITRW_HOLYARROW: "Holy", ITRW_POISONARROW: "Poisoned", ITRW_EXPLOSIVEARROW: "Explosive",
        ITRW_BOLT: "Common", ITRW_ADDON_MAGICBOLT: "Magic", ITRW_HOLYBOLT: "Holy", ITRW_PIERCINGBOLT: "Piercing", ITRW_SHARPBOLT: "Sharp", ITRW_CRUSHINGBOLT: "Crushing", ITRW_EXPLOSIVEBOLT: "Explosive"
    }
};

// the kinds of the scripts: the thing, and the constant with the number that EQUIPARROW and EQUIPBOLT want
const AMMO = {
    arrows: { equip: "EQUIPARROW", now: "USE_ARROWTYPE", kinds: [["ITRW_ARROW", "ARROWTYPE_COMMONARROW"], ["ITRW_ADDON_FIREARROW", "ARROWTYPE_FIREARROW"], ["ITRW_ADDON_MAGICARROW", "ARROWTYPE_MAGICARROW"],
        ["ITRW_HOLYARROW", "ARROWTYPE_HOLYARROW"], ["ITRW_POISONARROW", "ARROWTYPE_POISONARROW"], ["ITRW_EXPLOSIVEARROW", "ARROWTYPE_EXPLOSIVEARROW"]] },
    bolts: { equip: "EQUIPBOLT", now: "USE_BOLTTYPE", kinds: [["ITRW_BOLT", "BOLTTYPE_COMMONBOLT"], ["ITRW_ADDON_MAGICBOLT", "BOLTTYPE_MAGICBOLT"], ["ITRW_HOLYBOLT", "BOLTTYPE_HOLYBOLT"],
        ["ITRW_PIERCINGBOLT", "BOLTTYPE_PIERCINGBOLT"], ["ITRW_SHARPBOLT", "BOLTTYPE_SHARPBOLT"], ["ITRW_CRUSHINGBOLT", "BOLTTYPE_CRUSHINGBOLT"], ["ITRW_EXPLOSIVEBOLT", "BOLTTYPE_EXPLOSIVEBOLT"]] }
};
const OWN_AMMO = new Set(["ITRW_SHADOWBOW", "ITRW_ADDON_MAGICCROSSBOW_SHV"]);       // these weapons shoot one kind only

const SUMMONS = [["attack", "KEY_ATTACK_SUMMONS"], ["mode", "KEY_SUMMON_CHANGEMOD"], ["teleport", "KEY_SUMMON_TELEPORT"], ["reset", "KEY_RESET_SUMMONS"]];

/// `setting(key)`: the text of a key that the player has set in [KEYS] of Gothic.ini, undefined without it. `press([keys])`: the plugins get them pressed, true:
/// one of them has asked for it at once. `call(name, ...)`, `has(name)`: a function of the scripts; `variable(name)`: a number of them or null.
/// `hold(control, on)`: holds a control of the game down (input.hold), null: an older app cannot. `attack(creature, target)`: the creature begins to fight. `wanted(name)`: the player has not turned the button off.
/// `quiet([keys])`: as `press`, but the scripts do not get the key (HandleEvent): a script that asks for a key takes it away from the loop of the plugin.
/// `bound()`: [name, text] of the keys that the plugins have asked for. `hasWindow()`: a plugin shows a window; `why()`: for the log, what may have kept it closed
function createHotkeys({ setting, press, quiet = press, bound = () => [], hasWindow = () => false, why = () => "", call, has, variable, hero, around, focus, attack, screen, language, say, hold = null, phone = false, wanted = () => true, log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    let list = [], since = Infinity, panel = null, shape = null, told = 0, clock = 0, callAt = 0, later = [], combo = null, window = false, before = false, grown = false;

    const textOf = name => { const own = setting(name); return own === undefined || own === null ? NORMAL[name] : own; };
    const keysOf = name => combinationOf(textOf(name), phone);
    const alive = h => h !== null && h.valid !== false && !h.dead && !h.unconscious && !h.talking;

    /// the creatures that the commands are for
    function creatures() {
        const id = variable("RX_SUMMON_ID");
        return id === null ? [] : around(AROUND).filter(c => !c.isPlayer && !c.dead && c.aiVar(AIV_SUMMONED) === id && !NOT_COMMANDED.test(String(c.instance).toUpperCase()));
    }

    /// "arrows" or "bolts" for the weapon that the hero wears, null: none, or one with its own
    function weaponOf(h) {
        if (!h.rangedItem || OWN_AMMO.has(String(h.rangedItem).toUpperCase())) return null;
        const kind = h.ammo ? (h.ammo.crossbow ? "bolts" : "arrows") : null;
        return kind !== null && has(AMMO[kind].equip) ? kind : null;
    }
    const kindsOf = kind => AMMO[kind].kinds.map(([item, constant]) => ({ item, type: variable(constant), count: hero().itemCount(item) })).filter(k => k.type !== null);

    /// The combo, as the player does it by hand: a short step to the left, and the blow a moment after it.
    /// One press of the button is one of it; a press while it runs is remembered: one more after it.
    const armed = h => alive(h) && h.weaponState >= 1 && h.weaponState <= 3;
    /// what the hero plays, null: an older app does not say
    const plays = () => { const h = hero(); return typeof h.animation === "function" ? h.animation().map(l => String(l[0]).toUpperCase()) : null; };
    function endCombo() {
        if (combo === null) return;
        combo = null; since = Infinity;
        hold("stepLeft", false); hold("action", false);
    }
    function startCombo() {
        const { left, after, blow } = COMBO;
        combo = { at: 0, frames: 0, again: false, from: null, next: [[0, "stepLeft", true], [left, "stepLeft", false], [after, "action", true], [after + blow, "action", false]] };
        stepCombo();
    }
    /// all that is due at this moment
    function stepCombo() {
        const c = combo;
        while (c.next.length > 0 && c.next[0][0] <= c.at) {
            const [, control, on] = c.next.shift();
            if (control === "action") {
                if (on) c.from = plays();
                else { const now = plays(); if (now !== null) note(`the combo: ${(c.from || []).join("+")} -> ${now.join("+")}`); }
            }
            hold(control, on);
        }
    }
    function runCombo(dt) {
        if (combo === null) return;
        if (!armed(hero())) { endCombo(); return; }
        const c = combo;
        c.at += dt;
        // two frames: the game reads the controls between them. A slow frame does not go over the next moment
        if (++c.frames < 2 || c.at < c.next[0][0]) return;
        c.at = c.next[0][0]; c.frames = 0;
        stepCombo();
        if (c.next.length > 0) return;
        endCombo();
        if (c.again) startCombo();
    }

    /// the growth of the hero from the damage he does (SnC of New Balance): the plugin works in this way of the game only, the scripts say it with a number
    const grows = () => { const mode = variable("RX_FMODE"); return mode !== null && mode !== 0 && keysOf("KEY_SHOW_SNC") !== null; };

    /// A scene that the player may leave out: the voyage of a boat, a concert. The plugin asks the scripts for it and takes G or R
    function hasScene() {
        if (!wanted("skip") || !has(SCENE) || !has(SKIP)) return false;
        const h = hero();
        return h !== null && h.valid !== false && Number(call(SCENE)) === 1;
    }

    /// the credits at the end of the game: the plugin asks for Escape itself, the scripts do not know it
    const hasCredits = () => wanted("skip") && variable(CREDITS) === 1 && hero() !== null;

    function look() {
        const h = hero(), out = [];
        if (hasCredits() || hasScene()) { endCombo(); panel = null; list = [{ slot: 0, id: "skip", text: t("skip"), on: true }]; return; }
        if (alive(h)) {
            if (wanted("sprint") && has("B_HOTKEY_SPRINT") && keysOf("KEY_SPRINT") !== null) out.push({ slot: 0, id: "sprint", text: t("sprint"), on: variable("SPRINT_ACTIVE") === 1 });
            const kind = wanted("ammo") ? weaponOf(h) : null;
            if (kind !== null) out.push({ slot: 1, id: "ammo", text: t(kind), on: panel !== null && panel.id === "ammo" });
            if (wanted("summons") && SUMMONS.some(([, key]) => keysOf(key) !== null) && creatures().length > 0) out.push({ slot: 2, id: "summons", text: t("summons"), on: panel !== null && panel.id === "summons" });
            if (wanted("snc") && grows()) out.push({ slot: 5, id: "snc", text: t("snc"), on: true });
        }
        if (hold !== null && wanted("combo") && armed(h)) out.push({ slot: 3, id: "combo", text: t("combo"), on: combo !== null });
        else endCombo();
        list = out;
        if (panel !== null && !out.some(b => b.id === panel.id)) panel = null;
    }

    /// the key of the plugin; for the log what it was
    function send(name) {
        const keys = keysOf(name);
        if (keys === null) return false;
        const asked = press(keys);
        if (told < 40) { ++told; log(`[button] ${name} (${textOf(name)}): ${asked ? "the scripts have asked for it" : "for the next frame of the plugins"}`); }
        return asked;
    }

    const note = text => { if (told < 40) { ++told; log(`[button] ${text}`); } };
    /// The commands work on the list of creatures that the plugin keeps itself, and not every creature of this engine gets into it (a savegame):
    /// what has not happened after a moment is done here
    const check = fn => later.push({ at: clock + PATIENCE, fn });
    /// The window of SnC: the loop of the plugin looks for its key, the scripts have nothing to do with it. They got it too, and the one that opens
    /// locks took it: "Nie znam się na otwieraniu zamków!" and no window
    function grow() {
        const name = "KEY_SHOW_SNC", keys = keysOf(name);
        if (keys === null) return;
        before = hasWindow();
        quiet(keys);
        window = true;
        note(`${name} (${textOf(name)}): for the loop of the plugin`);
        check(() => {
            if (!window) return;
            window = false;
            const same = bound().filter(([other, text]) => other !== name && String(combinationOf(text, phone)) === String(keys)).map(([other]) => other);
            note(`the window of SnC has not opened; the same key: ${same.join(", ") || "none"}; ${why()}`);
        });
    }
    const COMMANDS = {
        attack(key) {
            const target = focus();
            if (target === null) { say(t("noFocus")); return; }
            send(key);
            check(() => {
                const idle = creatures().filter(c => c.id !== target.id && (!c.target || c.target.id !== target.id));
                if (target.dead || idle.length === 0) return;
                if (variable("RX_SUMMONMODE") === 1) call("RX_QUICKPANEL_SUMMONMODE");
                for (const c of idle) attack(c, target);
                note(`${idle.length} creatures attack ${target.name}`);
            });
        },
        mode(key) {
            const before = variable("RX_SUMMONMODE");
            send(key);
            check(() => { if (variable("RX_SUMMONMODE") === before && has("RX_QUICKPANEL_SUMMONMODE")) { call("RX_QUICKPANEL_SUMMONMODE"); note(`the creatures: ${before} -> ${variable("RX_SUMMONMODE")}`); } });
        },
        teleport(key) {
            if (clock < callAt) { say(t("wait") + Math.ceil((callAt - clock) / 1000)); return; }
            callAt = clock + (variable("RX_NECROSUMMONWAY") === 179935 ? CALL_SOONER : CALL_AGAIN) * 1000;
            send(key);
            check(() => {
                const h = hero(), all = creatures(), far = all.filter(c => Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) > NEAR);
                far.forEach((c, i) => { const a = 2 * Math.PI * i / far.length; c.setPosition(h.x + Math.cos(a) * PLACE, h.y, h.z + Math.sin(a) * PLACE); });
                if (far.length > 0) note(`${far.length} of ${all.length} creatures are put next to the hero`);
            });
        },
        reset(key) {
            send(key);
            check(() => { const all = creatures(); for (const c of all) c.remove(); if (all.length > 0) { if (has("UNION_NO_SUMMONS")) call("UNION_NO_SUMMONS", 0); note(`${all.length} creatures are sent away`); } });
        }
    };

    function sprint() {
        const before = variable("SPRINT_ACTIVE");
        // the scripts ask for the key themselves and say no in water or in a fall; when they are not reached at all the button does their part
        if (!send("KEY_SPRINT")) call("B_HOTKEY_SPRINT");
        if (told < 40) log(`[button] the sprint: ${before} -> ${variable("SPRINT_ACTIVE")}`);
    }

    function choose(kind, k) {
        if (k.count <= 0) { say(t("none") + t(k.item)); return; }
        if (variable(AMMO[kind].now) === k.type) { say(t("now") + t(k.item)); return; }
        call(AMMO[kind].equip, k.type, 0, 1);
        if (told < 40) { ++told; const a = hero().ammo; log(`[button] ${k.item}: the weapon has ${a ? `${a.instance}, ${a.count}` : "nothing"} now`); }
    }

    /// what the open list has: {text, right, color, act, stays}
    function rowsOf(id) {
        if (id === "summons") return SUMMONS.filter(([, key]) => keysOf(key) !== null).map(([what, key]) => {
            if (what === "mode") {
                const passive = variable("RX_SUMMONMODE") === 1;
                return { text: t(passive ? "passive" : "active"), color: passive ? GREY : GOLD, stays: true, act: () => COMMANDS.mode(key) };
            }
            return { text: t(what), color: WHITE, act: () => COMMANDS[what](key) };
        });
        const kind = weaponOf(hero());
        if (kind === null) return [];
        const now = variable(AMMO[kind].now);
        return kindsOf(kind).map(k => ({ text: t(k.item), right: String(k.count), color: k.type === now ? GOLD : k.count > 0 ? WHITE : GREY, act: () => choose(kind, k) }));
    }

    /// the list in the middle of the screen, 0..8192 is all of it
    function draw() {
        const rows = [...rowsOf(panel.id), { text: t("close"), color: GREY, act: () => { } }];
        const high = Math.max(LEAST, Math.min(760, Math.floor(6600 / rows.length))), line = screen.textSize("0", FONT).height, scale = high * TEXT_PART / Math.max(1, line);
        const wide = Math.max(1900, ...rows.map(r => (screen.textSize(r.text, FONT).width + (r.right === undefined ? 0 : screen.textSize(`  ${r.right}`, FONT).width)) * scale + 500));
        const x = (8192 - wide) / 2, top = Math.max(200, (8192 - high * rows.length) / 2), out = [];
        shape = { x, top, wide, high, rows };
        rows.forEach((r, i) => {
            const y = top + i * high, middle = y + (high - line * scale) / 2;
            // the picture of the boxes of the game; without one (no such texture) the words alone
            if (screen.hasImage("DLG_CONVERSATION.TGA")) out.push({ image: "DLG_CONVERSATION.TGA", x, y: y + 20, width: wide, height: high - 40, color: panel.down === i ? 0xFFFFFFFF : 0xD0FFFFFF });
            if (r.right === undefined) out.push({ text: r.text, font: FONT, x: x + (wide - screen.textSize(r.text, FONT).width * scale) / 2, y: middle, scale, color: r.color });
            else {
                out.push({ text: r.text, font: FONT, x: x + 200, y: middle, scale, color: r.color });
                out.push({ text: r.right, font: FONT, x: x + wide - 200 - screen.textSize(r.right, FONT).width * scale, y: middle, scale, color: r.color });
            }
        });
        return out;
    }
    const rowAt = (x, y) => {
        if (shape === null || x < shape.x || x > shape.x + shape.wide || y < shape.top) return -1;
        const i = Math.floor((y - shape.top) / shape.high);
        return i < shape.rows.length ? i : -1;
    };

    return {
        /// `free`: a world is there and no window of a plugin has the screen
        tick(dt, free) {
            // "Absolute SnC" shows a page without a mouse: it is known by the window alone
            if (grown && !hasWindow()) { grown = false; note("the window of SnC is closed"); }
            if (window && !before && hasWindow()) { window = false; grown = true; note("the window of SnC is open"); }
            if (!free) { if (window) { window = false; note("the window of SnC is open"); } endCombo(); list = []; panel = null; since = Infinity; return []; }
            clock += dt;
            runCombo(dt);
            const due = later.filter(x => x.at <= clock);
            if (due.length > 0) { later = later.filter(x => x.at > clock); if (alive(hero())) for (const { fn } of due) { try { fn(); } catch (e) { note(`a command: ${e.message}`); } } since = Infinity; }
            since += dt;
            if (since >= EVERY) { since = 0; look(); }
            return panel === null ? [] : draw();
        },
        buttons: () => list,
        /// the window of SnC is open: the finger is its mouse and the button "back" closes it, as in the other windows
        hasGrown: () => grown,
        /// every button that this game can have, each in its place: the editor of the buttons shows them, also the ones that are not there now
        all() {
            const out = [];
            if (wanted("sprint") && has("B_HOTKEY_SPRINT")) out.push({ slot: 0, id: "sprint", text: t("sprint"), on: true });
            if (wanted("ammo") && Object.values(AMMO).some(a => has(a.equip))) out.push({ slot: 1, id: "ammo", text: t("arrows"), on: true });
            if (wanted("summons") && variable("RX_SUMMON_ID") !== null) out.push({ slot: 2, id: "summons", text: t("summons"), on: true });
            if (wanted("combo") && hold !== null) out.push({ slot: 3, id: "combo", text: t("combo"), on: true });
            if (wanted("snc") && grows()) out.push({ slot: 5, id: "snc", text: t("snc"), on: true });
            return out;
        },
        press(id) {
            if (id === "skip") { if (hasCredits()) { note("the credits are left out"); quiet([ESCAPE]); } else if (hasScene()) { note("the scene is left out"); call(SKIP); } }
            else if (id === "sprint") sprint();
            else if (id === "snc") grow();
            else if (id === "combo") { if (combo !== null) combo.again = true; else if (hold !== null && armed(hero())) startCombo(); }
            else if (id === "ammo" || id === "summons") { panel = panel !== null && panel.id === id ? null : { id, down: -1 }; shape = null; }
            since = Infinity;
        },
        isOpen: () => panel !== null,
        /// another world, another game
        newGame() { endCombo(); list = []; panel = null; later = []; callAt = 0; since = Infinity; window = false; grown = false; },
        close() { const was = panel !== null; panel = null; since = Infinity; return was; },
        /// a finger while the list is open: a row is chosen when it goes up on the row where it came down; beside the list closes it
        touch({ x, y, phase }) {
            if (panel === null) return;
            const at = rowAt(x, y);
            if (phase === "down") { panel.down = at; panel.began = true; return; }
            if (phase !== "up") { if (at !== panel.down) panel.down = -1; return; }
            if (panel.began !== true) return;               // the finger that has opened the list
            const row = at >= 0 && at === panel.down ? shape.rows[at] : null;
            panel.down = -1;
            if (row === null) { if (at < 0) this.close(); return; }
            if (row.stays !== true) this.close();
            row.act();
            since = Infinity;
        }
    };
}

module.exports = { createHotkeys, NORMAL };
