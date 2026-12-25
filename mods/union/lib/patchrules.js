// The rules of the game that .patch files of the modifications bring (lib/patchinfo.js, kind "mod"), made with the events of
// OpenGothic, because the patches change the code of the old engine:
//   dexterityWeapons   DAM_DEX_OwnerGuild of New Balance: a weapon with ownerGuild = 123 (86 rapiers and daggers of the thieves)
//                      hits by the dexterity, not by the strength. The patch changes the attribute that oCNpc::OnDamage_Hit asks for.
//   crossbowStrength   RETURNING2_10/11_STR_CROSSBOW: a crossbow hits by the strength, not by the dexterity. The event of a shot
//                      comes with the program of 0.9.9 (combat:attributes with `ranged`).
// The program of 0.9.9 tells the ownerGuild of the weapon in the event; an older one does not, and then the guilds of the weapons
// are read from the scripts of the game when they are loaded (the instances of C_ITEM that set ownerGuild).
"use strict";

const { OP } = require("./compiler.js");

const DEX_GUILD = 123;
const T_CLASS = 4, T_PROTOTYPE = 6, T_INSTANCE = 7;
const size = op => op === OP.PUSHVV ? 6 : op === OP.BL || op === OP.BZ || op === OP.B || op === OP.PUSHI || op === OP.BE || op === OP.PUSHV || op === OP.PUSHVI || op === OP.GMOVI ? 5 : 1;
const read32 = (c, at) => (c[at] | (c[at + 1] << 8) | (c[at + 2] << 16) | (c[at + 3] << 24)) | 0;

/// the value that the instances of a class give a field of it with a number (`field = 123;`), with their prototypes: name -> value.
/// `sc` is the Script of lib/compiler.js
function fieldOfInstances(sc, className, fieldName) {
    const field = sc.byName.get(`${className}.${fieldName}`), cls = sc.byName.get(className);
    const out = new Map();
    if (field === undefined || cls === undefined) return out;
    const code = sc.code, own = new Map();
    /// the number that the code of a prototype or an instance gives the field last
    const valueIn = start => {
        let v, prev = -1, prevArg = 0;
        for (let at = start, steps = 0; at >= 0 && at < code.length && steps < 100000; steps++) {
            const op = code[at];
            if (op === OP.RSR) break;
            if (op === OP.PUSHV && read32(code, at + 1) === field && code[at + 5] === OP.MOVI && prev === OP.PUSHI) v = prevArg;
            prev = op;
            prevArg = size(op) === 5 ? read32(code, at + 1) : 0;
            at += size(op);
        }
        return v;
    };
    const ofClass = i => {
        for (let k = 0, p = sc.field(i, 3); k < 8 && p >= 0; k++, p = sc.field(p, 3)) {
            if (p === cls) return true;
            if (sc.field(p, 0) === T_CLASS) return false;
        }
        return false;
    };
    for (let i = 0; i < sc.size; i++) {
        const type = sc.field(i, 0);
        if ((type !== T_INSTANCE && type !== T_PROTOTYPE) || !ofClass(i)) continue;
        const v = valueIn(sc.field(i, 4));
        if (v !== undefined) own.set(i, v);
    }
    for (let i = 0; i < sc.size; i++) {
        if (sc.field(i, 0) !== T_INSTANCE || !ofClass(i)) continue;
        let v = own.get(i);
        if (v === undefined) { const p = sc.field(i, 3); if (sc.field(p, 0) === T_PROTOTYPE) v = own.get(p); }
        if (v !== undefined) out.set(sc.nameOf(i).toUpperCase(), v);
    }
    return out;
}

/// `rules`: a Set of the names of the rules of the patches
function createPatchRules({ log = () => { } } = {}) {
    let rules = new Set();
    let guilds = null;                  // instance of a weapon -> ownerGuild, from the scripts (an older program)

    /// the rules of the patches that are there now
    const set = r => { rules = new Set(r || []); };

    /// the scripts of the game are loaded: the guilds of the weapons, when a rule needs them
    function scan(event, sc) {
        if (event.name !== "GAME" || !rules.has("dexterityWeapons")) return;
        const begin = Date.now();
        guilds = fieldOfInstances(sc, "C_ITEM", "OWNERGUILD");
        let n = 0;
        for (const g of guilds.values()) if (g === DEX_GUILD) n++;
        log(`the patches: ${n} weapons hit by the dexterity (ownerGuild ${DEX_GUILD}), read in ${Date.now() - begin} ms`);
    }

    const guildOf = e => {
        if (e.weapon && typeof e.weapon.ownerGuild === "number") return e.weapon.ownerGuild;
        const name = e.weapon && e.weapon.instance ? e.weapon.instance : e.attacker && e.attacker.weaponItem;
        return guilds !== null && name ? guilds.get(String(name).toUpperCase()) : undefined;
    };
    const isCrossbow = e => e.weapon && typeof e.weapon.crossbow === "boolean" ? e.weapon.crossbow : e.weaponMode === 5;

    /// combat:attributes: the bonus of the attributes of a hit, after the plugins
    function attributes(e) {
        if (rules.size === 0 || typeof e.bonus !== "number") return;
        const str = e.strength | 0, dex = e.dexterity | 0;
        if (e.ranged === true) {
            if (rules.has("crossbowStrength") && isCrossbow(e)) e.bonus += str - dex;
            return;
        }
        if (rules.has("dexterityWeapons") && guildOf(e) === DEX_GUILD) e.bonus += dex - str;
    }

    return { set, scan, attributes, has: name => rules.has(name) };
}

exports.createPatchRules = createPatchRules;
exports.fieldOfInstances = fieldOfInstances;
