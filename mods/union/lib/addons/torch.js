// zTorchControl: a button for the torch, a new torch after a teleport in the place of the one that was dropped for the rune, and no burning torches
// left far behind. The burning torch itself is in the savegames of OpenGothic already.
"use strict";

const SECTION = "zTorchControl", TORCH = "ITLSTORCH", FAR = 2500;

module.exports = [{
    file: "ZTORCHCONTROL.DLL", needs: "focus",
    defaults: { [SECTION]: { ExchangeTorchOnTeleport: 1, TorchRemoveRange: 5000 } },
    table: [
        { section: SECTION, key: "ExchangeTorchOnTeleport", pl: ["Pochodnia po teleporcie", "wraca do plecaka ta, którą upuścisz przy wyjmowaniu runy"], en: ["Torch after a teleport", "the one that you drop for the rune is back in the bag"] },
        { section: SECTION, key: "TorchRemoveRange", values: [-1, 2500, 5000, 10000], items: { pl: ["nie", "25 m", "50 m", "100 m"], en: ["no", "25 m", "50 m", "100 m"] }, pl: ["Usuwaj dalekie pochodnie", "palące się na ziemi"], en: ["Remove far torches", "the ones that burn on the ground"] }
    ],
    create({ game, settings, language, say }) {
        let burned = false, dropped = null, place = null, wait = 0, has = false, clock = 0;

        function toggle() {
            const hero = game.player;
            if (!hero.valid || hero.dead) return;
            if (hero.torch) { if (hero.setTorch(false)) hero.addItem(TORCH, 1); burned = false; return; }
            if (hero.itemCount(TORCH) === 0) { say(language() === "pl" ? "Nie masz pochodni." : "You have no torch."); return; }
            if (hero.weaponState !== 0) { say(language() === "pl" ? "Schowaj broń." : "Put the weapon away."); return; }
            if (hero.setTorch(true)) hero.removeItem(TORCH, 1);
        }

        function exchange() {
            if (dropped === null || !settings.on(SECTION, "ExchangeTorchOnTeleport")) return;
            dropped = null;
            game.player.addItem(TORCH, 1);
        }

        return {
            tick(dt) {
                const hero = game.player;
                if (!hero.valid) return [];
                clock += dt;
                const at = { x: hero.x, y: hero.y, z: hero.z };
                const jump = place === null ? 0 : Math.hypot(at.x - place.x, at.y - place.y, at.z - place.z);
                place = at;
                const burns = hero.torch;
                // the torch falls when the rune is taken; a teleport is a long way in one moment
                if (burned && !burns && hero.weaponState === 6) dropped = { at: clock };
                if (dropped !== null && (burns || clock - dropped.at > 120000)) dropped = null;
                burned = burns;
                if (jump > FAR && dropped !== null) { game.items.removeTorches(FAR); exchange(); }
                wait -= dt;
                if (wait <= 0) {
                    wait = 1000;
                    has = burns || hero.itemCount(TORCH) > 0;
                    const range = settings.get(SECTION, "TorchRemoveRange");
                    if (range >= 0) game.items.removeTorches(range);
                }
                return [];
            },
            key: name => { if (name === "G") toggle(); },
            buttons: () => has ? [{ slot: 1, id: "torch", text: language() === "pl" ? "OGIEŃ" : "TORCH", image: "LABEL_TORCH.TGA", on: burned }] : [],
            press: toggle,
            newGame: () => { place = null; exchange(); dropped = null; burned = false; wait = 0; }
        };
    }
}];
