// Two parts of the window "NB" (lib/nbwindow.js) that New Balance has in its own quick menu, which wants a mouse: how the hero fights with the weapon he
// wears (novice, skilled, expert, master: another set of movements), and the things that a key takes out of the bag: the torch, the lantern, the
// whetstone, the sleeping bag, the rod, the scroll of resurrection. The functions of the scripts do the work, with the texts that they print.
"use strict";

const PANEL = "RX_QUICKPANELSUBINDEX", SET_PANEL = "UNION_QUICKPANEL";      // what has been chosen in the quick menu; the plugin writes it, and then calls the function
const STYLE = "RX_QUICKPANEL_CHANGEANIM", OWN_STYLE = "RX_QUICKPANEL_CHANGEANIMNEW";     // the second one with the addition of New Balance where the player puts the styles together
const NEEDS = [0, 30, 60, 90], OWN_MOST = 8;    // the skill with the weapon for each style, as the scripts ask for it
const TOOLS = [
    { id: "torch", fn: "RX_QUICKPANEL_TORCH", item: "ITLSTORCH", on: "TORCHISON" },
    { id: "lantern", fn: "RX_QUICKPANEL_LIGHTER", item: "ITLS_BELTCANDLE", on: "CANDLEISON", calm: true },
    { id: "sharp", fn: "RX_QUICKPANEL_WEAPONSHARP", item: "ITMI_ZHARPSTONE", calm: true },
    { id: "sleep", fn: "RX_QUICKPANEL_SLEEPBAG", item: "ITMI_SLEEPSACK", calm: true },
    { id: "fish", fn: "RX_QUICKPANEL_FISHING", item: "ITMI_ANGEL", calm: true },
    { id: "raise", fn: "RX_QUICKPANEL_RESSURECT", item: "ITSC_RESSURECT" }
];
// the states of the body in which the scripts do not listen to the key: swimming, crawling, diving, a jump, climbing, a fall, a thing in use
const NOT_IN = new Set([5, 6, 7, 8, 9, 10, 14]);

/// JavaScript cannot write a variable of the scripts (lib/autorun.js puts this into them)
const toolScript = sc => sc.find(PANEL) === null || sc.find(SET_PANEL) !== null ? "" : `func void ${SET_PANEL}(var int n) { ${PANEL} = n; };`;

/// `variable(name)`: a number of the scripts or null; `has(name)`: a function of them; `call(name, ...)`
function createNbTools({ hero, variable, has, call, log = () => { } }) {
    const is = name => variable(name) === 1, yes = name => has(name) && Number(call(name)) === 1;

    /// "one", "two", "shield", "spear", "staff", "rapier" for the weapon that the hero wears, "" without one or with one that has no styles
    function weapon() {
        if (is("LH_READY_2X2") || is("RH_READY_2X2") || is("AIV_ORCWEAPONEQUIP")) return "";
        if (is("EQUIPEDINDEX_1H")) return yes("RX_ISSHIELDEQUIPPED") ? "shield" : is("EQUIPEDINDEX_CHIEF") ? "rapier" : "one";
        return !is("EQUIPEDINDEX_2H") ? "" : is("AIV_SPEER") ? "spear" : variable("AIV_STAFF") ? "staff" : "two";
    }
    const now = kind => variable(kind === "one" || kind === "shield" || kind === "rapier" ? "RX_LASTANIM_1H" : "RX_LASTANIM_2H");

    return {
        hasStyles: () => has(STYLE) && has(SET_PANEL) && variable("RX_LASTANIM_1H") !== null,
        /// {kind, skill, own, list: [{n, name, need, can, on}]}, null: no weapon with styles. `name`: the scripts have given it one, "" otherwise;
        /// `need`: the skill that is missing, 0: it has to be learned first (the growth SnC)
        styles() {
            const h = hero(), kind = weapon();
            if (kind === "") return null;
            const one = kind === "one" || kind === "shield" || kind === "rapier", current = now(kind);
            // the guild and the five skills in the order of the scripts: [1] is the one-handed weapon, [2] the two-handed one
            const skill = parseInt(String(call("UNION_FIGHT", h)).split(" ")[one ? 2 : 3], 10) || 0;
            if (yes("RX_ISEXP1SCRIPTSACTIVE")) {
                const list = [{ n: 0, name: "" }];
                for (let n = 1; n <= OWN_MOST; ++n) if (variable(`ANIM_${one ? 1 : 2}H_INDEX_0${n}`) > 0) list.push({ n, name: String(call("GETQUICKPANEL_WEAPONANIMCHOICE", one ? 1 : 0, n) || "").split(": ").pop() });
                return { kind, skill, own: true, list: list.map(s => ({ ...s, need: 0, can: true, on: s.n === current })) };
            }
            const grows = yes("RX_ISFULLSNC"), learned = grows && has("RX_GETLEARNEDANIMLEVEL_ASNC") ? Number(call("RX_GETLEARNEDANIMLEVEL_ASNC")) : 3;
            return { kind, skill, own: false, list: NEEDS.map((need, n) => ({ n, name: "", need: skill < need ? need : 0, can: skill >= need && n <= learned, on: n === current })) };
        },
        /// false: the scripts did not do it, the hero is in a blow or in the water
        setStyle(n) {
            const kind = weapon();
            call(SET_PANEL, n);
            call(yes("RX_ISEXP1SCRIPTSACTIVE") ? OWN_STYLE : STYLE);
            log(`the style ${n} of ${kind || "no weapon"}: the scripts have ${now(kind)}`);
            return now(kind) === n;
        },
        hasTools: () => TOOLS.some(t => has(t.fn)),
        /// [{id, item, count, on, can}], `bag`: the things of the hero
        tools(bag) {
            return TOOLS.filter(t => has(t.fn)).map(t => {
                const i = bag.find(x => x.instance.toUpperCase() === t.item), on = t.on !== undefined && is(t.on);
                return { id: t.id, item: i || null, count: i === undefined ? 0 : i.count, on, can: on || i !== undefined };
            });
        },
        /// "": it is done; "weapon": he has to put his weapon away; "no": not in this state
        useTool(id) {
            const t = TOOLS.find(x => x.id === id), h = hero();
            if (is("HEROTRANS") || typeof h.animation === "function" && h.animation().some(l => NOT_IN.has(l[3] & 31))) return "no";
            if (t.calm === true && h.weaponState > 0) return "weapon";
            call(t.fn);
            log(`${t.fn}${t.on === undefined ? "" : `, ${t.on} ${variable(t.on)}`}`);
            return "";
        }
    };
}

module.exports = { createNbTools, toolScript };
