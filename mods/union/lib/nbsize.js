// The size of the window "NB" (lib/nbwindow.js): a page in the options of the game. The size of the button itself is in the editor of the buttons of the
// touch interface, as for every button.
"use strict";

const SECTION = "Union", KEY = "iNbWindowSize";
const SIZES = [60, 70, 80, 90, 100, 110, 120, 130, 140], NORMAL = 100;     // percent; what does not fit on the screen any more makes the window fill it
const TEXT = {
    pl: { title: "Okno NB", size: ["Rozmiar okna", "większe ma większe napisy i kafelki, zawsze mieści się na ekranie"], reset: "Przywróć domyślne", button: ["Rozmiar przycisku NB", "w ustawieniach dotyku: Układ przycisków, dotknij przycisku NB"] },
    en: { title: "The window NB", size: ["Size of the window", "a larger one has larger texts and tiles, it always fits on the screen"], reset: "Default size", button: ["Size of the button NB", "in the settings of the touch interface: Edit HUD layout, tap the button NB"] }
};

/// `value(section, key)` a setting or null, `set(values)` keeps {key: value, undefined: the normal one}
function createNbSize({ value, set }) {
    let now = null;                                       // the settings are looked for once: the window asks when it draws
    function percent() {
        if (now === null) {
            const v = value(SECTION, KEY), n = v === null || v === undefined || v === "" ? NaN : Number(v);
            now = Number.isFinite(n) ? SIZES.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a) : NORMAL;
        }
        return now;
    }
    return {
        factor: () => percent() / 100,
        title: language => (TEXT[language] || TEXT.en).title,
        view(language) {
            const t = TEXT[language] || TEXT.en;
            return { title: t.title, rows: [
                { id: "size", type: "choice", label: t.size[0], hint: t.size[1], value: SIZES.indexOf(percent()), items: SIZES.map(v => `${v}%`) },
                { id: "", type: "text", label: t.button[0], hint: t.button[1] },
                { id: "reset", type: "button", label: t.reset }
            ] };
        },
        change(id, v) {
            if (id === "size" && SIZES[v] !== undefined) set({ [KEY]: SIZES[v] });
            else if (id === "reset") set({ [KEY]: undefined });
            now = null;
        }
    };
}

module.exports = { createNbSize };
