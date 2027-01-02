// What the wisp of New Balance knows about the whole location: how many plants, rare plants and tablets are left, 30 plants for a lump of ore, and
// the view of a rare plant or a tablet somewhere in the world. Its dialog asks the plugin for all that, and the plugin looks for the things in the
// world of the old engine, where only a few lie here. So the functions of the plugin are answered here (lib/externals.js, `instead`), with the
// rules of its code (UNION_ABI.DLL): what counts as a plant, which ones are rare, what the wisp says, how long it shows a thing.
//
// The game tells a mod only what lies within 60 m of a place. The world is looked through place by place, a little in every frame and only
// while the hero talks to the wisp or looks at its page in the window NB: nothing is asked during the rest of the game.
"use strict";

const { OP } = require("./compiler.js");

const FOOD = 0x20, KINDS = FOOD | 0x80 | 0x01;           // ITEM_KAT_*: the plants; with the tablets, the common one is "nothing"
const REACH = 6000, CELL = 6900;                         // cm: the farthest that the game tells, the edge of a cube that is inside of it
const PAD = 8000, PAD_HIGH = 4000, EDGE = 250000;        // cm around the characters of the world; farther than EDGE nothing is a place of it
const CELLS = 6000, BUDGET = 4, FRESH = 1000, AGAIN = 5000; // places at most; ms of a frame; how often it is asked whether something has changed, when it may be looked through again
const HIDDEN = 250;                                      // cm from the middle of the world: what the scripts have put away there
const MOST = 30;                                         // plants for one payment
const WHITE = 0xFFFFFFFF, GOLD = 0xFFFFE0A0, GREY = 0xFFC0C0C0;
const SECONDS = 20, CALM = 500, TAP = 150;               // of the view; ms until a finger ends it; how far a finger moves that only taps
const RANGE = 260, CLOSE = 25, HIGH = 30;                // cm: of the camera from the thing, from a wall, over the ground
const SIDES = [0, 45, -45, 90, -90, 135, -135, 180];
const LIGHT = "SPELLFX_CHARM", FONT = "FONT_OLD_20_WHITE.TGA";

/// in the order of the types of RX_ShowWispRare, and the text of the scripts when there is none
const SHOWN = ["ITPL_STRENGTH_HERB_01", "ITPL_DEX_HERB_01", "ITPL_PERM_HERB", "ITPL_SUPER_HERB", "ITPL_XAGITTA_HERB_MIS"];
const RARE = new Set([...SHOWN, "ITPL_CACTUSFLOWER"]);
const NONE = "RX_SEARCHWISPRARE", TABLET = 6;
const PLATE = /STONEPLATE|DRUIDPLATE|DEMONPLATE/;
/// these are counted, but the wisp does not show them
const SECRET = /DRUIDPLATE|CRONOSGUARDIAN|FAKEUSE/;
const TAKE = "UNION_WISP_TAKE", LEARNED = "RX_WISPSHOWPERMPLANTS";

const TEXT = {
    pl: { left: "Pozostało czasu: ", over: "Magia Ognika osłabła!", none: "W tej lokacji tego nie ma!", found: "Znaleziono w lokacji: ", hint: "Przesuń palcem, aby się rozejrzeć. Dotknij, aby wrócić." },
    en: { left: "Time left: ", over: "The magic of the wisp has weakened!", none: "There is none in this location!", found: "Found in the location: ", hint: "Move a finger to look around. Touch to go back." }
};
const rad = d => d * Math.PI / 180;
const nameOf = i => String(i.instance).toUpperCase();
const isPlant = i => nameOf(i).includes("ITPL_") && ((i.category >>> 0) & 0xFFFF) === FOOD;
const isPlate = i => nameOf(i).includes("ITWR_") && PLATE.test(nameOf(i));
const sum = list => list.reduce((n, i) => n + Math.max(1, i.count | 0), 0);

/// Where the names of the things that it shows are: the scripts begin an item with its name, `name = "..."`. Each translation of the mod has its own
/// words, and a thing that is nowhere in the location has no other place to ask. `sc`: the Script of compiler.js → the indices of the texts, -1: not known
function shownNames(sc) {
    const member = sc.find(LEARNED) === null ? null : sc.find("C_ITEM.NAME");        // the code of another game is not needed
    return SHOWN.map(n => {
        const s = sc.find(n), at = s === null ? -1 : s.address, code = member === null || !(at >= 0) ? null : sc.code;
        if (code === null || at + 11 > code.length) return -1;
        const u32 = k => (code[k] | code[k + 1] << 8 | code[k + 2] << 16 | code[k + 3] << 24) >>> 0;
        return code[at] === OP.PUSHV && code[at + 5] === OP.PUSHV && u32(at + 6) === member.index && code[at + 10] === OP.MOVS ? u32(at + 1) : -1;
    });
}

/// `items`, `npcs`, `camera`, `effects`, `screen` of the game; `place()`: the name of the world; `text(name)`: a text of the scripts or null; `say(text)`: a message;
/// `wisp()`: the character or null; `call(name, ...)`: lib/scriptcalls.js. null in a program that has not all of it
function createWispSight({ items, npcs, camera, effects = null, screen, hero, place, text, say, wisp, call, language, now = () => Date.now(), random = Math.random, log = () => { } }) {
    const t = key => (TEXT[language()] || TEXT.en)[key];
    const words = (name, normal) => { const s = text(name); return s === null || s === undefined || s === "" ? normal : s; };

    // --- what lies in the world
    let cells = null, next = 0, found = [], list = null, where = "", total = -1, asked = Infinity, done = Infinity, took = 0;
    const isHere = () => list !== null && where === place();

    /// the cubes around everything where somebody is: the characters are everywhere in the world
    function begin() {
        const h = hero(), all = [...npcs.nearby(1e15), ...(h === null ? [] : [h])].filter(c => [c.x, c.y, c.z].every(v => Number.isFinite(v) && Math.abs(v) < EDGE));
        cells = []; next = 0; found = []; where = place(); took = 0;
        if (all.length === 0) return;
        const pads = { x: PAD, y: PAD_HIGH, z: PAD }, low = {}, many = {};
        for (const k of ["x", "y", "z"]) {
            let a = Infinity, b = -Infinity;
            for (const c of all) { if (c[k] < a) a = c[k]; if (c[k] > b) b = c[k]; }
            low[k] = a - pads[k]; many[k] = Math.ceil((b - a + 2 * pads[k]) / CELL);
        }
        if (many.x * many.y * many.z > CELLS) { log(`[wisp] the world is too big to be looked through: ${many.x} x ${many.y} x ${many.z}`); return; }
        for (let y = 0; y < many.y; ++y) for (let x = 0; x < many.x; ++x) for (let z = 0; z < many.z; ++z) cells.push([low.x + x * CELL, low.y + y * CELL, low.z + z * CELL]);
    }
    /// looks through some of the places; true: that was the last one
    function step(ms) {
        const start = now();
        while (next < cells.length && now() - start < ms) {
            const [x, y, z] = cells[next++], half = CELL / 2;
            // a thing belongs to one cube, the balls around them lie on each other
            for (const i of items.nearby(REACH, { x: x + half, y: y + half, z: z + half, category: KINDS }))
                if (i.x >= x && i.x < x + CELL && i.y >= y && i.y < y + CELL && i.z >= z && i.z < z + CELL && Math.hypot(i.x, i.y, i.z) > HIDDEN && (isPlant(i) || isPlate(i)))
                    found.push({ instance: nameOf(i), instanceId: i.instanceId, name: i.name, count: Math.max(1, i.count | 0), plant: isPlant(i), x: i.x, y: i.y, z: i.z, index: i.index });
        }
        took += now() - start;
        if (next < cells.length) return false;
        list = found.sort((a, b) => a.index - b.index); total = items.count(); done = 0;
        log(`[wisp] ${where}: ${sum(plants())} plants (${sum(plants().filter(isRare))} rare), ${sum(plates())} tablets, ${cells.length} places in ${took} ms`);
        cells = null; found = [];
        return true;
    }
    const isRare = i => RARE.has(i.instance);
    const plants = () => list.filter(i => i.plant);
    const plates = () => list.filter(i => !i.plant);
    /// the whole list now, for a question of the dialog: what is left of the work is done at once
    function know() {
        if (cells !== null && where !== place()) cells = null;
        if (cells === null && isHere() && items.count() === total) return;
        if (cells === null) begin();
        step(Infinity);
    }

    // --- the answers of the plugin
    const kinds = all => { const by = new Map(); for (const i of all) by.set(i.instance, { name: i.name, count: (by.get(i.instance) || { count: 0 }).count + i.count }); return [...by.values()]; };
    function rareOnes() {
        know();
        const all = plants().filter(isRare);
        for (const k of kinds(all)) say(`${k.name}: ${k.count}`);
        return sum(all);
    }
    /// the usual plants of the location into the bag of the hero, the rare ones stay where they are
    function collect() {
        const w = wisp(), h = hero();
        if (w === null || h === null) return 0;
        know();
        const home = { x: w.x, y: w.y, z: w.z }, got = [];
        // the scripts find a thing only near a character: the wisp is at each of them for a moment, nobody sees it
        for (const i of plants().filter(p => !isRare(p))) {
            if (got.length >= MOST) break;
            w.setPosition(i.x, i.y, i.z);
            const r = call(TAKE, w, h, i.instanceId, i.count);
            if (r === undefined) break;                 // the scripts were loaded without this function
            if (r === 1) got.push(i);
            else if (r === 0) i.gone = true;
        }
        w.setPosition(home.x, home.y, home.z);
        list = list.filter(i => !i.gone && !got.includes(i));
        total = items.count();
        if (got.length > 0) {
            say(words("RX_WISPFOUNDINLOCATION", t("found")));
            const each = kinds(got).map(k => `${k.name}: ${k.count}`);
            for (let i = 0; i < each.length; i += 3) say(each.slice(i, i + 3).join(", "));
        }
        log(`[wisp] ${got.length} plants are brought`);
        return sum(got);
    }

    // --- the view
    let view = null;
    /// whether it is still there: somebody may have taken it since
    const lies = i => items.nearby(200, { x: i.x, y: i.y, z: i.z, category: KINDS }).some(k => nameOf(k) === i.instance && Math.hypot(k.x - i.x, k.y - i.y, k.z - i.z) < 100);
    /// 1: the wisp shows one as soon as the talk is over, 0: there is none
    function show(type) {
        know();
        const all = type === TABLET ? plates().filter(i => !SECRET.test(i.instance)) : plants().filter(i => i.instance === SHOWN[type - 1]);
        while (all.length > 0) {
            const [i] = all.splice(Math.min(all.length - 1, Math.floor(random() * all.length)), 1);
            if (!lies(i)) continue;
            view = { item: i, left: SECONDS * 1000, yaw: 0, pitch: 35, far: 0, begun: false, age: 0, light: 0, finger: null, health: 0 };
            return 1;
        }
        say(words(`${NONE}${type + 1}`, t("none")));
        return 0;
    }
    const back = (yaw, pitch) => ({ x: Math.cos(rad(yaw)) * Math.cos(rad(pitch)), y: Math.sin(rad(pitch)), z: Math.sin(rad(yaw)) * Math.cos(rad(pitch)) });
    const middle = v => ({ x: v.item.x, y: v.item.y + HIGH, z: v.item.z });
    /// how far the camera may be on this side, a wall is nearer
    function room(v, yaw, pitch) {
        const m = middle(v), d = back(yaw, pitch), far = RANGE + CLOSE;
        return Math.max(40, (typeof camera.space === "function" ? camera.space(m.x, m.y, m.z, m.x + d.x * far, m.y + d.y * far, m.z + d.z * far) : 1) * far - CLOSE);
    }
    function start(v, h) {
        v.begun = true;
        v.health = h.health;
        for (const side of SIDES) {
            const far = room(v, side, v.pitch);
            if (far > v.far + 1) { v.far = far; v.yaw = side; }
            if (far >= RANGE * 0.9) break;
        }
        if (effects !== null) {
            const about = typeof effects.info === "function" ? effects.info(LIGHT) : null;
            const particles = about !== null && about !== undefined ? about.particles : "";
            if (particles) v.light = effects.add(particles, v.item.x, v.item.y + HIGH, v.item.z, { loop: true, light: 400, color: "#ffe0a0" }) || 0;
            if (v.light === 0 && typeof effects.visual === "function") effects.visual(LIGHT, v.item.x, v.item.y + HIGH, v.item.z);
        }
        log(`[wisp] it shows ${v.item.instance} at ${Math.round(v.item.x)} ${Math.round(v.item.y)} ${Math.round(v.item.z)}, the camera is ${Math.round(v.far)} cm away`);
    }
    function close(tell = true) {
        const v = view;
        if (v === null) return false;
        view = null;
        if (!v.begun) return true;
        camera.look(null);
        if (v.light !== 0) effects.remove(v.light);
        if (tell) say(words(`${NONE}0`, t("over")));
        return true;
    }
    function turn(yaw, pitch) { view.yaw = (view.yaw + yaw) % 360; view.pitch = Math.max(5, Math.min(80, view.pitch + pitch)); view.far = room(view, view.yaw, view.pitch); }
    function line(out, words, y, high, color) {
        const s = screen.textSize(words, FONT), scale = Math.min(high / Math.max(1, s.height), 7800 / Math.max(1, s.width));
        out.push({ text: words, font: FONT, x: 4096 - s.width * scale / 2, y, scale, color });
    }
    function frame(dt) {
        const v = view, h = hero(), out = [];
        if (h === null || h.dead || h.unconscious) { close(false); return out; }
        if (!v.begun) {
            // the scripts ask in the last moment of the talk
            if (h.talking) return out;
            start(v, h);
        }
        v.age += dt; v.left -= dt;
        // somebody hits him while he looks away
        if (v.left <= 0 || h.health < v.health) { close(); return out; }
        v.health = h.health;
        const m = middle(v), d = back(v.yaw, v.pitch);
        camera.look(m.x + d.x * v.far, m.y + d.y * v.far, m.z + d.z * v.far, m.x, m.y, m.z);
        line(out, v.item.name, 700, 420, GOLD);
        line(out, `${words(`${NONE}1`, t("left"))}${Math.ceil(v.left / 1000)}`, 6900, 380, WHITE);
        line(out, t("hint"), 7400, 260, GREY);
        return out;
    }

    return {
        /// for lib/externals.js
        externals: {
            PLANTSINLOC: () => { know(); return sum(plants()); },
            PLANTSRAREINLOC: rareOnes,
            FINDPLATES: () => { know(); return sum(plates()); },
            FINDPLANTS: collect,
            RX_SHOWWISPRARE: type => type >= 1 && type <= SHOWN.length ? show(type) : 0,
            RX_SHOWWISPSTONE: () => show(TABLET)
        },
        /// `wanted`: somebody will soon ask, the world is looked through a little in every frame. What is drawn
        tick(dt, wanted) {
            asked += dt; done += dt;
            if (cells !== null && (where !== place() || !wanted)) cells = null;
            if (wanted && cells === null && (!isHere() || done >= AGAIN && asked >= FRESH)) {
                asked = 0;
                if (!isHere() || items.count() !== total) begin();
            }
            if (cells !== null) step(BUDGET);
            return view === null ? [] : frame(dt);
        },
        /// what is known by now, null while the world is not looked through: {plants, rare, plates, kinds: [how many of each that it shows]}
        counts() {
            if (!isHere()) return null;
            const all = plants();
            return { plants: sum(all), rare: sum(all.filter(isRare)), plates: sum(plates()), kinds: [...SHOWN.map(n => sum(all.filter(i => i.instance === n))), sum(plates().filter(i => !SECRET.test(i.instance)))] };
        },
        show,
        isOpen: () => view !== null && view.begun,
        /// x and y: 0..8192
        touch({ x, y, phase }) {
            if (view === null) return;
            const f = view.finger;
            if (phase === "down") view.finger = { x, y, way: 0 };
            else if (f !== null) {
                f.way += Math.hypot(x - f.x, y - f.y);
                if (f.way > TAP) turn((x - f.x) * 0.03, (y - f.y) * 0.02);
                f.x = x; f.y = y;
                if (phase === "up") { view.finger = null; if (f.way <= TAP && view.age >= CALM) close(); }
            }
        },
        /// the arrows turn the camera, every other key ends the view. true: the key is used
        key(key) {
            if (view === null || !view.begun) return false;
            const by = { Left: [-15, 0], Right: [15, 0], Up: [0, 10], Down: [0, -10] }[key];
            if (by !== undefined) turn(...by); else if (view.age >= CALM || key === "Escape") close();
            return true;
        },
        close,
        /// another world or another game
        enter() { close(false); cells = null; list = null; found = []; asked = done = Infinity; }
    };
}

module.exports = { createWispSight, shownNames, SHOWN, TABLET };
