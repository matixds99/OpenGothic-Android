// The times of the button COMBO (lib/hotkeys.js): a page in the settings of New Balance, for the player to find the ones that work best on his phone.
// It is there for the search only: with the times chosen they become the ones of NORMAL, and this page goes away.
"use strict";

const SECTION = "Union";
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const TIMES = [...range(0, 500, 25), ...range(550, 1000, 50), ...range(1100, 2000, 100)];       // ms
// ms from the tap: the step to the left is down from 0 to `left`, the blow from `after` to `after + blow`, the next combo waits `pause`
const NORMAL = { left: 300, after: 200, blow: 100, pause: 0 };
const PARTS = [
    { name: "left", key: "iComboLeft", values: TIMES },
    { name: "after", key: "iComboBlowAfter", values: TIMES },
    { name: "blow", key: "iComboBlow", values: TIMES.filter(v => v >= 25) },
    { name: "pause", key: "iComboPause", values: TIMES }
];
const TEXT = {
    pl: {
        title: "Przycisk COMBO", left: ["Strzałka w lewo: jak długo", "czas trzymania od kliknięcia, 0 ms: bez strzałki"], after: ["Cios: po jakim czasie", "od kliknięcia, 0 ms: razem ze strzałką"],
        blow: ["Cios: jak długo", "czas trzymania przycisku ciosu"], pause: ["Przerwa przed następnym", "gdy klikniesz COMBO w trakcie poprzedniego"],
        now: v => `${v.left > 0 ? `strzałka 0-${v.left} ms` : "bez strzałki"}, cios ${v.after}-${v.after + v.blow} ms`, nowTitle: "Teraz", reset: "Przywróć domyślne", resetHint: "strzałka 300 ms, cios po 200 ms przez 100 ms, bez przerwy"
    },
    en: {
        title: "The button COMBO", left: ["Left arrow: how long", "held from the tap on, 0 ms: no arrow"], after: ["Blow: after what time", "from the tap on, 0 ms: together with the arrow"],
        blow: ["Blow: how long", "how long the button of the blow is held"], pause: ["Pause before the next one", "when you tap COMBO while one is running"],
        now: v => `${v.left > 0 ? `arrow 0-${v.left} ms` : "no arrow"}, blow ${v.after}-${v.after + v.blow} ms`, nowTitle: "Now", reset: "Default times", resetHint: "arrow 300 ms, blow after 200 ms for 100 ms, no pause"
    }
};

/// `value(section, key)` a setting or null, `set(values)` keeps {key: value, undefined: the normal one}
function createComboSettings({ value, set }) {
    /// the value of the list that is the nearest to the one in the settings
    function now(p) {
        const v = value(SECTION, p.key), n = v === null || v === undefined || v === "" ? NaN : Number(v);
        return Number.isFinite(n) ? p.values.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a) : NORMAL[p.name];
    }
    /// {left, after, blow, pause} in ms
    const times = () => Object.fromEntries(PARTS.map(p => [p.name, now(p)]));

    return {
        times,
        title: language => (TEXT[language] || TEXT.en).title,
        view(language) {
            const t = TEXT[language] || TEXT.en;
            const rows = PARTS.map(p => ({ id: p.name, type: "choice", label: t[p.name][0], hint: t[p.name][1], value: p.values.indexOf(now(p)), items: p.values.map(v => `${v} ms`) }));
            return { title: t.title, rows: [...rows, { id: "", type: "text", label: t.nowTitle, hint: t.now(times()) }, { id: "reset", type: "button", label: t.reset, hint: t.resetHint }] };
        },
        change(id, index) {
            const p = PARTS.find(x => x.name === id);
            if (id === "reset") set(Object.fromEntries(PARTS.map(x => [x.key, undefined])));
            else if (p !== undefined && p.values[index] !== undefined) set({ [p.key]: p.values[index] });
        }
    };
}

module.exports = { createComboSettings, NORMAL };
