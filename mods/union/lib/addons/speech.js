// MSAPISynthDialogs: the lines of the talks are read by a synthesizer. The plugin asks the one of Windows, here it is the one of the phone (tts).
"use strict";

const SECTION = "MSAPISynthDialogs", NONE = 0, EMPTY = 1;

// the menu comes with the plugin, in English
const NAMES = {
    Volume: null, Codepage: null, EndDialog: null, Narrator: null,          // the voices, their language and volume are in the settings of the phone
    Synth: { label: "Czytanie dialogów", hint: "tylko kwestie bez nagrania albo wszystkie", items: ["wył.", "bez nagrania", "wszystkie"] },
    Gender: { label: "Głos", hint: "", items: ["kobiecy", "męski"] }
};

function translate(row, language) {
    if (row.section !== undefined && row.section.toUpperCase() !== SECTION.toUpperCase()) return row;
    if (!(row.key in NAMES)) return row;
    if (NAMES[row.key] === null) return null;
    return language === "pl" ? { ...row, ...NAMES[row.key] } : row;
}

module.exports = [{
    file: "MSAPISYNTHDIALOGS.DLL", needs: "tts", translate,
    defaults: { [SECTION]: { Synth: 1, Gender: 1 } }, table: [],
    create({ game, settings }) {
        const mode = () => settings.get(SECTION, "Synth");
        const apply = () => { if (mode() !== NONE) game.tts.start(); else game.tts.stop(); };
        apply();
        return {
            apply,
            line(e) {
                if (mode() === NONE || (mode() === EMPTY && e.recorded) || e.text === "") return;
                game.tts.speak(e.text, { voice: e.voice, female: settings.get(SECTION, "Gender") === 0 && !e.player });
            }
        };
    }
}];
