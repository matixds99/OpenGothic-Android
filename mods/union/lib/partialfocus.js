// The focus of a fight as with the mouse on a PC: the enemy stays marked, but a step to the side is a step to the side and does not go around him. The hero
// turns to him with the action key, or when the target is locked and he stands. Off without a choice of the player: the steps go around the enemy.
"use strict";

const SECTION = "Union", KEY = "bPartialFocus";
const LABEL = {
    pl: ["Swobodne kroki w bok", "krok w bok nie okrąża zaznaczonego wroga, cios i czar nadal obracają do niego"],
    en: ["Free side steps", "a side step does not go around the marked enemy, a blow and a spell still turn to him"]
};

/// `rules` of the game or null, `value(section, key)` a setting or null, `set(id, value)` keeps one, `able`: the program knows the rule
function createPartialFocus({ rules, value, set, able }) {
    const isOn = () => Number(value(SECTION, KEY)) === 1;
    let given = false;
    function apply() {
        if (!able || rules === null || isOn() === given) return;
        given = !given;
        rules.configure({ partialFocus: given });
    }
    return {
        able: able && rules !== null, apply, isOn,
        label: language => LABEL[language] || LABEL.en,
        turn(on) { set(`${SECTION.toUpperCase()}.${KEY}`, on ? 1 : 0); apply(); }
    };
}

module.exports = { createPartialFocus };
