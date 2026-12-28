// The plugins that change one rule of the game, the work is done by the engine (rules.configure):
// SplashDamage (Union_AoEWeaponDamage), FreeAim, SoundDialogFocus, and the switch of the acrobatic jump.
"use strict";

const BLOW = "oCAniCtrl_Human::CreateHit";
const WEAPONS = new Set([2, 3]);                     // weaponState: a weapon in one hand, in both hands
const NEAR = 1500, HEIGHT = 200;                     // cm

/// The enemies whom the blow of the hero reaches besides its target: in front of him, standing, seen by him and at his height, the nearest
/// first. The companions and the ones who mean no harm are not in the way: the blow is for the enemies
const othersInReach = (hero, target, around) => around(NEAR).filter(n => (target === null || n.id !== target.id) && !n.dead && !n.unconscious &&
    Math.abs(n.position.y - hero.position.y) <= HEIGHT && hero.reaches(n) && (hero.isHostile(n) || n.isHostile(hero)) && hero.sees(n));

/// Without a target in the focus the first one takes the whole blow
function strikeOthers(hero, target, { count, part, around }) {
    if (count === 0 || !WEAPONS.has(hero.weaponState)) return;
    const all = othersInReach(hero, target, around);
    (count < 0 ? all : all.slice(0, count)).forEach((n, i) => hero.strike(n, target === null && i === 0 ? 1 : part));
}

const splash = {
    file: "SPLASHDAMAGE.DLL", needs: "rules",
    defaults: { SplashDamage: { splashTargets: -1, damageMultiplier: 0.1 } },
    table: [
        { section: "SplashDamage", key: "splashTargets", values: [-1, 0, 1, 2, 3, 5], items: { pl: ["wszystkie", "żaden", "1", "2", "3", "5"], en: ["all", "none", "1", "2", "3", "5"] }, pl: ["Dodatkowe cele", "ilu wrogów obok trafia jeden cios"], en: ["Additional targets", "how many more enemies a blow hits"] },
        { section: "SplashDamage", key: "damageMultiplier", values: [0.1, 0.25, 0.5, 0.75, 1], items: ["10%", "25%", "50%", "75%", "100%"], pl: ["Obrażenia dodatkowych celów", "część siły ciosu, przed pancerzem"], en: ["Damage of the additional targets", "a part of the blow, before the armor"] }
    ],
    create: ({ game, settings }) => {
        const count = () => settings.get("SplashDamage", "splashTargets"), part = () => settings.get("SplashDamage", "damageMultiplier");
        // around the work of the game: the target is struck first
        const mine = typeof game.around === "function" && game.around(BLOW, (self, [target], original) => {
            const done = original();
            if (self !== null && self.isPlayer) strikeOthers(self, target || null, { count: count(), part: part(), around: r => game.npcs.nearby(r) });
            return done;
        });
        // a program before 0.9.111 has the rule itself
        const apply = () => { if (!mine) game.rules.configure({ splashTargets: count(), splashDamage: part() }); };
        apply();
        return { apply };
    }
};

const freeAim = {
    file: "FREEAIM.DLL", needs: "rules", defaults: {}, table: [],
    create: ({ game }) => {
        const image = "RETICLECIRCLE.TGA";
        game.rules.configure({ freeAim: true, aimImage: game.screen.hasImage(image) ? image : "" });
        return {};
    }
};

const soundFocus = {
    file: "SOUNDDIALOGFOCUS.DLL", needs: "rules", defaults: {}, table: [],
    create: ({ game }) => { game.rules.configure({ talkVolume: 0.15 }); return {}; }
};

// The plugin asks for Caps Lock; a phone has a button for it, and a keyboard Shift+J
const OVERLAY = "HUMANS_JUMPSWITCH.MDS";
const acrobatic = {
    file: "UNIONPLUGIN_ACROBATICSWITCH_V3.DLL", needs: "rules", defaults: {}, table: [],
    create: ({ game, language, say }) => {
        const isOn = () => game.savegame.get("acrobatic", 0) === 1;
        let wait = 0;
        function toggle() {
            if (!game.player.valid) return;
            const on = !isOn();
            game.savegame.set("acrobatic", on ? 1 : 0);
            wait = 0;
            say(language() === "pl" ? (on ? "Zmieniony skok" : "Zwykły skok") : on ? "Changed jump" : "Normal jump");
        }
        return {
            tick(dt) {
                wait -= dt;
                const hero = game.player;
                if (wait > 0 || !hero.valid || hero.dead) return [];
                wait = 100;
                const has = hero.overlays.some(o => o.toUpperCase() === OVERLAY), wants = isOn();
                if (has === wants || (hero.animation() || []).some(a => /JUMP/i.test(String(a[0])))) return [];     // not in the middle of a jump
                if (!wants) hero.removeOverlay(OVERLAY);
                else if (!hero.addOverlay(OVERLAY)) wait = 5000;
                return [];
            },
            key: name => { if (name === "J" && game.input.isDown("Shift")) toggle(); },
            buttons: () => [{ slot: 2, id: "acrobatic", text: language() === "pl" ? "SKOK" : "JUMP", on: isOn() }],
            press: toggle
        };
    }
};

module.exports = [splash, freeAim, soundFocus, acrobatic];
