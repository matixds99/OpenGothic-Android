// zCOption, the settings that a plugin reads and writes. The ones that the player has changed in the tab Union come first, then Gothic.ini of the
// game, then what the plugin takes when nothing is set.
"use strict";

// what OpenGothic itself reads: a plugin gets back what it has written there, the file stays as it is
const OURS = new Set(["GAME", "VIDEO", "SOUND", "KEYS", "ENGINE", "INTERNAL", "PERFORMANCE", "OPTIONS", "SKY_OUTDOOR", "RENDERER_D3D", "MOBILE"]);
// on a touch screen a window that only takes clicks at its own cursor cannot be used without it. These come before Gothic.ini (a copy from a PC may
// have them off), the choice of the player in the tab Union comes first
const FOR_TOUCH = new Map([["AST.BTOGGLECRAFTMOUSE", "1"],
    // the hero is not turned to the enemy: made for a mouse that turns him, with a stick he would miss. The player may turn it on
    ["AST.BSTRAFENFOCUSMELEE", "0"], ["AST.BSTRAFENFOCUSBOW", "0"], ["AST.BSTRAFENFOCUSMAG", "0"]]);
// The menu of the game hides an entry by these (HIDEIFOPTIONSET: "Save the game" of New Balance). The plugin writes them in the moment when the
// menu of the original engine opens, here the file is later than the menu: the entry stays, and the hook of the saving says no itself
const FOR_MENU = new Map([["AST.BCANSAVEGAME", "1"]]);
// the size of the screen: on a PC the file has it, here the screen of the phone is what it is. A plugin makes its windows with these pixels
const SCREEN = new Map([["VIDEO.ZVIDRESFULLSCREENX", "width"], ["VIDEO.ZVIDRESFULLSCREENY", "height"]]);
const DIR_SYSTEM = 0, DIR_SAVEGAMES = 2;

/// `store` keeps {"SECTION.key": value} and what the plugins take without one (seen)
function createOptions({ union, option, text, makeText, store, log = null, touch = false, size = null, music = () => { } }) {
    const known = new Map();            // "SECTION.key" -> {section, key, kind, normal, value}
    const bits = new DataView(new ArrayBuffer(4));
    const toFloat = v => { bits.setUint32(0, v); return bits.getFloat32(0); };

    const written = new Map(), waiting = new Map();      // "SECTION.KEY" -> the text; the ones that are not in the file yet
    const kept = new Map();             // "SECTION.KEY" -> the text that this mod has put into the file
    const nameOf = (section, key) => `${section}.${key}`.toUpperCase();
    /// the text of a setting, undefined when it is nowhere
    function find(section, key) {
        const side = SCREEN.get(nameOf(section, key)), pixels = side !== undefined && size !== null ? size()[side] : 0;
        if (pixels > 0) return String(pixels);
        const id = nameOf(section, key), own = written.get(id);
        if (own !== undefined) return own;
        let set = store.get(`${section.toUpperCase()}.${key}`);
        // the menu of the game has another value since it was put into the file: the player has chosen it there, that is the later choice
        if (set !== undefined && kept.has(id) && store.set) {
            const file = union.setting ? union.setting(section, key) : null;
            if (file !== null && file !== kept.get(id)) { kept.set(id, file); store.set(`${section.toUpperCase()}.${key}`, file); set = file; }
        }
        if (set !== undefined) return set === true ? "1" : set === false ? "0" : String(set);
        if (forced(section, key)) return FOR_TOUCH.get(nameOf(section, key));
        const file = union.setting ? union.setting(section, key) : null;
        return file === null ? undefined : file;
    }
    /// the touch screen decides, not the file
    const forced = (section, key) => touch && FOR_TOUCH.has(nameOf(section, key)) && store.get(`${section.toUpperCase()}.${key}`) === undefined;
    const YES = /^\s*(true|yes|on)\s*$/i;
    const number = t => YES.test(t) ? 1 : parseFloat(t) || 0;
    function read(kind, section, key, normal) {
        const id = `${section.toUpperCase()}.${key}`;
        const set = find(section, key);
        const value = set === undefined ? normal : kind === "text" ? set : kind === "bool" ? number(set) !== 0 : kind === "int" ? Math.trunc(number(set)) : number(set);
        store.seen(id, forced(section, key) ? value : normal);
        // for the log: the settings of the mouse of the plugins (the menus of crafting of New Balance want bToggleCraftMouse)
        if (!known.has(id) && /mouse|cursor/i.test(key) && log) log(`the setting [${section}] ${key} of a plugin: ${value} (${set === undefined ? "not set, what the plugin takes" : forced(section, key) ? "for the touch screen" : store.get(id) !== undefined ? "the tab Union" : "Gothic.ini"})`);
        known.set(id, { id, section, key, kind, normal, value });
        show(section, key, kind, value);
        return value;
    }

    /// the settings of the plugins in the file of the settings of the game, as the original does (zCOption::Read* writes what is not
    /// there yet): the menu of the options of the game shows them then (the menus of New Balance: [AST]...), not empty fields. What the
    /// player has chosen in the tab Union goes there too
    const shown = new Set();
    function show(section, key, kind, value) {
        const id = nameOf(section, key);
        if (key === "" || shown.has(id) || OURS.has(section.toUpperCase())) return;
        shown.add(id);
        const t = kind === "bool" ? (value ? "1" : "0") : String(value);
        const file = union.setting ? union.setting(section, key) : null;
        if (FOR_MENU.has(id)) { if (file !== FOR_MENU.get(id)) waiting.set(id, [section, key, FOR_MENU.get(id)]); return; }
        if (file === t) kept.set(id, t);        // the menu may change it from now on
        if (file === null || (store.has && store.has(`${section.toUpperCase()}.${key}`) && file !== t) || (forced(section, key) && file !== t)) waiting.set(id, [section, key, t]);
    }

    // Game_Init of a plugin puts the settings of a new game back to what they are normally (New Balance: SnC, the points for a level, the
    // monsters...). In the original it runs when the program starts, before the menu. Here it waits for the scripts, so it comes after the
    // player has chosen in the menu and started the game: then what the menu has shown stays
    let choices = null;                 // the ones that have stayed: "SECTION.key=value"
    function starting(run) {
        choices = [];
        try { run(); } finally { if (choices.length > 0 && log) log(`a new game keeps what the menu has shown: ${choices.join(", ")}`); choices = null; }
    }
    function stays(section, key, id, value) {
        const file = union.setting ? union.setting(section, key) : null, own = `${section.toUpperCase()}.${key}`;
        if (file === null || OURS.has(section.toUpperCase()) || FOR_MENU.has(id)) return false;
        // a choice in the tab Union that is not in the file yet is later than the file
        if (!touched.has(id)) { if (store.set && store.has(own)) store.set(own, file); kept.set(id, file); }
        const now = find(section, key);
        if (now !== value) choices.push(`${key}=${now}`);
        return true;
    }

    function write(section, key, value, temporary) {
        const id = nameOf(section, key);
        if (choices !== null && !temporary && key !== "" && stays(section, key, id, value)) return 1;
        if (FOR_MENU.has(id)) { written.set(id, value); show(section, key, "int", value); return 1; }
        // a plugin turns the music of the zones off while its own plays; the setting of the player stays as it is
        if (id === "SOUND.MUSICENABLED") music(number(value) !== 0);
        if (key === "" || find(section, key) === value) return 1;
        written.set(id, value);
        if (before !== null && before.has(id)) before.get(id)[1] = value;    // the plugin, not the player
        // the choice of the player in the tab would come before the file at the next start
        if (!temporary && store.set && store.has(`${section.toUpperCase()}.${key}`)) store.set(`${section.toUpperCase()}.${key}`, value);
        if (!temporary && !OURS.has(section.toUpperCase())) waiting.set(id, [section, key, value]);
        return 1;
    }
    /// the file is written between two frames and not more often than every 10 seconds: a new game writes many settings while it loads
    let last = 0;
    function keep(now = Date.now()) {
        if (waiting.size === 0 || now - last < 10000) return;
        last = now;
        flush();
    }
    /// at once: a menu of the game opens and shows what the plugins have written. From now on the file has the word, the player may change it there
    function flush() {
        if (waiting.size === 0 || !union.keepSettings) return;
        union.keepSettings([...waiting.values()]);
        for (const [id, [, , value]] of waiting) { kept.set(id, value); if (!FOR_MENU.has(id)) written.delete(id); }
        waiting.clear();
    }

    // --- a setting that changes while the plugins run (zCOption::InsertChangeHandler): the original calls the function of the plugin in the menu
    const watched = [];                 // {section, key, fn}
    const touched = new Set();          // "SECTION.KEY": what the player has changed since then
    let before = null;                  // "SECTION.KEY" -> [the setting, its text when the menu opened]
    function watch(section, key, fn) { if (fn !== 0) watched.push({ section, key, fn }); }
    /// another game: its scripts read the settings themselves
    function settle() { touched.clear(); }
    /// a menu opens
    function mark() { if (before === null) before = new Map([...watched, ...known.values()].map(e => [nameOf(e.section, e.key), [e, find(e.section, e.key)]])); }
    /// the menu is closed: true when a setting that a plugin knows has another value there
    function turned() {
        for (const [id, [e, t]] of before || []) if (find(e.section, e.key) !== t) touched.add(id);
        before = null;
        return touched.size > 0;
    }
    /// the functions of the settings that the player has changed, `call(fn, section, key, value)`
    function tell(call) {
        const all = watched.filter(w => touched.has(nameOf(w.section, w.key)));
        touched.clear();
        for (const w of all) { const t = find(w.section, w.key); call(w.fn, w.section, w.key, t === undefined ? "" : t); }
        return all.length;
    }

    function define() {
        const functions = [[option.read, key => key === 0 ? "" : union.str(key)], [option.readNamed, text]];
        for (const [f, name] of functions) {
            union.define(f.bool, { args: 3 }, (self, section, key, normal) => read("bool", text(section), name(key), normal !== 0));
            union.define(f.int, { args: 3 }, (self, section, key, normal) => read("int", text(section), name(key), normal | 0));
            union.define(f.dword, { args: 3 }, (self, section, key, normal) => read("int", text(section), name(key), normal));
            union.define(f.float, { args: 3, float: true }, (self, section, key, normal) => read("float", text(section), name(key), toFloat(normal)));
            union.define(f.text, { args: 4 }, (self, result, section, key, normal) => {
                makeText(result, read("text", text(section), name(key), normal === 0 ? "" : union.str(normal)));
                return result;
            });
        }
        // (section, key, value, temporary); a zSTRING lies on the stack itself, its text is the third word
        for (const [f, name] of [[option.write, key => key === 0 ? "" : union.str(key)], [option.writeNamed, text]]) {
            union.define(f.bool, { args: 4 }, (self, section, key, v, temporary) => write(text(section), name(key), v ? "1" : "0", temporary));
            union.define(f.int, { args: 4 }, (self, section, key, v, temporary) => write(text(section), name(key), String(v | 0), temporary));
            union.define(f.dword, { args: 4 }, (self, section, key, v, temporary) => write(text(section), name(key), String(v >>> 0), temporary));
            union.define(f.float, { args: 4 }, (self, section, key, v, temporary) => write(text(section), name(key), String(Math.round(toFloat(v) * 1e6) / 1e6), temporary));
            union.define(f.text, { args: 8 }, (self, section, key, a, b, at, c, d, temporary) => write(text(section), name(key), at === 0 ? "" : union.str(at), temporary));
        }
        for (const address of option.exists) union.define(address, { args: 2 }, (self, section, key) => find(text(section), union.str(key)) !== undefined);

        // the folders of the game (zTOptionPaths), see openFile of the emulator
        const folders = new Map();
        union.define(option.getDir, { args: 1 }, (self, id) => {
            if (!folders.has(id)) {
                const ptr = union.alloc(20);
                makeText(ptr, id === option.rootDir ? "C:\\Gothic" : id === DIR_SAVEGAMES ? "\\Saves\\" : id === DIR_SYSTEM ? "\\System\\" : "\\_work\\Data\\");
                folders.set(id, ptr);
            }
            return folders.get(id);
        });
    }

    /// a setting of this mod itself, it is in the tab Union with the ones of the plugins
    const own = (section, key, normal) => read("int", section, key, normal);

    /// a plugin or the scripts have asked for it; its value now as a number, null when nobody has asked
    const asked = (section, key) => known.has(`${section.toUpperCase()}.${key}`);
    function current(section, key) {
        const e = known.get(`${section.toUpperCase()}.${key}`), t = find(section, key);
        return e === undefined ? null : t !== undefined ? number(t) : Number(e.normal) || 0;
    }

    return { define, find, own, keep, flush, starting, watch, settle, mark, turned, tell, asked, current, changed: id => { touched.add(id.toUpperCase()); written.delete(id.toUpperCase()); shown.delete(id.toUpperCase()); }, list: () => [...known.values()] };
}

exports.createOptions = createOptions;
