// zMarkItems: pictures on the things in the bags: a document that the player has not read, a new thing, a thing that he has more of than when he
// last looked. The engine draws them (inventory.icons).
"use strict";

const { createReadTexts } = require("./common.js");

const SECTION = "zMarkItems", DOCS = 64;
const MARKS = ["UnreadDoc", "AddItem", "NewItem"];
const flag = (key, pl, en) => ({ section: SECTION, key, pl, en });

module.exports = [{
    file: "ZMARKITEMS.DLL", needs: "focus",
    defaults: { [SECTION]: {
        TrackReadDocs: 1, TrackNewItems: 1,
        UnreadDocPrio: 1, UnreadDocTexName: "GreenBook.tga", UnreadDocTexPos: "1000|4500|4000|7500", UnreadDocOpacity: 96,
        NewItemPrio: 3, NewItemTexName: "GreenPlus.tga", NewItemTexPos: "3900|900|7100|4100", NewItemOpacity: 200,
        AddItemPrio: 2, AddItemTexName: "ArrowUp.tga", AddItemTexPos: "4200|1200|6800|3800", AddItemOpacity: 128
    } },
    table: [
        flag("TrackReadDocs", ["Nieprzeczytane dokumenty", "zielona książka na listach i księgach"], ["Unread documents", "a green book on letters and books"]),
        flag("TrackNewItems", ["Nowe przedmioty", "plus: nowy, strzałka: masz ich więcej"], ["New items", "a plus: new, an arrow: there are more of them"])
    ],
    create({ game, settings, screen = game.screen }) {
        const get = key => settings.get(SECTION, key), read = createReadTexts(game.savegame);
        let unread = new Map(), wait = 0, last = "";           // unread: instance -> the function that opens it

        const bag = () => Object.fromEntries(game.focus.items(true).map(i => [i.instance.toUpperCase(), i.count]));
        /// what was in the bag when the player last closed it
        const known = () => game.savegame.get("looked", null);

        function marked() {
            const lists = { UnreadDoc: [], NewItem: [], AddItem: [] };
            if (settings.on(SECTION, "TrackReadDocs")) {
                for (const i of [...game.focus.items(true), ...game.focus.items(false)])
                    if ((i.category & DOCS) !== 0 && i.useFunction !== "") unread.set(i.instance.toUpperCase(), i.useFunction.toUpperCase());
                for (const [instance, fn] of unread) if (!read.has(fn)) lists.UnreadDoc.push(instance);
            }
            const before = known();
            if (settings.on(SECTION, "TrackNewItems") && before !== null)
                for (const [instance, count] of Object.entries(bag())) {
                    if (!(instance in before)) lists.NewItem.push(instance);
                    else if (count > before[instance]) lists.AddItem.push(instance);
                }
            return lists;
        }

        function box(key) {
            const p = String(get(key)).split("|").map(Number);
            return p.length === 4 && p.every(v => v >= 0) ? p : [0, 0, 8192, 8192];
        }

        /// the pictures by their priority: a bigger one is drawn later, a negative one under the item, 0: never
        function apply() {
            if (!game.player.valid) return;
            const lists = marked();
            const icons = MARKS.filter(m => get(`${m}Prio`) !== 0 && lists[m].length > 0).sort((a, b) => get(`${a}Prio`) - get(`${b}Prio`)).map(m => ({
                image: get(`${m}TexName`).toUpperCase(), instances: lists[m], box: box(`${m}TexPos`), alpha: Math.max(0, Math.min(255, get(`${m}Opacity`))) / 255, own: m !== "UnreadDoc", behind: get(`${m}Prio`) < 0
            }));
            const now = JSON.stringify(icons);
            if (now === last) return;
            last = now;
            game.inventory.icons(icons);
        }

        const newGame = () => { unread = new Map(); last = ""; wait = 0; };
        if (screen.preload) screen.preload(MARKS.map(m => get(`${m}TexName`).toUpperCase()).filter(n => screen.hasImage(n)));
        return {
            apply() { last = ""; apply(); },
            tick(dt) {
                wait -= dt;
                if (wait > 0 || !game.player.valid) return [];
                wait = 500;
                if (known() === null) game.savegame.set("looked", bag());       // a game from before the plugin: nothing is new
                apply();
                return [];
            },
            used(fn) { if ((!/_S\d+$/.test(fn) || fn.endsWith("_S1")) && read.add(fn)) wait = 0; },
            closed() { if (game.player.valid) { game.savegame.set("looked", bag()); apply(); } },
            newGame
        };
    }
}];
