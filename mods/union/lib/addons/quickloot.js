// Union_QuickLoot: what the player looks at is taken at once: a thing, all from a body or from a chest, with a list of it on the screen.
// The key V, on a phone the button that is there while there is something to take.
"use strict";

const SECTION = "Union_QuickLoot", FONT = "FONT_OLD_10_WHITE.TGA", LIFE = 3500, FADE = 600, LINES = 12;
const HOLD = 120;     // ms that the action is held down
const row = (key, pl, en) => ({ section: SECTION, key, pl, en });

module.exports = [{
    file: "UNION_QUICKLOOT.DLL", needs: "focus",
    defaults: { [SECTION]: { LootItems: 1, LootNpcs: 1, LootContainers: 1, LootInDanger: 1, AnimatedText: 1, ForceAmountInfo: 1, TextColorARGB: "255|255|255|255" } },
    table: [
        row("LootItems", ["Przedmioty z ziemi"], ["Things on the ground"]), row("LootNpcs", ["Ciała"], ["Bodies"]), row("LootContainers", ["Skrzynie", "otwarte, albo gdy masz klucz"], ["Chests", "open ones, or with the key"]),
        row("LootInDanger", ["Zbieraj w walce", ""], ["Loot in a fight", ""]), row("AnimatedText", ["Lista zebranych rzeczy", "napisy po lewej stronie"], ["List of the taken things", "at the left side"]),
        row("ForceAmountInfo", ["Pokazuj też liczbę 1", ""], ["Show the number 1 too", ""])
    ],
    create({ game, settings, language, say }) {
        const on = key => settings.on(SECTION, key);
        let lines = [], can = false, wait = 0, held = 0, told = 0;

        function possible(f) {
            if (f === null || !game.player.valid || game.player.dead) return false;
            if (!on("LootInDanger") && game.player.weaponState !== 0) return false;
            if (f.kind === "item") return on("LootItems");
            if (f.kind === "npc") return on("LootNpcs") && f.down && !f.empty;
            return on("LootContainers") && f.container && !f.empty && (!f.locked || f.hasKey);
        }

        /// The game cannot take it at once: a chest that triggers something in the world, one that asks for a key. The hero uses it as with the action
        /// key, so what belongs to it happens, or the game tells what is missing. Not with a weapon in his hands: that would be a blow
        function use(f) {
            const can = f.kind !== "npc" && game.player.weaponState === 0 && !!game.input && game.input.hold("action", true) !== false;
            if (can) held = HOLD;
            if (told++ < 20) console.log(`[loot] ${f.name} (${f.kind}${f.kind === "mob" ? `, ${f.scheme}, key "${f.key}", lock ${f.lock}, ${f.locked ? "locked" : "open"}${f.plain === false ? ", does something when it opens" : ""}` : ""}) is not taken at once: ${can ? "used as always" : "nothing done"}`);
        }

        function loot() {
            const f = game.focus.get();
            if (!possible(f)) return;
            const got = game.focus.loot({ items: on("LootItems"), npcs: on("LootNpcs"), containers: on("LootContainers"), functions: true });
            can = false;
            if (got === null) { use(f); return; }
            const names = got.map(i => i.count > 1 || on("ForceAmountInfo") ? `${i.name} x${i.count}` : i.name);
            if (!on("AnimatedText")) { if (names.length > 0) say(names.length > 3 ? `${names.slice(0, 3).join(", ")}...` : names.join(", ")); return; }
            lines.push(...names.map((text, i) => ({ text, age: -i * 80 })));
            lines = lines.slice(-LINES);
        }

        function color() {
            const c = settings.get(SECTION, "TextColorARGB").split("|").map(Number);
            return c.length === 4 && c.every(v => v >= 0 && v <= 255) ? c : [255, 255, 255, 255];
        }

        // a place of its own in the newer programs, in an older one the first that is free. Green, so it is not taken for the others
        const button = () => ({ slot: 4, id: "loot", text: language() === "pl" ? "ZBIERZ" : "LOOT", on: true, color: "#3CB44B" });

        return {
            tick(dt) {
                if (held > 0 && (held -= dt) <= 0) game.input.hold("action", false);
                wait -= dt;
                if (wait <= 0) { wait = 100; can = possible(game.focus.get()); }
                if (lines.length === 0) return [];
                if (!game.world.isPaused()) for (const l of lines) l.age += Math.min(dt, 100);
                lines = lines.filter(l => l.age < LIFE);
                const [a, r, g, b] = color(), height = game.screen.textSize("0", FONT).height, gap = game.screen.size().gap;
                const x = gap ? 300 : 200, bottom = gap ? 4300 : 5800;
                return lines.map((l, i) => {
                    const alpha = l.age < 0 ? 0 : Math.min(1, l.age / 150, (LIFE - l.age) / FADE);
                    return { text: `+ ${l.text}`, font: FONT, x, y: bottom - (lines.length - i) * height * 1.15, color: ((Math.round(a * alpha) << 24 | r << 16 | g << 8 | b) >>> 0) };
                });
            },
            key: name => { if (name === "V") loot(); },
            buttons: () => can ? [button()] : [],
            all: () => [button()],
            press: loot,
            newGame: () => { lines = []; can = false; if (held > 0) { held = 0; game.input.hold("action", false); } }
        };
    }
}];
