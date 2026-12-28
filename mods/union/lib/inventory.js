// Union_Adv_Inventory: the categories of the inventory, the favourites, the latest items, the marks of the new ones, the search, the comparison
// of the weapons and the history. The plugin draws an inventory of its own over the one of the original, so here the inventory of
// OpenGothic does it (inventory.configure) and this file has the rules. The pictures (INV_*) are taken from the volume of the plugin.
"use strict";

const { createWriter } = require("./bars.js");
const { compare, plain, drawColumns, drawTip } = require("./itemtext.js");

const FILE = "UNION_ADV_INVENTORY.DLL", SECTION = "adv_inventory";

// the settings of the plugin with what it takes without one
const NORMAL = {
    bNeedShowIconsCategories: 1, bVerticalLayoutCategories: 0, bNeedSyncPlayerAndTradeCategories: 1, bAllowCyclingCategories: 1, texturesMode: 3,
    needShowActiveItemTips: 1, bNeedShowComparePage: 1, bNeedShowNewItems: 1, bFilterSearchMode: 1,
    newCatItemsNumber: 15, numberMarkedNewItems: 10, historyInputSize: 12, historyOutputSize: 3, activeItemTipsColor: "230,138,0",
    categoriesOrder: "CAT_LAST|ALL|FAVORITE|MAGIC_RUNES|WEAPON_1H|WEAPON|BOWS|ARMOR|TROPHY|DOC|MAPS|KEYS|BOXES|POTIONS|FOOD|RUNE|MAGIC|OTHER|CUSTOM_1|CUSTOM_2",
    CustomName1: "", CustomName2: ""
};

const KAT = { NONE: 1, NF: 2, FF: 4, MUN: 8, ARMOR: 16, FOOD: 32, DOCS: 64, POTION: 128, LIGHT: 256, RUNE: 512, MAGIC: 0x80000000 };
const TWO_HANDS = 1 << 16 | 1 << 17, MISSION = 1 << 12;

// id: [the picture, Polish, English]
const CATEGORIES = {
    CAT_LAST: ["CAT_LAST", "Najnowsze przedmioty", "Latest items"], ALL: ["ALL", "Wszystkie rzeczy", "All items"], FAVORITE: ["STAR", "Ulubione", "Favorites"],
    MAGIC_RUNES: ["MAGIC_RUNE", "Runy teleportu", "Teleport runes"], WEAPON_1H: ["1H_WEAPONS", "Broń jednoręczna", "One-handed weapons"], WEAPON: ["WEAPON", "Broń dwuręczna", "Two-handed weapons"],
    BOWS: ["BOW", "Łuki i kusze", "Bows and crossbows"], ARMOR: ["ARMOR", "Zbroje", "Armor"], TROPHY: ["TROPHY", "Trofea", "Trophies"], DOC: ["DOC", "Dokumenty", "Documents"], MAPS: ["MAPS", "Mapy", "Maps"],
    KEYS: ["KEYS", "Klucze", "Keys"], BOXES: ["BOXES", "Sakiewki i pojemniki", "Purses and boxes"], POTIONS: ["POTIONS", "Eliksiry", "Potions"], FOOD: ["FOOD", "Jedzenie", "Food"], RUNE: ["RUNE", "Magia", "Magic"],
    MAGIC: ["MAGIC", "Magiczne przedmioty", "Magic items"], OTHER: ["OTHER", "Pozostałe", "Other"], QUESTS: ["QUESTS", "Przedmioty do zadań", "Quest items"],
    CUSTOM_1: ["CUSTOM_1", "Własna kategoria 1", "Custom category 1"], CUSTOM_2: ["CUSTOM_2", "Własna kategoria 2", "Custom category 2"]
};
// the first one that fits has the item, as in the plugin
const PRIORITY = ["QUESTS", "WEAPON_1H", "MAGIC_RUNES", "POTIONS", "TROPHY", "MAPS", "WEAPON", "BOWS", "ARMOR", "DOC", "FOOD", "KEYS", "RUNE", "MAGIC", "BOXES", "OTHER"];
const NOT_CHOSEN = ["CAT_LAST", "ALL", "FAVORITE"];         // an item cannot be put there with the button of the categories

const TEXT = {
    pl: {
        isNew: "Nowy", worn: "Noszona: ", search: "Wpisz nazwę", choose: n => `${n}: wybierz kategorię`, added: "Dodano", removed: "Usunięto / wydano", nothing: "Na razie nic"
    },
    en: {
        isNew: "New", worn: "Worn: ", search: "Type a name", choose: n => `${n}: choose a category`, added: "Added", removed: "Removed / spent", nothing: "Nothing yet"
    }
};

// the textures of the slots: [normal, selected, worn, worn and selected]
const SLOTS = [
    null,
    ["INV_ARCH_SLOT", "INV_ARCH_SLOT_HIGHLIGHTED", "INV_ARCH_SLOT_EQUIPPED", "INV_ARCH_SLOT_H_SELECT"],
    ["INV_NEW_SLOT", "INV_NEW_SLOT_HIGHLIGHTED", "INV_NEW_SLOT_EQUIPPED", "INV_NEW_SLOT_H_SELECT"],
    ["INV_ARCH_SLOT", "INV_NEW_SLOT_ADV_HIGHLIGHTED", "INV_ARCH_SLOT_EQUIPPED", "INV_NEW_SLOT_ADV_H_SELECT"],
    ["INV_ARCH_SLOT", "INV2_NEW_SLOT_ADV_HIGHLIGHTED", "INV_ARCH_SLOT_EQUIPPED", "INV2_NEW_SLOT_ADV_H_SELECT"]
];

// the menu of the plugin: what is shown instead of its texts. null: the row is not for a phone
const ROWS = {
    texturesMode: { label: "Wygląd kratek", items: ["zwykły", "Archolos", "New Balance", "Archolos+", "Archolos koło"] },
    bVerticalLayoutCategories: { hint: "ikony obok listy, inaczej pod nią" }, bNeedSyncPlayerAndTradeCategories: { label: "Wspólna kategoria", hint: "w handlu i skrzyni obie listy pokazują to samo" },
    bAllowCyclingCategories: { hint: "po ostatniej kategorii wraca pierwsza (gamepad)" }, needShowActiveItemTips: { hint: "przy wybranej kratce" }, bNeedShowComparePage: { hint: "różnica względem noszonej" },
    bAllowShowMouseCursor: null
};

function translate(row, language) {
    if (!(row.key in ROWS)) return row;
    if (ROWS[row.key] === null) return null;
    return language === "pl" ? { ...row, ...ROWS[row.key] } : row;
}

/// `id` of the category, `has(id)`: the player's order has it
function categoryOf(i, has) {
    const is = bits => (i.category & bits) !== 0, begins = b => i.instance.startsWith(b);
    const fits = {
        QUESTS: () => (i.flags & MISSION) !== 0, WEAPON_1H: () => is(KAT.NF) && (i.flags & TWO_HANDS) === 0,
        MAGIC_RUNES: () => is(KAT.RUNE) && i.instance.includes("TELEPORT"), POTIONS: () => is(KAT.POTION), TROPHY: () => begins("ITAT_"),
        MAPS: () => /MAP|KARTE/.test(i.instance), WEAPON: () => is(KAT.NF), BOWS: () => is(KAT.FF | KAT.MUN), ARMOR: () => is(KAT.ARMOR), DOC: () => is(KAT.DOCS),
        FOOD: () => is(KAT.FOOD) || begins("ITFO_"), KEYS: () => begins("ITKE_"), RUNE: () => is(KAT.LIGHT | KAT.RUNE), MAGIC: () => is(KAT.MAGIC), BOXES: () => begins("ITSE_"), OTHER: () => true
    };
    return PRIORITY.find(id => has(id) && fits[id]()) || "OTHER";
}

/// `game` are the objects of the game {inventory, savegame, screen}, `value(section, key)` a setting or null, `keep` {get(key, normal), set(key, value)}
/// stays between the games: the favourites and the categories that the player has chosen. `phone`: the touch interface
function createInventory({ game, gothic, value, seen, keep, language, phone = false }) {
    // on a phone the name stands over the description of the item already
    const DEFAULTS = { ...NORMAL, needShowActiveItemTips: phone ? 0 : 1 };
    for (const [k, v] of Object.entries(DEFAULTS)) seen(`${SECTION.toUpperCase()}.${k}`, v);
    const t = () => TEXT[language()] || TEXT.en;
    const setting = key => { const v = value(SECTION, key); return v === null || v === "" ? DEFAULTS[key] : typeof DEFAULTS[key] === "number" ? (Number.isNaN(Number(v)) ? DEFAULTS[key] : Number(v)) : String(v); };
    const on = key => setting(key) !== 0;

    let order = [], buttons = [], selected = "", assigning = null, showsHistory = false;
    const kept = key => keep.get(`${gothic} ${key}`, key === "chosen" ? {} : []);
    const store = (key, v) => keep.set(`${gothic} ${key}`, v);
    // what belongs to a game is in its savegame
    const saved = key => game.savegame.get(`inventory ${key}`, []);
    const save = (key, v) => game.savegame.set(`inventory ${key}`, v);

    // a program from 0.9.114 on asks for the keys, the things that are looked for and what is drawn (inventory:key, :find, :item, :paint)
    const asks = typeof game.inventory.typing === "function";
    let typing = false, wanted = "", columns = null, question = "", said = "";
    const writer = asks && game.screen ? createWriter(game.screen) : null;

    const has = id => order.includes(id);
    const color = text => { const c = String(text).split(",").map(Number); return c.length === 3 && c.every(v => v >= 0 && v <= 255) ? c[0] << 16 | c[1] << 8 | c[2] : 0xE68A00; };

    function nameOf(id) {
        const own = id === "CUSTOM_1" ? setting("CustomName1") : id === "CUSTOM_2" ? setting("CustomName2") : "";
        return own || CATEGORIES[id][language() === "pl" ? 1 : 2];
    }

    function apply() {
        order = String(setting("categoriesOrder")).split("|").map(s => s.trim().toUpperCase()).filter((id, i, all) => id in CATEGORIES && all.indexOf(id) === i);
        if (!has("ALL")) order.unshift("ALL");
        if (!has("OTHER")) order.push("OTHER");
        const picture = name => `INV_${name}.TGA`, slots = SLOTS[setting("texturesMode")] || null;
        const slot = i => slots === null ? "" : `${slots[i]}.TGA`;
        buttons = [
            { id: "favorite", image: picture("STAR_NOT_SELECT"), selected: picture("STAR_SELECT") },
            ...(on("bFilterSearchMode") ? [{ id: "search", image: "ADV_INV_SEARCH_EMPTY.TGA", selected: "ADV_INV_SEARCH_NOT_EMPTY.TGA" }] : []),
            { id: "category", image: picture("BOXES_NOT_SELECT"), selected: picture("BOXES_SELECT") },
            { id: "history", image: picture("BOOKS_NOT_SELECT"), selected: picture("BOOKS_SELECT") }
        ];
        const categories = order.map(id => ({ id, name: nameOf(id), image: picture(CATEGORIES[id][0] + "_NOT_SELECT"), selected: picture(CATEGORIES[id][0] + "_SELECT"), all: id === "ALL" }));
        game.inventory.configure({
            categories, buttons, tabs: on("bNeedShowIconsCategories"), side: on("bVerticalLayoutCategories"), sync: on("bNeedSyncPlayerAndTradeCategories"), cycle: on("bAllowCyclingCategories"),
            compare: on("bNeedShowComparePage"), tips: on("needShowActiveItemTips"), tipsColor: color(setting("activeItemTipsColor")),
            slot: slot(0), slotSelected: slot(1), slotEquipped: slot(2), slotEquippedSelected: slot(3),
            newText: on("bNeedShowNewItems") ? t().isNew : "",
            // a program before 0.9.114 compares and searches itself, see `asks`
            compareText: t().worn, searchText: t().search
        });
        said = "";                                          // the game has forgotten the message
        title();
        lists();
        if (game.screen && game.screen.preload) game.screen.preload([...categories, ...buttons].flatMap(c => [c.image, c.selected]).concat(slots === null ? [] : slots.map(s => `${s}.TGA`)));
    }

    function lists() {
        game.inventory.list("FAVORITE", kept("favorites"));
        game.inventory.list("CAT_LAST", saved("latest").slice(0, setting("newCatItemsNumber")));
        for (const id of ["CUSTOM_1", "CUSTOM_2"]) game.inventory.list(id, Object.keys(kept("chosen")).filter(i => kept("chosen")[i] === id));
        game.inventory.marks(on("bNeedShowNewItems") ? saved("new") : []);
    }

    function category(e) {
        const chosen = kept("chosen")[e.instance];
        e.id = chosen !== undefined && has(chosen) ? chosen : categoryOf(e, has);
    }

    function select(e) {
        selected = e.instance;
        game.inventory.button("favorite", kept("favorites").includes(selected));
        // the mark of a new item is there until the player looks at it
        const marks = saved("new");
        if (selected !== "" && marks.includes(selected)) {
            save("new", marks.filter(i => i !== selected));
            lists();
        }
        if (assigning !== null && assigning !== selected) assign(null);
        if (selected === "" && showsHistory) history(false);
    }

    function assign(instance, name) {
        assigning = instance;
        game.inventory.button("category", instance !== null);
        question = instance === null ? "" : t().choose(name);
        title();
    }

    // --- the search
    /// what stands in place of the name of the category: the letters of the player, or for which thing he chooses one
    function title() {
        const now = typing || wanted !== "" ? (wanted === "" ? t().search : wanted + (typing ? "_" : "")) : question;
        if (now !== said) { said = now; game.inventory.message(now); }
    }

    function search(text, types) {
        const other = text !== wanted, was = typing;
        if (!other && types === was) return;
        wanted = text;
        typing = types;
        if (types !== was) game.inventory.typing(types);
        if (other) game.inventory.find(wanted !== "");
        game.inventory.button("search", typing || wanted !== "");
        title();
    }

    /// a key while the player types: Escape is the end of it, after Return the things that were found stay
    function key(e) {
        if (!typing) return;
        if (e.key === "Escape") search("", false);
        else if (e.key === "Return") search(wanted, false);
        else if (e.key === "Back") search([...wanted].slice(0, -1).join(""), true);
        else if (e.text && [...wanted].length < 32) search(wanted + e.text, true);
    }

    function find(e) { if (wanted !== "") e.found = plain(e.name).includes(plain(wanted)); }

    // --- what is drawn
    function item(e) {
        if (!on("bNeedShowComparePage")) return;
        const worn = compare(e);
        if (worn !== null) e.note = t().worn + worn.name;
    }

    function paint(e) {
        if (writer === null) return;
        if (!e.front && columns !== null && e.info !== null) { drawColumns(writer, e, columns); e.instead = true; }
        if (e.front && on("needShowActiveItemTips") && e.slot !== null && e.name !== "") drawTip(writer, e, color(setting("activeItemTipsColor")));
    }

    const panel = c => { columns = c; if (!asks) game.inventory.panel(c); };

    function history(show) {
        showsHistory = show;
        game.inventory.button("history", show);
        if (!show) { panel(null); return; }
        const line = l => ({ text: l.count > 1 ? `${l.name} x${l.count}` : l.name, color: 0xDCD6C8 });
        const column = (title, key, c) => [{ text: title, color: c }, ...(saved(key).length > 0 ? saved(key).map(line) : [{ text: t().nothing, color: 0x949088 }])];
        panel([column(t().added, "in", 0x7CD67C), column(t().removed, "out", 0xE8945A)]);
    }

    function button(e) {
        if (e.button === "search") { if (assigning !== null) assign(null); if (!asks) game.inventory.search(); else search("", !typing && wanted === ""); }
        else if (e.button === "history") history(!showsHistory);
        else if (e.instance === "") return;
        else if (e.button === "category") assign(assigning === null ? e.instance : null, e.name);
        else if (e.button === "favorite") {
            const now = kept("favorites"), was = now.includes(e.instance);
            store("favorites", was ? now.filter(i => i !== e.instance) : [...now, e.instance]);
            game.inventory.button("favorite", !was);
            lists();
        }
    }

    /// a tap on a tab, while the player chooses a category for an item: it goes there. ALL puts it back where it was
    function tab(e) {
        if (assigning === null) { if (asks) search("", false); return; }        // another category is the end of the search
        const instance = assigning, chosen = { ...kept("chosen") };
        e.allowed = false;
        assign(null);
        if (e.category === "FAVORITE") { if (!kept("favorites").includes(instance)) button({ button: "favorite", instance }); return; }
        if (e.category === "ALL") delete chosen[instance];
        else if (!NOT_CHOSEN.includes(e.category)) chosen[instance] = e.category;
        else return;
        store("chosen", chosen);
        lists();
        game.inventory.refresh();
    }

    /// the player has got something, or something is gone
    function changed(e) {
        const add = (key, items, limit) => save(key, [...items, ...saved(key)].slice(0, limit));
        const came = e.items.filter(i => i.count > 0), went = e.items.filter(i => i.count < 0);
        if (came.length > 0) {
            const fresh = came.filter(i => !i.gold).map(i => i.instance), rest = key => saved(key).filter(i => !fresh.includes(i));
            save("latest", [...fresh, ...rest("latest")].slice(0, setting("newCatItemsNumber")));
            save("new", [...fresh, ...rest("new")].slice(0, setting("numberMarkedNewItems")));
            add("in", came.map(i => ({ name: i.name, count: i.count })), setting("historyInputSize"));
        }
        if (went.length > 0) add("out", went.map(i => ({ name: i.name, count: -i.count })), Math.max(setting("historyOutputSize"), setting("historyInputSize")));
        lists();
        if (showsHistory) history(true);
    }

    apply();
    return {
        apply, category, select, button, tab, changed, key, find, item, paint,
        closed: () => { if (asks) search("", false); },
        newGame: () => { selected = ""; if (asks) search("", false); assign(null); history(false); apply(); },
        /// the settings that the menu of the plugin does not have, for the tab Union
        options: () => ["categoriesOrder", "CustomName1", "CustomName2", "newCatItemsNumber", "numberMarkedNewItems", "historyInputSize"].map(key => (
            { id: `${SECTION.toUpperCase()}.${key}`, section: SECTION, key, kind: typeof DEFAULTS[key] === "number" ? "int" : "text", normal: DEFAULTS[key], value: setting(key) }))
    };
}

exports.FILE = FILE;
exports.SECTION = SECTION;
exports.createInventory = createInventory;
exports.categoryOf = categoryOf;
exports.translate = translate;
