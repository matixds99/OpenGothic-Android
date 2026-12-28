// The size of the window of the statistics of a plugin (New Balance) on a phone: a page in the options of the game. The plugin makes the window at
// most 1024 pixels high and writes with the smallest letters of the game. lib/views.js draws it larger, the plugin does not know of it.
"use strict";

const SECTION = "Union", FILL = "bStatsFullHeight", LETTERS = "iStatsLetters";
const SIZES = [100, 110, 120, 130], NORMAL = 120;        // percent; with more of them the lines of the plugin would lie on each other
const TEXT = {
    pl: { title: "Okno statystyk", fill: ["Na całą wysokość ekranu", "wyłączone: rozmiar taki jak daje wtyczka"], letters: ["Wielkość liter", "przy 130% wiersze prawie się stykają"], no: "nie", yes: "tak", reset: "Przywróć domyślne" },
    en: { title: "Statistics window", fill: ["As high as the screen", "off: the size that the plugin gives it"], letters: ["Size of the letters", "with 130% the lines almost touch"], no: "no", yes: "yes", reset: "Default size" }
};

/// `value(section, key)` a setting or null, `set(values)` keeps {key: value, undefined: the normal one}
function createStatWindow({ value, set }) {
    let now = null;                                       // the settings are looked for once: the views ask in every frame
    function read() {
        const fill = value(SECTION, FILL), v = value(SECTION, LETTERS), n = v === null || v === undefined || v === "" ? NaN : Number(v);
        const percent = Number.isFinite(n) ? SIZES.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a) : NORMAL;
        return { fill: fill === null || fill === undefined || Number(fill) !== 0, letters: percent / 100, percent };
    }
    const sizes = () => now || (now = read());

    return {
        sizes,
        title: language => (TEXT[language] || TEXT.en).title,
        view(language) {
            const t = TEXT[language] || TEXT.en, s = sizes();
            return { title: t.title, rows: [
                { id: "fill", type: "switch", label: t.fill[0], hint: t.fill[1], value: s.fill, items: [t.no, t.yes] },
                { id: "letters", type: "choice", label: t.letters[0], hint: t.letters[1], value: SIZES.indexOf(s.percent), items: SIZES.map(v => `${v}%`) },
                { id: "reset", type: "button", label: t.reset }
            ] };
        },
        change(id, v) {
            if (id === "fill") set({ [FILL]: v ? 1 : 0 });
            else if (id === "letters" && SIZES[v] !== undefined) set({ [LETTERS]: SIZES[v] });
            else if (id === "reset") set({ [FILL]: undefined, [LETTERS]: undefined });
            now = null;
        }
    };
}

module.exports = { createStatWindow };
