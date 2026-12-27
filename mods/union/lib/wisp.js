// The wisp of Union_Ognik (UNION_WISP_H.DLL): L-Shift+F5 calls it, it flies with the player, collects the things that lie around
// and brings what the dead have. The plugin moves a character of the engine by itself, so here it is made of the parts of OpenGothic
// (effects, items) with the numbers of the plugin. Its look comes from the script of the plugin (OGNIK_KING_PFX.D).
"use strict";

const { parse, Scripts } = require("./daedalus.js");

const FILE = "UNION_WISP_H.DLL", SECTION = "Ognik";
const SPEED = 0.9036;                   // cm in a ms
const SEE = 2000, REACH = 200, NEAR = 200, FAR = 3500, BEHIND = 200, HEAD = 100;
const SEARCH_EVERY = 250, CALL_EVERY = 1000, FORGET_AFTER = 10000;
const LIGHT = 900;
const FONT = "FONT_OLD_10_WHITE.TGA";

// ITEM_KAT_*: keys, gold and torches are always taken
const ALWAYS = 0x101;
const CATEGORIES = { TakeWeapons: 0x0E, TakePotions: 0x80, TakeFood: 0x20, TakeArmor: 0x10, TakeMagic: 0x80000000, TakeRunes: 0x200, TakeDocs: 0x40 };
const DEFAULTS = { TakeWeapons: 1, TakePotions: 1, TakeFood: 1, TakeArmor: 1, TakeMagic: 1, TakeRunes: 1, TakeDocs: 1, TakeDead: 1, TakeRooms: 0 };

const TEXT = {
    pl: { name: "Płomyk", called: "Ognik przywołany", sent: "Ognik odesłany", searching: "Szukanie.", found: "Coś znaleziono!", call: "Przywołany", hint: "klawiatura: Shift+F5", light: "Świeci w ciemności", yes: "tak", no: "nie" },
    en: { name: "Wisp", called: "The wisp has come", sent: "The wisp is gone", searching: "Searching.", found: "Something found!", call: "Called", hint: "keyboard: Shift+F5", light: "Shines in the dark", yes: "yes", no: "no" }
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/// the particle effects of the scripts of the plugin: {NAME: {field: value}}
function readParticles(sources, log) {
    const out = {};
    for (const { name, text } of sources) {
        try {
            const file = parse(text);
            if (file.meta.PARSER !== "PFX") continue;
            const scripts = new Scripts({ fields: new Set(), builtin: () => 0 });
            const space = scripts.add(file);
            for (const s of file.symbols) {
                if (s.kind !== "instance") continue;
                const made = scripts.make(space ? `${space}:${s.name}` : s.name), fields = {};
                for (const [k, v] of Object.entries(made)) if (k !== "SPACE") fields[k.toLowerCase()] = v;
                out[s.name] = fields;
            }
        } catch (e) {
            log(`${name}: ${e.message}`);
        }
    }
    return out;
}

/// `value(section, key)` is a setting or null, `seen(id, normal)` keeps what is taken without one, `sources()` are the .D files.
/// `game` are the objects of the game: {effects, items, screen, world, player}
/// `humans()`: GIL_SEPERATOR_HUM of the scripts, the hero is a creature from it on (New Balance has more guilds of humans than the original).
/// `fetch(fn)`: runs `fn`, what it takes is not asked of the hooks of the plugins
function createWisp({ game, value, seen, sources, language, log, humans = () => 17, fetch = fn => fn() }) {
    let called = false, ready = false, effect = 0, lit = false, unseen = false;
    let at = null, target = null, sinceSearch = 0, sinceCall = CALL_EVERY, clock = 0;
    const failed = new Map();           // what could not be taken -> when

    // the menu of the plugin shows them also before the first game
    for (const [k, v] of Object.entries(DEFAULTS)) seen(`${SECTION.toUpperCase()}.${k}`, v);

    const t = () => TEXT[language()] || TEXT.en;
    const setting = key => { const v = value(SECTION, key); return v === null || Number.isNaN(Number(v)) ? DEFAULTS[key] !== 0 : Number(v) !== 0; };
    const shines = () => value(SECTION, "Light") === null || Number(value(SECTION, "Light")) !== 0;
    const say = text => game.screen.print(text);

    function prepare() {
        if (ready) return;
        ready = true;
        const all = readParticles(sources(), log);
        for (const name of ["OGNIKKING", "LIGHTSTAR_WISP"]) {
            if (all[name]) game.effects.particles(name, all[name]);
            else log(`${FILE}: the particles ${name} are not in the scripts of the plugin`);
        }
    }

    const center = who => ({ x: who.x, y: who.y + HEAD, z: who.z });
    function behind(who) {
        const r = who.rotation * Math.PI / 180, c = center(who);
        return { x: c.x - Math.cos(r) * BEHIND, y: c.y, z: c.z - Math.sin(r) * BEHIND };
    }

    /// the wisp is where `at` is; it is made again after another world
    function show() {
        const light = shines();
        // it hovers a little, as the animation of the original
        const y = at.y + Math.sin(clock / 400) * 8;
        if (effect !== 0 && light === lit && game.effects.move(effect, at.x, y, at.z)) return;
        hide();
        lit = light;
        effect = game.effects.add("OGNIKKING", at.x, y, at.z, light ? { light: LIGHT, color: "#ffffff" } : {});
        if (effect === 0 && !unseen) { unseen = true; log(`${FILE}: the game cannot show the particles of the wisp, it works unseen`); }
    }
    function hide() {
        if (effect !== 0) game.effects.remove(effect);
        effect = 0;
    }

    const mark = o => o.id !== undefined ? `body ${o.id}` : `${o.instanceId} ${Math.round(o.x)} ${Math.round(o.y)} ${Math.round(o.z)}`;
    const isFree = o => !failed.has(mark(o));

    function mask() {
        let m = ALWAYS;
        for (const [key, bits] of Object.entries(CATEGORIES)) if (setting(key)) m |= bits;
        return m >>> 0;
    }

    function search() {
        for (const [k, when] of failed) if (clock - when > FORGET_AFTER) failed.delete(k);
        const options = { ...at, category: mask(), visible: true, focus: true, rooms: setting("TakeRooms"), limit: 1 + failed.size };
        const item = game.items.nearby(SEE, options).find(isFree);
        const body = setting("TakeDead") ? game.items.corpses(SEE, true, at).find(isFree) : undefined;
        target = item && body ? (body.distance < item.distance ? body : item) : item || body || null;
        if (target) game.effects.add("LIGHTSTAR_WISP", target.x, target.y, target.z, { loop: false });
    }

    const bring = (name, count) => say(`${t().name}: ${name}${count > 1 ? " x" + count : ""}`);

    function take() {
        const what = target, place = { x: what.x, y: what.y, z: what.z }, fetched = { fetched: true };
        let taken = false;
        target = null;
        if (what.id !== undefined) {
            const body = game.items.corpses(REACH * 2, true, place).find(b => b.id === what.id);
            for (const i of body ? body.loot : [])
                if (fetch(() => game.items.lootCorpse(what.id, i.instanceId, fetched))) { taken = true; bring(i.name, i.count); }
        } else {
            const item = game.items.nearby(REACH, place).find(i => i.instanceId === what.instanceId && distance(i, what) < 100);
            if (!item) return;          // somebody was faster
            taken = fetch(() => game.items.pickup(item.index, fetched));
            if (taken) bring(item.name, item.count);
        }
        if (!taken) failed.set(mark(what), clock);
    }

    function fly(goal, near, dt) {
        const d = distance(at, goal);
        if (d <= near) return;
        const step = Math.min(1, SPEED * dt / d);
        for (const k of ["x", "y", "z"]) at[k] += (goal[k] - at[k]) * step;
    }

    /// a frame of the game: what is to draw on the screen
    function tick(dt) {
        sinceCall += dt;
        const hero = game.player;
        if (!called || !hero.valid) return [];
        if (game.world.isPaused()) return status();
        prepare();
        dt = Math.min(dt, 100);
        clock += dt;
        sinceSearch += dt;

        const home = center(hero);
        const gone = effect !== 0 && at !== null && !game.effects.move(effect, at.x, at.y, at.z);
        if (at === null || gone || distance(at, home) > FAR) { at = behind(hero); target = null; }

        if (hero.dead || hero.unconscious || hero.talking || hero.guild >= humans()) target = null;
        else if (target === null && sinceSearch >= SEARCH_EVERY) { sinceSearch = 0; search(); }

        if (target !== null) {
            fly(target, NEAR / 4, dt);
            if (distance(at, target) <= REACH) take();
        } else fly(home, NEAR, dt);
        show();
        return status();
    }

    /// the text of the plugin at the right side, on a phone (the buttons are there) over the bars
    function status() {
        const text = target === null ? t().searching : t().found;
        const size = game.screen.textSize(text, FONT), { gap } = game.screen.size();
        const place = gap ? { x: gap.x + (gap.width - size.width) / 2, y: gap.y - size.height * 4 } : { x: 7992 - size.width, y: 4096 - size.height / 2 };
        return [{ text, font: FONT, ...place }];
    }

    function call(on) {
        if (on === called) return;
        called = on;
        at = target = null;
        hide();
        failed.clear();
        if (game.player.valid) say(on ? t().called : t().sent);
    }

    /// Shift+F5
    function key() {
        const hero = game.player;
        if (!hero.valid || hero.dead || hero.unconscious || hero.talking || sinceCall < CALL_EVERY) return;
        sinceCall = 0;
        call(!called);
    }

    return {
        tick, key, call,
        isCalled: () => called,
        /// the rows of the page of the plugin before the ones of its own menu, see pages.js
        rows: () => [
            { id: "wisp call", type: "switch", label: t().call, hint: t().hint, value: called, items: [t().no, t().yes] },
            { id: "wisp light", type: "switch", label: t().light, value: shines(), items: [t().no, t().yes] }
        ]
    };
}

exports.FILE = FILE;
exports.SECTION = SECTION;
exports.createWisp = createWisp;
exports.readParticles = readParticles;
