// The size of the windows of the inventory on a touch screen: a page in the options of the game. inventory.layout of the game puts the
// slots, the description, the tabs and the buttons in their places and keeps all of them on the screen.
"use strict";

const SECTION = "Union";
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
// what inventory.layout calls it, the key of the setting, its values, the one of the game. `percent`: the game gets a hundredth of it
const PARTS = [
    { name: "columns", key: "iInventoryColumns", values: range(3, 6, 1), normal: 3 },
    { name: "rows", key: "iInventoryRows", values: range(3, 8, 1), normal: 6 },
    { name: "slot", key: "iInventorySlot", values: range(60, 180, 10), normal: 100, percent: true },
    { name: "info", key: "iInventoryInfoWidth", values: range(40, 100, 10), normal: 100, percent: true },
    { name: "infoHeight", key: "iInventoryInfoHeight", values: range(60, 130, 10), normal: 100, percent: true },
    { name: "text", key: "iInventoryText", values: range(70, 140, 10), normal: 100, percent: true }
];
const TEXT = {
    pl: {
        title: "Rozmiar ekwipunku", reset: "Przywróć domyślne", resetHint: "rozmiar taki jak w grze", columns: ["Kolumny", "ile kratek obok siebie"], rows: ["Wiersze", "ile kratek jedna pod drugą"],
        slot: ["Wielkość kratek", "większe wymagają mniej wierszy, wszystko mieści się na ekranie"], info: ["Szerokość opisu", "okno po lewej stronie listy"],
        infoHeight: ["Wysokość opisu", ""], text: ["Wielkość napisów", "opis przedmiotu, liczby w kratkach"]
    },
    en: {
        title: "Size of the inventory", reset: "Default size", resetHint: "as the game has it", columns: ["Columns", "slots side by side"], rows: ["Rows", "slots one under another"],
        slot: ["Size of the slots", "larger ones need fewer rows, everything stays on the screen"], info: ["Width of the description", "the window at the left of the list"],
        infoHeight: ["Height of the description", ""], text: ["Size of the texts", "the description, the numbers in the slots"]
    }
};

/// `layout(size)` is inventory.layout of the game, `value(section, key)` a setting or null, `set(values)` keeps {key: value, undefined: the normal one}
function createInventorySize({ layout, value, set }) {
    /// the value of the list that is the nearest to the one in the settings
    function now(p) {
        const v = value(SECTION, p.key), n = v === null || v === "" ? NaN : Number(v);
        return Number.isFinite(n) ? p.values.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a) : p.normal;
    }
    /// false: this program cannot do it
    const apply = () => layout(Object.fromEntries(PARTS.map(p => [p.name, p.percent ? now(p) / 100 : now(p)]))) !== false;

    return {
        apply,
        title: language => (TEXT[language] || TEXT.en).title,
        view(language) {
            const t = TEXT[language] || TEXT.en;
            const rows = PARTS.map(p => ({ id: p.name, type: "choice", label: t[p.name][0], hint: t[p.name][1], value: p.values.indexOf(now(p)), items: p.values.map(v => p.percent ? `${v}%` : String(v)) }));
            return { title: t.title, rows: [...rows, { id: "reset", type: "button", label: t.reset, hint: t.resetHint }] };
        },
        change(id, index) {
            const p = PARTS.find(x => x.name === id);
            if (id === "reset") set(Object.fromEntries(PARTS.map(x => [x.key, undefined])));
            else if (p !== undefined && p.values[index] !== undefined) set({ [p.key]: p.values[index] });
            else return;
            apply();
        }
    };
}

module.exports = { createInventorySize };
