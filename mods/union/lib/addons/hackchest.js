// HackChest: a lock can be forced with strength, dexterity or magic, without the game of the lockpick. The longer the code of the lock, the
// more is needed. Every way has a button while the player looks at a locked chest or door (keys: Y, Shift+Y, T).
"use strict";

const WAYS = {
    strength: { section: "STRENGTH", stat: "strength", per: "StrengthPerCombination", min: "MinimumStrengthToOpen", max: "MaximumStrengthToOpen", pl: "SIŁA", en: "FORCE", of: { pl: "siły", en: "strength" } },
    dexterity: { section: "DEXTERITY", stat: "dexterity", per: "DexterityPerCombination", min: "MinimumDexterityToOpen", max: "MaximumDexterityToOpen", pl: "ZRĘCZN.", en: "PICK", of: { pl: "zręczności", en: "dexterity" } },
    mana: { section: "MANA", stat: "maxMana", per: "MaxManaPerCombination", min: "MinimumMaxManaToOpen", max: "MaximumMaxManaToOpen", pl: "MAGIA", en: "MAGIC", of: { pl: "maksymalnej many", en: "maximal mana" } }
};

const TEXT = {
    pl: {
        open: "Już otwarte.", key: "Potrzebuję właściwego klucza.", weapon: "Schowaj broń.", learn: "Nie znam się na otwieraniu zamków.", need: (n, what) => `Potrzebujesz ${n} ${what}, żeby to otworzyć.`,
        pick: "Potrzebuję wytrychu.", tool: "Potrzebujesz broni, żeby wyważyć zamek.", mana: "many", done: "Zamek otwarty."
    },
    en: {
        open: "It is open.", key: "I need the right key.", weapon: "Put the weapon away.", learn: "I don't know how to open locks.", need: (n, what) => `You need ${n} ${what} to open it.`,
        pick: "I need a lockpick.", tool: "You need a weapon to break the lock.", mana: "mana", done: "The lock is open."
    }
};

const steps = (section, key, pl, en) => ({ section, key, values: [0, 5, 10, 15, 20], pl: [pl, "za każdy ruch w kodzie zamka"], en: [en, "for each step of the code of the lock"] });

module.exports = [{
    file: "HACKCHEST.DLL", needs: "focus",
    defaults: {
        STRENGTH: { StrengthPerCombination: 5, MinimumStrengthToOpen: 20, MaximumStrengthToOpen: 100 },
        DEXTERITY: { DexterityPerCombination: 5, MinimumDexterityToOpen: 20, MaximumDexterityToOpen: 100, DexterityToNotBreakLockpick: 100 },
        MANA: { MaxManaPerCombination: 5, MinimumMaxManaToOpen: 20, MaximumMaxManaToOpen: 100, ManaPerCast: 5 },
        GOTHIC2: { NeedLearn: 1 }
    },
    table: [
        steps("STRENGTH", "StrengthPerCombination", "Wymagana siła", "Strength"), steps("DEXTERITY", "DexterityPerCombination", "Wymagana zręczność", "Dexterity"), steps("MANA", "MaxManaPerCombination", "Wymagana maksymalna mana", "Maximal mana"),
        { section: "MANA", key: "ManaPerCast", values: [0, 5, 10, 20, 50], pl: ["Koszt czaru", "tyle many zabiera otwarcie"], en: ["Cost of the spell", "the mana that it takes"] },
        { section: "GOTHIC2", key: "NeedLearn", pl: ["Wymagaj nauki", "zręcznością otworzysz dopiero po nauce u złodzieja (Gothic 2)"], en: ["Needs the talent", "dexterity works after the lesson of a thief (Gothic 2)"] }
    ],
    create({ game, gothic, settings, language, say }) {
        const t = () => TEXT[language()] || TEXT.en;
        let work = null, seen = null, wait = 0;        // work: {left, lock}: the animation runs, then the lock opens

        const locked = f => f !== null && f.kind === "mob" && (f.container || f.door) && f.locked;
        function required(way, f) {
            const w = WAYS[way], n = key => settings.get(w.section, key);
            return Math.max(n(w.min), Math.min(n(w.max), n(w.per) * f.lock));
        }
        function refuse(text) { say(text); game.player.play("T_DONTKNOW"); }
        const constant = name => { const s = game.world.symbol(name); return s === null ? null : s.value; };

        function hack(way) {
            const hero = game.player, f = game.focus.get(), w = WAYS[way];
            if (work !== null || !hero.valid || hero.dead || f === null || f.kind !== "mob" || !(f.container || f.door)) return;
            if (!f.locked) return refuse(t().open);
            if (f.lock === 0) return refuse(t().key);
            if (hero.weaponState !== 0) return refuse(t().weapon);
            if (way === "dexterity" && gothic === "G2" && settings.on("GOTHIC2", "NeedLearn") && hero.talent(constant("NPC_TALENT_PICKLOCK") || 5) === 0) return refuse(t().learn);
            const need = required(way, f);
            if (hero[w.stat] < need) return refuse(t().need(need, (w.of[language()] || w.of.en)));
            if (way === "strength") {
                if (hero.weaponItem === "") return refuse(t().tool);
                hero.play("T_1HSFINISH");
            }
            if (way === "dexterity") {
                const pick = gothic === "G2" ? "ITKE_LOCKPICK" : "ITKELOCKPICK";
                if (hero.itemCount(pick) === 0) return refuse(t().pick);
                if (hero.dexterity < settings.get("DEXTERITY", "DexterityToNotBreakLockpick")) hero.removeItem(pick, 1);
                hero.play("T_PLUNDER");
            }
            if (way === "mana") {
                const cost = settings.get("MANA", "ManaPerCast");
                if (hero.mana < cost) return refuse(t().need(cost, t().mana));
                hero.setMana(hero.mana - cost);
                hero.play("T_PRACTICEMAGIC") || hero.play("T_DONTKNOW");
                game.effects.add("MFX_BERZERK_CAST", hero.x, hero.y + 100, hero.z, { loop: false });
            }
            work = { left: way === "dexterity" ? 1200 : 900, name: f.name };
        }

        return {
            tick(dt) {
                wait -= dt;
                if (wait <= 0) { wait = 100; const f = game.focus.get(); seen = locked(f) && f.lock > 0 && !f.hasKey ? f : null; }
                if (work === null || game.world.isPaused()) return [];
                work.left -= dt;
                if (work.left > 0) return [];
                const f = game.focus.get(), same = locked(f) && f.name === work.name;
                work = null;
                if (same && game.focus.unlock()) {
                    game.effects.sound("PICKLOCK_UNLOCK", game.player.x, game.player.y, game.player.z);
                    say(t().done);
                }
                return [];
            },
            key: name => { if (name === "Y") hack(game.input.isDown("Shift") ? "dexterity" : "strength"); else if (name === "T") hack("mana"); },
            buttons: () => seen === null || work !== null ? [] : Object.keys(WAYS).map((id, slot) => ({ slot, id, text: WAYS[id][language()] || WAYS[id].en, on: game.player[WAYS[id].stat] >= required(id, seen) })),
            press: hack,
            newGame: () => { work = null; seen = null; }
        };
    }
}];
