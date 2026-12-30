// Union_QuickLoot: what the player looks at is taken at once: a thing, all from a body or from a chest, with a list of it on the screen.
// The key V, on a phone the button that is there while there is something to take.
//
// The plugin asks in every frame whether its key is down, takes one thing, and lets the hero look for the next one at once (oCNpc::CollectFocusVob):
// who holds the key down gathers all that lies before him, up to the range of the focus of the scripts (3 m). A button is only tapped, so
// one tap gathers here until nothing is left. "Range" is an option of this mod: the plugin takes only what is before the hero.
// What belongs to somebody, a chest and one that is only unconscious are not taken in passing, only when the player looks at them.
"use strict";

const SECTION = "Union_QuickLoot", FONT = "FONT_OLD_10_WHITE.TGA", LIFE = 3500, FADE = 600, LINES = 12;
const HOLD = 120;     // ms that the action is held down
const SETTLE = 250;   // ms without a thing: the focus is new in the next frame, then the gathering is at its end
const MOST = 200;     // things of one gathering
const RANGES = [0, 300, 500], FOCUS = 450;      // cm around the hero by "Range"; the farthest that the focus goes
const TORCH = "ITLSTORCHBURNING";               // it would go into the hand
const row = (key, pl, en) => ({ section: SECTION, key, pl, en });

module.exports = [{
    file: "UNION_QUICKLOOT.DLL", needs: "focus",
    defaults: { [SECTION]: { LootItems: 1, LootNpcs: 1, LootContainers: 1, LootInDanger: 1, AnimatedText: 1, ForceAmountInfo: 1, Range: 1, TextColorARGB: "255|255|255|255" } },
    table: [
        row("LootItems", ["Przedmioty z ziemi"], ["Things on the ground"]), row("LootNpcs", ["Ciała"], ["Bodies"]), row("LootContainers", ["Skrzynie", "otwarte, albo gdy masz klucz"], ["Chests", "open ones, or with the key"]),
        row("LootInDanger", ["Zbieraj w walce", ""], ["Loot in a fight", ""]),
        { ...row("Range", ["Zasięg zbierania", "jedno naciśnięcie zbiera wszystko w tym zasięgu"], ["Range", "one press takes all within it"]), values: [0, 1, 2],
            items: { pl: ["przed bohaterem (jak na PC)", "3 m dookoła", "5 m dookoła"], en: ["before the hero (as on the PC)", "3 m around", "5 m around"] } },
        row("AnimatedText", ["Lista zebranych rzeczy", "napisy po lewej stronie"], ["List of the taken things", "at the left side"]),
        row("ForceAmountInfo", ["Pokazuj też liczbę 1", ""], ["Show the number 1 too", ""])
    ],
    create({ game, settings, language, say }) {
        const on = key => settings.on(SECTION, key);
        let lines = [], can = false, wait = 0, held = 0, told = 0, look = 0, near = false;
        let run = null;         // the gathering: {idle, left, any: also what belongs to somebody, failed, got, key: by the key and not the button}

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

        const reach = () => RANGES[settings.get(SECTION, "Range")] || 0;
        const ground = (cm, any) => (game.items.nearby(cm, { visible: true, focus: true, rooms: any }) || []).filter(i => (any || !i.owned) && i.instance !== TORCH);
        /// a thing of somebody, or one in a room of a guild
        const isTheft = f => f.kind === "item" && (f.owned || !game.items.nearby(FOCUS, { rooms: false }).some(i => i.instance === f.instance));
        const placeOf = i => `${i.instance} ${Math.round(i.x)} ${Math.round(i.y)} ${Math.round(i.z)}`;
        const bodies = cm => (game.items.corpses(cm, false) || []).filter(b => b.visible && b.loot.length > 0);

        /// the lists of the ground and of the bodies have the names in the letters of the game, the bag has them for a mod
        function nameOf(i) {
            const own = game.focus.items ? game.focus.items(true).find(x => x.instance === i.instance) : undefined;
            return own ? own.name : i.name;
        }

        /// the same thing again in one gathering: one line with the sum
        function show(got) {
            for (const { name, count } of got) {
                const old = run.got.get(name);
                if (old !== undefined) { old.count += count; old.text = textOf(name, old.count); old.age = Math.min(old.age, 150); if (on("AnimatedText") && !lines.includes(old)) lines.push(old); continue; }
                const l = { count, text: textOf(name, count), age: -[...run.got.values()].filter(x => x.age <= 0).length * 80 };
                run.got.set(name, l);
                if (on("AnimatedText")) lines.push(l);
            }
            lines = lines.slice(-LINES);
        }
        const textOf = (name, count) => count > 1 || on("ForceAmountInfo") ? `${name} x${count}` : name;
        const take = () => game.focus.loot({ items: on("LootItems"), npcs: on("LootNpcs"), containers: on("LootContainers"), functions: true });

        function loot(key) {
            if (run !== null && run.key && key) return;                 // the key is still down
            const f = game.focus.get(), now = possible(f);
            if (!now && !around()) return;
            run = { idle: 0, left: MOST, any: now && isTheft(f), failed: new Set(), got: new Map(), key };
            if (!now) return;
            const got = take();
            can = false;
            if (got === null) { use(f); run = null; } else show(got);
        }

        /// may the hero take things without looking at them now
        const free = () => reach() > 0 && game.player.valid && !game.player.dead && (on("LootInDanger") || game.player.weaponState === 0);
        const around = () => free() && ((on("LootItems") && ground(reach(), false).length > 0) || (on("LootNpcs") && bodies(reach()).length > 0));

        /// the next thing of the gathering. false: there is none now
        function next() {
            const f = game.focus.get();
            if (possible(f) && (f.kind === "item" ? run.any || !isTheft(f) : f.kind === "npc" && !!f.npc && f.npc.dead)) {
                const got = take();
                if (got !== null && got.length > 0) { show(got); return true; }
            }
            if (!free()) return false;
            const item = on("LootItems") ? ground(reach(), run.any).find(i => !run.failed.has(placeOf(i))) : undefined;
            if (item !== undefined) {
                if (game.items.pickup(item.index, false)) show([{ name: nameOf(item), count: item.count }]); else run.failed.add(placeOf(item));
                return true;
            }
            const body = on("LootNpcs") ? bodies(reach()).find(b => !run.failed.has(b.id)) : undefined;
            if (body === undefined) return false;
            run.failed.add(body.id);            // once is enough
            for (const id of new Set(body.loot.map(i => i.instanceId))) {
                const same = body.loot.filter(i => i.instanceId === id);
                if (game.items.lootCorpse(body.id, id)) show([{ name: nameOf(same[0]), count: same.reduce((n, i) => n + i.count, 0) }]);
            }
            return true;
        }

        function gather(dt) {
            if (run === null || game.world.isPaused()) return;
            if (run.left-- > 0 && next()) { run.idle = 0; return; }
            run.idle += dt;
            const down = run.key && !!game.input && !!game.input.isDown && game.input.isDown("V");
            if (run.left > 0 && (run.idle < SETTLE || down)) return;
            const names = [...run.got.values()].map(l => l.text);
            run = null;
            look = 0;
            if (!on("AnimatedText") && names.length > 0) say(names.length > 3 ? `${names.slice(0, 3).join(", ")}...` : names.join(", "));
        }

        function color() {
            const c = settings.get(SECTION, "TextColorARGB").split("|").map(Number);
            return c.length === 4 && c.every(v => v >= 0 && v <= 255) ? c : [255, 255, 255, 255];
        }

        // a place of its own in the newer programs, in an older one the first that is free. Green, so it is not taken for the others
        const button = () => ({ slot: game.touch && !(game.touch.places > 4) ? 0 : 4, id: "loot", text: language() === "pl" ? "ZBIERZ" : "LOOT", on: true, color: "#3CB44B" });

        return {
            tick(dt) {
                if (held > 0 && (held -= dt) <= 0) game.input.hold("action", false);
                wait -= dt;
                look -= dt;
                if (look <= 0) { look = 300; near = !game.world.isPaused() && around(); }
                if (wait <= 0) { wait = 100; can = near || possible(game.focus.get()); }
                gather(dt);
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
            key: name => { if (name === "V") loot(true); },
            buttons: () => can ? [button()] : [],
            all: () => [button()],
            press: () => loot(false),
            newGame: () => { lines = []; can = near = false; run = null; if (held > 0) { held = 0; game.input.hold("action", false); } }
        };
    }
}];
