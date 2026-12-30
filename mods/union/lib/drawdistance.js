// How far the world and the characters are drawn (world.setDrawDistance of the game): two sliders for a phone that is too slow or too hot. What is
// far away is still there and goes on, only the picture leaves it out. Without a choice of the player everything is as in the game.
"use strict";

const SECTION = "Union", WORLD = "iWorldDistance", NPCS = "iNpcDistance";
const PART = { least: 20, most: 100, step: 5 };         // % of the distance in the settings of the game
const METRES = { least: 10, most: 100, step: 5 };       // the last one: as far as the world
const TEXT = {
    pl: { title: "Zasięg rysowania", world: "Świat", npcs: "Postacie i potwory", all: "jak w ustawieniach gry", part: n => `${n}% zasięgu z ustawień gry`, far: "tak daleko jak świat", metres: n => `do ${n} m od kamery, walka zawsze widoczna`,
        reset: "Przywróć", resetHint: "oba suwaki na pełny zasięg", about: "Mniejszy zasięg", aboutHint: "gra jest płynniejsza, a telefon chłodniejszy" },
    en: { title: "Drawing distance", world: "World", npcs: "Characters and monsters", all: "as in the settings of the game", part: n => `${n}% of the distance in the settings of the game`, far: "as far as the world", metres: n => `up to ${n} m from the camera, a fight always`,
        reset: "Reset", resetHint: "both sliders to the full distance", about: "A shorter distance", aboutHint: "the game is smoother and the phone cooler" }
};

/// `world` of the game or null, `value(section, key)` a setting or null, `set(id, value)` keeps one
function createDrawDistance({ world, value, set, log = () => { } }) {
    const able = world !== null && typeof world.setDrawDistance === "function";
    const read = (key, range) => { const v = value(SECTION, key), n = v === null || v === undefined || v === "" ? NaN : Number(v); return Number.isFinite(n) ? Math.max(range.least, Math.min(range.most, n)) : range.most; };
    const at = (n, range) => (n - range.least) / (range.most - range.least);
    const from = (x, range) => Math.round((range.least + Math.max(0, Math.min(1, Number(x) || 0)) * (range.most - range.least)) / range.step) * range.step;
    let given = "100 0";                // what the game has without this mod

    function apply() {
        if (!able) return;
        const part = read(WORLD, PART), metres = read(NPCS, METRES), cm = metres >= METRES.most ? 0 : metres * 100;
        if (`${part} ${cm}` === given) return;
        given = `${part} ${cm}`;
        world.setDrawDistance(part / 100, cm);
        log(`the world is drawn to ${part}% of the distance of the settings, the characters ${cm === 0 ? "as far" : `to ${metres} m`}`);
    }
    const keep = (key, n) => set(`${SECTION.toUpperCase()}.${key}`, n);
    return {
        able, apply,
        title: language => (TEXT[language] || TEXT.en).title,
        view(language) {
            const t = TEXT[language] || TEXT.en, part = read(WORLD, PART), metres = read(NPCS, METRES);
            return { title: t.title, rows: [{ id: "", type: "text", label: t.about, hint: t.aboutHint },
                { id: "world", type: "slider", label: t.world, hint: part >= PART.most ? t.all : t.part(part), value: at(part, PART) },
                { id: "npcs", type: "slider", label: t.npcs, hint: metres >= METRES.most ? t.far : t.metres(metres), value: at(metres, METRES) },
                { id: "reset", type: "button", label: t.reset, hint: t.resetHint }] };
        },
        change(id, now) {
            if (id === "world") keep(WORLD, from(now, PART));
            else if (id === "npcs") keep(NPCS, from(now, METRES));
            else if (id === "reset") { keep(WORLD, PART.most); keep(NPCS, METRES.most); }
            else return;
            apply();
        }
    };
}

module.exports = { createDrawDistance };
