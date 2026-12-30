// BassMusicController: the music of the zones from MP3 files (New Balance). Its scripts (BASSMUSICCONTROLLER*.D, Parser = Music) give themes to
// the names that the zones ask for: OWD_DAY_STD, OWD_NGT_FGT... The game asks here for each theme (the place zCMusicSystem::PlayThemeByScript), the
// files are played by it (`music`). A theme without a file, and all of them without this plugin, is the one of Music.dat.
// The theme of the main menu (SYS_MENU) is not asked for: the plugin plays it one time when the game has started, loud at once, as the game its sound GAMESTART,
// then comes the theme of Music.dat, or at once when the file cannot be played. It is off until the player turns it on (menuMusic): New Balance
// of today does not play it, as its player has seen.
// A file of the player SYS_MENU.MP3 (OGG, WAV) in _work/Data/Music is the music of the main menu in place of both.
"use strict";

const { readMeta } = require("../compiler.js");

const SECTION = "UNION_BASS_CONTROLLER", PLACE = "zCMusicSystem::PlayThemeByScript", FILE = "BASSMUSICCONTROLLER.DLL", MENU = "SYS_MENU";
const FADES = { FGT: "fadeInFgt", THR: "fadeInThr", STD: "fadeInStd" };
const QUIET = [1, 0.75, 0.5, 0.25];            // fadeMusicInDialog: off, weak, medium, strong
const QUIET_IN = 700, LOOK = 200;              // ms

// the menu comes with the plugin. What is not here has nothing to do in OpenGothic
const TABLE = [{ section: SECTION, key: "menuMusic", pl: ["Wstęp w menu głównym", "GAMESTART.WAV raz po starcie gry, potem motyw menu"],
    en: ["The intro in the main menu", "GAMESTART.WAV once after the start of the game, then the theme of the menu"] }];
const OWN = ["SYS_MENU.MP3", "SYS_MENU.OGG", "SYS_MENU.WAV"];
// themes of the game that the log looks for: the game reads them from some folders of the disk only, `music.has` sees the archives and all folders
const SEGMENTS = ["SYS_MENU.SGT", "EGE_DAY_STD.SGT"];
const NAMES = {
    showDebugInfo: null, reverbActive: null, cleanSounds: null,
    restoreMusicAfterFight: { label: "Po walce graj dalej", hint: "utwór wraca do miejsca, w którym przerwała go walka" },
    forbidFightTheme: { label: "Bez muzyki walki", hint: "w walce gra dalej muzyka okolicy" },
    playVariations: { label: "Różne utwory", hint: "gdy okolica ma kilka utworów, grają po kolei w losowej kolejności" },
    fadeMusicInDialog: { label: "Cichsza muzyka w rozmowach", hint: "" }
};

function translate(row, language) {
    if (row.section === undefined || row.section.toUpperCase() !== SECTION) return row;
    const key = Object.keys(NAMES).find(k => k.toUpperCase() === String(row.key).toUpperCase());
    if (key === undefined) return row;
    if (NAMES[key] === null) return null;
    return language === "pl" ? { ...row, ...NAMES[key] } : row;
}

/// the themes of the scripts [{name, text}]: Map of the name → {files, volume}. The last one of a name counts, as in the parser
function readThemes(sources, game = "G2") {
    const themes = new Map();
    for (const { text } of sources) {
        const meta = readMeta(text);
        if (meta.parser !== "MUSIC" || (meta.engine.length > 0 && !meta.engine.some(e => e.startsWith(game)))) continue;
        const plain = text.replace(/"[^"\n]*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, m => m[0] === "\"" ? m : " ");
        for (const [, name, body] of plain.matchAll(/\binstance\s+(\w+)\s*\(\s*\w+\s*\)\s*\{((?:"[^"\n]*"|[^}"])*)\}/gi)) {
            const file = /\bfile\s*=\s*"([^"]*)"/i.exec(body), vol = /\bvol\s*=\s*([\d.]+)/i.exec(body);
            const files = (file === null ? "" : file[1]).split("|").map(f => f.trim().toUpperCase()).filter(f => f !== "").map(f => f.includes(".") ? f : `${f}.MP3`);
            themes.set(name.toUpperCase(), { files, volume: vol === null ? 1 : Math.max(0, Math.min(1, Number(vol[1]) || 0)) });
        }
    }
    return themes;
}

/// `music` and `camera` of the game, `around(place, fn)`, `scripts()` the .D files of the plugins
function createBassMusic({ game, gothic, settings, log = () => { }, random = Math.random }) {
    const { music } = game, get = key => settings.get(SECTION, key), ms = key => Math.max(25, Math.min(10000, get(key)));
    const themes = readThemes(game.scripts().filter(s => /BASSMUSICCONTROLLER/i.test(s.name)), gothic), missing = new Set();
    // an older program reads MP3 files only and has no `formats`
    // and a WAV file only with `checked`: a program before it has made a noise of the one of New Balance, which is an OGG file by its bytes
    const formats = Array.from(music.formats || ["MP3"]).filter(f => f === "MP3" || music.checked === true), plays = f => formats.some(x => f.endsWith(`.${x}`));
    const menu = themes.get(MENU), menuFiles = menu === undefined ? [] : menu.files;
    for (const [name, theme] of themes) {
        const files = theme.files.filter(f => plays(f));
        theme.files = files.filter(f => music.has(f) || !missing.add(f));
        if (theme.files.length === 0) themes.delete(name);
    }
    log(`[music] ${themes.size} themes of BassMusicController${missing.size > 0 ? `, ${missing.size} files are not in the game: ${[...missing].slice(0, 5).join(", ")}` : ""}`);
    if (menuFiles.length > 0 && !themes.has(MENU)) log(`[music] ${MENU}: ${menuFiles.map(f => `${f} ${!plays(f) ? "is not for this program, a new APK is needed" : "is not in the game"}`).join(", ")}; the theme of Music.dat plays`);

    log(`[music] the files that this program plays: ${formats.join(", ")}; the intro of the main menu is ${settings.on(SECTION, "menuMusic") ? "on" : "off"}`);

    let own = OWN.find(f => plays(f) && music.has(f));
    log(`[music] a file of the player for the main menu: ${own || `none (${OWN[0]} in _work/Data/Music)`}; in the files of the game: ${SEGMENTS.map(f => `${f} ${music.has(f) ? "yes" : "no"}`).join(", ")}`);

    let now = null;                            // what plays: {name, key, kind, list, volume, bad}
    let left = null;                           // what a fight has interrupted: {key, list, index, time}
    let quiet = 1, wait = 0;
    const broken = new Set();

    /// what plays really: the game may have put a theme of its own over it
    function current() {
        const s = now === null ? null : music.state();
        if (s === null) now = null;
        else if (s.over) { broken.add(now.key); now = null; }
        return s;
    }
    function order(files) {
        if (!settings.on(SECTION, "playVariations")) return files.slice(0, 1);
        const rest = files.slice(), list = [];
        while (rest.length > 0) list.push(...rest.splice(Math.min(rest.length - 1, Math.floor(random() * rest.length)), 1));
        return list;
    }
    /// the zone asks for a theme: 1 it plays here, 0 there is none, undefined: the game looks for it
    function asked(name) {
        const m = /^(.+)_(DAY|NGT)_(STD|THR|FGT)$/.exec(name), kind = m === null ? "STD" : m[3];
        if (kind !== "STD" && settings.on(SECTION, "forbidFightTheme")) return 0;
        const s = current(), theme = themes.get(name), key = theme === undefined ? "" : theme.files.join("|");
        const there = theme !== undefined && !broken.has(key);
        // the next zone has the same files: they go on
        if (there && now !== null && now.key === key) {
            now.kind = kind;
            if (now.volume !== theme.volume) { now.volume = theme.volume; music.volume(now.volume * quiet, 1000); }
            return 1;
        }
        if (kind !== "STD") { if (now !== null && now.kind === "STD") left = { key: now.key, list: now.list, index: s.index, time: s.time }; }
        const back = kind === "STD" && left !== null && left.key === key && settings.on(SECTION, "restoreMusicAfterFight") ? left : null;
        if (kind === "STD") left = null;
        if (!there) return undefined;
        const list = back === null ? order(theme.files) : back.list;
        const from = back === null ? {} : { index: back.index, time: back.time };
        if (!music.play(list, { volume: theme.volume * quiet, fadeIn: name === MENU ? 0 : ms(FADES[kind]), fadeOut: ms("fadeOutCurrent"), ...(name === MENU ? { loop: false } : {}), ...from })) return undefined;
        now = { name, key, kind, list, volume: theme.volume };
        log(`[music] ${name}: ${list.join(", ")}`);
        return 1;
    }
    if (themes.size > 0) game.around(PLACE, (self, args) => asked(String(args[0]).toUpperCase()));

    /// the main menu after the start of the program (zCMenu::Enter plays GAMESTART one time only), there is no world
    let wanted = settings.on(SECTION, "menuMusic");
    const noWorld = () => !!game.world && game.world.name() === "";
    function inMenu() { if (own === undefined && settings.on(SECTION, "menuMusic") && themes.has(MENU) && noWorld()) asked(MENU); }
    /// the file of the player, also after a game: the theme of the game has come over the files then
    function ownMenu() {
        if (own === undefined || !noWorld() || music.state() !== null) return;
        if (!music.play([own], { volume: 1, fadeIn: 1000, fadeOut: ms("fadeOutCurrent") })) return;
        now = { name: MENU, own: true, key: own, kind: "STD", list: [own], volume: 1 };
        log(`[music] the main menu: ${own}`);
    }
    let opened = false;
    inMenu();
    ownMenu();

    const talks = () => { const c = game.camera === null ? null : game.camera.state(); return !!c && (c.mode === "Dialog" || !!c.talk); };
    return {
        tick(dt) {
            wait -= dt;
            if (wait > 0) return [];
            wait = LOOK;
            // the player has turned the music of the menu on or off
            if (settings.on(SECTION, "menuMusic") !== wanted) {
                wanted = !wanted;
                if (wanted) inMenu();
                else if (now !== null && now.name === MENU && !now.own && current() !== null) { now = null; music.stop(); }
            }
            // a menu has opened, the game has given its theme by now
            if (opened) { opened = false; ownMenu(); }
            if (now === null) return [];
            // it plays once, then the theme of the menu of the game; so it is with a file that cannot be played
            if (now.name === MENU) {
                const s = music.state();
                if (s !== null && s.over) {
                    if (now.own) own = undefined;
                    log(`[music] ${now.own ? now.key : MENU} ${s.time > 0 ? `has ended after ${Math.round(s.time / 1000)} s` : "cannot be played"}; the theme of Music.dat plays`);
                    now = null;
                    music.stop();
                } else if (s === null) now = null;
                return [];
            }
            const level = QUIET[get("fadeMusicInDialog")] || 1, want = level < 1 && talks() ? level : 1;
            if (want !== quiet) { quiet = want; music.volume(now.volume * quiet, QUIET_IN); }
            return [];
        },
        menu() { opened = true; },
        newGame() { left = null; }
    };
}

module.exports = [{
    file: FILE, needs: "music", translate, table: TABLE,
    defaults: { [SECTION]: { menuMusic: 0, restoreMusicAfterFight: 0, forbidFightTheme: 0, playVariations: 1, fadeMusicInDialog: 0, fadeOutCurrent: 3000, fadeInFgt: 1000, fadeInThr: 1500, fadeInStd: 4000 } },
    /// the game does not list a DLL with this beginning of the name (they are libraries): the plugin is known by its scripts
    found: scripts => scripts.find(s => /(^|\/)BASSMUSICCONTROLLER(?!MENU)[^/]*\.D$/i.test(s.name)),
    readThemes, create: createBassMusic
}];
