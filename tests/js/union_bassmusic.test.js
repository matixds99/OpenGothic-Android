// The music of the zones from MP3 files (mods/union/lib/addons/bassmusic.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const [def] = require("../../mods/union/lib/addons/bassmusic.js");
const { createSettings } = require("../../mods/union/lib/addons/common.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const META = "META\n{\n  Parser = Music;\n  Engine = G2A;\n};\n";
const NB = META + `
// instance OLD_DAY_STD(C_MUSICTHEME_STANDARD) { file = "OLD.mp3"; };
instance SYS_MENU(C_MUSICTHEME_DEF) { file = "GAMESTART.WAV"; //MUSIC.mp3
  vol = 0.85; };
instance DSP_DAY_STD(C_MUSICTHEME_STANDARD) { file = "Plato_Day.mp3|Varant.MP3|Third"; vol = 0.3; };
instance DSP_NGT_STD(C_MUSICTHEME_STANDARD) { file = "Plato_Day.mp3|Varant.MP3|Third"; vol = 0.5; };
instance DSP_DAY_FGT(C_MUSICTHEME_FIGHT) { file = "Fight.mp3"; vol = 0.4; };
instance OWD_DAY_STD(C_MUSICTHEME_STANDARD) { /* two */ file = "Gone.mp3"; vol = 0.4; };
instance ADW_DAY_STD(C_MUSICTHEME_STANDARD) { file = "Valley.mp3"; vol = 0.6; };
`;

function make({ set = {}, scripts = [{ name: "SYSTEM/AUTORUN/BASSMUSICCONTROLLER_NB.D", text: NB }], game = ["PIR_DAY_STD", "OWD_DAY_STD"], files = [], formats = ["MP3", "WAV"], checked = true, world = "NEWWORLD.ZEN" } = {}) {
    const g = { played: [], volumes: [], log: [], theme: null, state: null, mode: "Normal", files: ["PLATO_DAY.MP3", "VARANT.MP3", "THIRD.MP3", "FIGHT.MP3", "VALLEY.MP3", ...files], place: null, world, stops: 0 };
    const places = createPlaces({ list: () => [{ name: "zCMusicSystem::PlayThemeByScript", args: "text" }], wrap: (name, fn) => { g.place = fn; } });
    const music = {
        formats, checked, stop() { g.stops++; g.state = null; g.theme = "MUSIC.DAT"; },
        has: f => g.files.includes(f), state: () => g.state, volume: (v, ms) => g.volumes.push([v, ms]),
        play(list, o) { g.played.push([list, o]); g.state = { index: o.index || 0, time: o.time || 0, over: false }; g.theme = null; return true; }
    };
    const settings = createSettings({ defaults: def.defaults, value: (s, k) => k in set ? set[k] : null, seen() { } });
    g.run = def.create({ gothic: "G2", settings, log: t => g.log.push(t), random: () => 0, game: { music, camera: { state: () => ({ mode: g.mode, talk: null }) }, scripts: () => scripts, around: places.around, world: { name: () => g.world } } });
    /// a zone asks, as WorldSound::setMusic: the theme of the game replaces the files
    g.zone = name => {
        const original = () => { if (!game.includes(name)) return 0; g.theme = name; g.state = null; return 1; };
        const r = g.place === null ? undefined : g.place(null, [name], original);
        return r === undefined ? original() : r;
    };
    return g;
}

test("music: the themes of the scripts, without the comments, for this game only", () => {
    const t = def.readThemes([{ text: NB }, { text: NB.replace("Parser = Music", "Parser = Menu").replace("Valley", "Menu") }, { text: NB.replace("G2A", "G1").replace("Valley", "One") },
        { text: `${META}instance ADW_DAY_STD(C_MUSICTHEME_STANDARD) { file = "New.mp3"; };` }]);
    assert.deepEqual([...t.keys()], ["SYS_MENU", "DSP_DAY_STD", "DSP_NGT_STD", "DSP_DAY_FGT", "OWD_DAY_STD", "ADW_DAY_STD"]);
    assert.deepEqual(t.get("DSP_DAY_STD"), { files: ["PLATO_DAY.MP3", "VARANT.MP3", "THIRD.MP3"], volume: 0.3 });
    assert.deepEqual(t.get("ADW_DAY_STD"), { files: ["NEW.MP3"], volume: 1 }, "the last file wins");
    assert.deepEqual(t.get("SYS_MENU").files, ["GAMESTART.WAV"]);
});

test("music: a zone with files, the next one with the same goes on, one without them is of the game", () => {
    const g = make();
    assert.match(g.log[0], /4 themes of BassMusicController, 2 files are not in the game: GAMESTART\.WAV, GONE\.MP3/);
    assert.match(g.log[1], /SYS_MENU: GAMESTART\.WAV is not in the game; the theme of Music\.dat plays/);
    assert.equal(g.zone("DSP_DAY_STD"), 1);
    assert.deepEqual(g.played[0], [["PLATO_DAY.MP3", "VARANT.MP3", "THIRD.MP3"], { volume: 0.3, fadeIn: 4000, fadeOut: 3000 }]);
    assert.equal(g.zone("DSP_NGT_STD"), 1);
    assert.equal(g.played.length, 1, "the night has the same files");
    assert.deepEqual(g.volumes, [[0.5, 1000]]);
    assert.equal(g.zone("PIR_DAY_STD"), 1);
    assert.equal(g.theme, "PIR_DAY_STD");
    assert.equal(g.zone("DSP_NGT_STD"), 1);
    assert.equal(g.played.length, 2, "the theme of the game has ended the files");
    assert.equal(g.zone("OWD_DAY_STD"), 1);
    assert.equal(g.theme, "OWD_DAY_STD", "the file is missing: the theme of the game");
    assert.equal(g.zone("XYZ_DAY_FGT"), 0, "nobody has it, the game tries the next name");
});

test("music: the file of the main menu plays once after the start, then the theme of the game", () => {
    const g = make({ set: { menuMusic: 1 }, files: ["GAMESTART.WAV"], world: "" });
    assert.deepEqual(g.played, [[["GAMESTART.WAV"], { volume: 0.85, fadeIn: 0, fadeOut: 3000, loop: false }]]);
    g.state.time = 9000; g.run.tick(250);
    assert.equal(g.stops, 0, "it plays");
    g.state = { index: 0, time: 17400, over: true }; g.run.tick(250); g.run.tick(250);
    assert.deepEqual([g.stops, g.theme, g.played.length], [1, "MUSIC.DAT", 1]);
    assert.ok(g.log.some(t => /SYS_MENU has ended after 17 s/.test(t)));
    // after a game the menu has the theme of the game only
    g.world = "NEWWORLD.ZEN"; g.zone("DSP_DAY_STD"); g.run.tick(250);
    assert.equal("loop" in g.played[1][1], false, "the music of a zone goes on and on");
    g.world = ""; g.state = null; g.run.tick(250); g.run.tick(250);
    assert.equal(g.played.length, 2);
});

test("music: SYS_MENU.MP3 of the player is the music of the main menu, also after a game", () => {
    const g = make({ files: ["GAMESTART.WAV", "SYS_MENU.MP3"], world: "" }), menu = [["SYS_MENU.MP3"], { volume: 1, fadeIn: 1000, fadeOut: 3000 }];
    assert.deepEqual(g.played, [menu], "without the intro, again and again");
    g.run.menu({}); g.run.tick(250);
    assert.equal(g.played.length, 1, "another page of the menu: it goes on");
    g.world = "NEWWORLD.ZEN"; g.zone("DSP_DAY_STD"); g.run.menu({}); g.run.tick(250);
    assert.equal(g.played.length, 2, "the menu in a game has the music of the zone");
    // the game ends: its menu opens, then its theme comes
    g.world = ""; g.run.menu({}); g.state = null; g.run.tick(250);
    assert.deepEqual(g.played.slice(2), [menu]);
    // the loading screen has its own theme
    g.state = null; g.run.tick(250); g.run.tick(250);
    assert.equal(g.played.length, 3);
    // a broken file: the theme of the game, once
    g.run.menu({}); g.run.tick(250); g.state = { index: 0, time: 0, over: true }; g.run.tick(250); g.run.menu({}); g.run.tick(250);
    assert.deepEqual([g.stops, g.played.length, g.theme], [1, 4, "MUSIC.DAT"]);
    assert.ok(g.log.some(t => /SYS_MENU.MP3 cannot be played/.test(t)));
});

test("music: the log says whether the themes of the game are in its files", () => {
    assert.ok(make({ files: ["EGE_DAY_STD.SGT"] }).log.some(t => /none \(SYS_MENU.MP3 in _work\/Data\/Music\).*SYS_MENU.SGT no, EGE_DAY_STD.SGT yes/.test(t)));
});

test("music: a file of the main menu that cannot be played, and a game that is loaded over it", () => {
    const g = make({ set: { menuMusic: 1 }, files: ["GAMESTART.WAV"], world: "" });
    g.state = { index: 0, time: 0, over: true }; g.run.tick(250); g.run.tick(250);
    assert.deepEqual([g.stops, g.theme, g.played.length], [1, "MUSIC.DAT", 1]);
    assert.ok(g.log.some(t => /SYS_MENU cannot be played/.test(t)));
    const h = make({ set: { menuMusic: 1 }, files: ["GAMESTART.WAV"], world: "" });
    h.state = null; h.run.tick(250); h.run.tick(250);
    assert.equal(h.stops, 0, "the loading screen has put its theme over it");
});

test("music: the menu of the mod can be turned off, and it changes at once", () => {
    assert.equal(make({ files: ["GAMESTART.WAV"], world: "" }).played.length, 0, "off without a choice of the player");
    const set = { menuMusic: 0 }, g = make({ set, files: ["GAMESTART.WAV"], world: "" });
    g.run.tick(250);
    assert.equal(g.played.length, 0);
    set.menuMusic = 1; g.run.tick(250);
    assert.equal(g.played.length, 1);
    set.menuMusic = 0; g.run.tick(250);
    assert.deepEqual([g.stops, g.theme], [1, "MUSIC.DAT"]);
    // in a game the switch does not touch the music of the zone
    g.world = "NEWWORLD.ZEN"; g.zone("DSP_DAY_STD"); set.menuMusic = 1; g.run.tick(250); set.menuMusic = 0; g.run.tick(250);
    assert.deepEqual([g.stops, g.played.length], [1, 2]);
    assert.deepEqual(def.table.map(r => r.key), ["menuMusic"]);
});

test("music: an older program and a game without the file keep the menu of the game", () => {
    for (const [set, why] of [[{ formats: null, files: ["GAMESTART.WAV"] }, /a new APK is needed/], [{ checked: false, files: ["GAMESTART.WAV"] }, /a new APK is needed/], [{}, /is not in the game/]]) {
        const g = make({ ...set, set: { menuMusic: 1 }, world: "" }); g.run.tick(250);
        assert.equal(g.played.length, 0);
        assert.match(g.log[1], why);
    }
});

test("music: a fight", () => {
    const fight = set => { const g = make({ set }); g.zone("DSP_DAY_STD"); g.state = { index: 1, time: 65000, over: false }; g.fight = g.zone("DSP_DAY_FGT"); g.zone("DSP_DAY_STD"); return g; };
    let g = fight({});
    assert.deepEqual(g.played.map(p => p[0].length), [3, 1, 3]);
    assert.equal(g.played[1][1].fadeIn, 1000);
    assert.equal(g.played[2][1].time, undefined, "from the beginning");
    g = fight({ restoreMusicAfterFight: 1 });
    assert.deepEqual([g.played[2][1].index, g.played[2][1].time], [1, 65000]);
    g = fight({ forbidFightTheme: 1 });
    assert.equal(g.fight, 0);
    assert.equal(g.played.length, 1, "the music of the zone goes on");
});

test("music: one file without the variations, quiet in a talk", () => {
    const g = make({ set: { playVariations: 0, fadeMusicInDialog: 2, fadeInStd: 5 } });
    g.run.tick(1000);
    g.zone("DSP_DAY_STD");
    assert.deepEqual(g.played[0], [["PLATO_DAY.MP3"], { volume: 0.3, fadeIn: 25, fadeOut: 3000 }]);
    g.run.tick(1000);
    assert.deepEqual(g.volumes, []);
    g.mode = "Dialog"; g.run.tick(250); g.run.tick(250);
    g.mode = "Normal"; g.run.tick(250);
    assert.deepEqual(g.volumes.map(v => v[0]), [0.15, 0.3]);
    const still = make();
    still.zone("DSP_DAY_STD"); still.mode = "Dialog"; still.run.tick(1000);
    assert.deepEqual(still.volumes, [], "off is the normal one");
});

test("music: files that cannot be played leave the zone to the game", () => {
    const g = make({ game: ["ADW_DAY_STD"] });
    g.zone("ADW_DAY_STD");
    g.state = { index: 0, time: 0, over: true };
    assert.equal(g.zone("ADW_DAY_STD"), 1);
    assert.equal(g.theme, "ADW_DAY_STD");
    g.zone("ADW_DAY_STD");
    assert.equal(g.played.length, 1, "they are not tried again");
});

test("music: without the scripts the place is not touched, the plugin is known by its scripts", () => {
    assert.equal(make({ scripts: [] }).place, null);
    const found = names => def.found(names.map(name => ({ name })));
    assert.equal(found(["SYSTEM/AUTORUN/BASSMUSICCONTROLLERMENU.D", "SYSTEM/AUTORUN/NB/BASSMUSICCONTROLLER_NB.D"]).name, "SYSTEM/AUTORUN/NB/BASSMUSICCONTROLLER_NB.D");
    assert.equal(found(["BASSMUSICCONTROLLERMENU.D", "OTHER.D"]), undefined);
});

test("music: the rows of its menu", () => {
    const row = key => def.translate({ section: "UNION_BASS_CONTROLLER", key, label: "x", hint: "" }, "pl");
    assert.equal(row("reverbActive"), null);
    assert.equal(row("forbidFightTheme").label, "Bez muzyki walki");
    assert.equal(def.translate({ section: "OTHER", key: "forbidFightTheme", label: "x" }, "pl").label, "x");
});

test("music: the bridge of the game has what the mod calls", () => {
    const root = path.join(__dirname, "..", ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
    const bridge = read("common/scripting/game/game_music.cpp");
    for (const f of ["has", "play", "volume", "stop", "state"]) assert.match(bridge, new RegExp(`js::fn\\(ctx,music,"${f}"`));
    assert.match(bridge, /JS_SetPropertyStr\(ctx,music,"formats",formats\)/);
    assert.match(bridge, /JS_SetPropertyStr\(ctx,music,"checked",JS_TRUE\)/);
    assert.match(bridge, /JS_NewString\(ctx,"OGG"\)/);
    assert.match(read("common/world/worldsound.cpp"), /Place playThemePlace\("zCMusicSystem::PlayThemeByScript","text"\)/);
    assert.ok(fs.existsSync(path.join(root, "lib/dr_libs/LICENSE")));
    assert.match(read("THIRD_PARTY.md"), /`lib\/dr_libs`/);
});
