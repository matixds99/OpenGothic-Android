// zMiscUtils: the names in the focus with the number of the things, used keys that go away, the journal, the length of a day, side steps that do
// not turn the hero, and the skip of a whole talk. OpenGothic keeps the timed overlays (the sprint of a potion) in its savegames itself.
"use strict";

const SECTION = "zMiscUtils";
const flag = (key, pl, en) => ({ section: SECTION, key, pl, en });

module.exports = [{
    file: "ZMISCUTILS.DLL", needs: "rules",
    defaults: { [SECTION]: {
        NameToDescCats: "MAGIC|POTION|RUNE", AppendAmountInfo: 1, XChar: "x", RemoveKeys: 0, MoveLogEntry: 1, DiaHyperskip: 1, ReapplyOverlays: "HUMANS_SPRINT.MDS", SecondsPerGameHour: 0, StrafeNoTurn: 1
    } },
    table: [
        flag("AppendAmountInfo", ["Liczba w nazwie przedmiotu", "na przykład: Złoto (x99)"], ["Number in the name of a thing", "for example: Gold (x99)"]),
        flag("RemoveKeys", ["Usuwaj zużyte klucze", "gdy klucz nie otwiera już nic w tej krainie"], ["Remove used keys", "when a key opens nothing more in this world"]),
        flag("MoveLogEntry", ["Najnowsze zadania na górze", "dziennik"], ["Newest topics first", "in the journal"]),
        flag("DiaHyperskip", ["Pomijanie całej rozmowy", "przytrzymaj palec na ekranie (klawiatura: Shift)"], ["Skip a whole talk", "hold a finger on the screen (keyboard: Shift)"]),
        flag("StrafeNoTurn", ["Kroki w bok bez obrotu", "postać nie obraca się do wroga, także przy odskoku"], ["Side steps without a turn", "the hero does not turn to the enemy, also in a jump back"]),
        { section: SECTION, key: "SecondsPerGameHour", values: [0, 125, 500, 1000], items: { pl: ["zwykła", "2x krótsza", "2x dłuższa", "4x dłuższa"], en: ["normal", "2x shorter", "2x longer", "4x longer"] }, pl: ["Długość godziny w grze", ""], en: ["Length of an hour of the game", ""] }
    ],
    create({ game, settings, language, say }) {
        const KAT = { NF: 2, FF: 4, MUN: 8, ARMOR: 16, FOOD: 32, DOCS: 64, POTION: 128, LIGHT: 256, RUNE: 512, MAGIC: 0x80000000 };
        const get = key => settings.get(SECTION, key), on = key => settings.on(SECTION, key);
        let bits = 0, lock = null, wait = 0;

        function apply() {
            bits = String(get("NameToDescCats")).toUpperCase().split(/[|,]/).map(s => KAT[s.trim().replace(/^ITEM_KAT_/, "")] || 0).reduce((a, b) => (a | b) >>> 0, 0);
            game.rules.configure({
                newTopicFirst: on("MoveLogEntry"), skipTalk: on("DiaHyperskip"), stepsFree: on("StrafeNoTurn"), hourSeconds: get("SecondsPerGameHour"),
                lastOverlays: String(get("ReapplyOverlays")).split("|").map(s => s.trim()).filter(s => s !== "")
            });
        }

        apply();
        return {
            apply,
            /// the name of a thing on the ground: a scroll has the name of its spell
            focus(e) {
                if (e.kind !== "item" || e.item === undefined || e.item.name === undefined) return;
                const i = e.item, name = (i.category & bits) !== 0 && i.description ? i.description : i.name;
                const count = on("AppendAmountInfo") && i.count > 1 ? ` (${get("XChar")}${i.count})` : "";
                if (name !== i.name || count !== "") e.name = name + count;
            },
            tick(dt) {
                wait -= dt;
                if (wait > 0 || !on("RemoveKeys")) return [];
                wait = 200;
                const f = game.focus.get(), hero = game.player;
                if (f === null || f.kind !== "mob") { if (f !== null) lock = null; return []; }
                if (f.locked) { lock = f.key !== "" && f.hasKey ? { name: f.name, key: f.key } : null; return []; }
                if (lock === null || lock.name !== f.name || !hero.hasItem(lock.key) || game.focus.keyUsed(lock.key)) return [];
                const key = game.focus.items(true).find(i => i.instance.toUpperCase() === lock.key.toUpperCase());
                hero.removeItem(lock.key, 1);
                say(`${language() === "pl" ? "Usunięto klucz: " : "Key removed: "}${key === undefined ? lock.key : key.name}`);
                lock = null;
                return [];
            },
            newGame: () => { lock = null; }
        };
    }
}];
