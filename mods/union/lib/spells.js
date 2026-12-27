// The spells of the characters and of the hero at the two places of the original engine: oCSpell::Invest (a step of the mana: the scripts are
// asked with Spell_ProcessMana) and oCSpell::Cast. A plugin does not add to them, it does the whole work anew with the smaller functions of
// the engine and leaves its answer in the fields of the oCSpell, so here are these functions and these fields. The lines of the
// table of lib/life.js. Nothing here knows a plugin or a modification.
"use strict";

const STATUS = { stop: 0, more: 1, cast: 2, end: 3, next: 4, free: 8, force: 0x10000 };    // SPL_* of the scripts
const MANA = 2;                                              // ATR_MANA

function spellPlaces({ union, objects, layouts = {}, shots = null }) {
    const field = name => layouts.oCSpell === undefined ? undefined : layouts.oCSpell[name];
    const put = (p, name, v) => { const at = field(name); if (at !== undefined) union.u32(p + at, v >>> 0); };
    const read = (p, name, def = 0) => { const at = field(name); return at === undefined ? def : union.i32(p + at); };
    const keyOf = c => c.serial === undefined ? c.id : c.serial;

    /// the effect in the hand of the character: the hooks give up without it
    const withEffect = (p, key, args) => {
        const caster = read(p, "spellCasterNpc") >>> 0, target = read(p, "spellTargetNpc") >>> 0;
        put(p, "effect", shots === null ? 0 : shots.spellEffect(key, "", caster, target));
        put(p, "spellEnergy", MANA); put(p, "spellInitDone", 1);
    };

    // How much mana a spell has got: the game counts its steps, a plugin may give more in one step (New Balance: 20 and more). The scripts
    // get the number of the plugin, and the game goes on from it
    const invested = new Map();                              // a character -> {spell, given, sum}
    const sumOf = (c, [spell, , , count]) => {
        const r = invested.get(keyOf(c));
        return count > 0 && r !== undefined && r.spell === spell && r.given + 1 === count ? r.sum : count;
    };

    return {
        "oCSpell::Invest": {
            self(p, args, c) {
                if (p === 0) return 0;
                withEffect(p, "invest", args);
                // the game comes here when the time of a step is over: no waiting in the hook
                put(p, "manaTimer", 0); put(p, "manaInvestTime", 0);
                put(p, "manaInvested", sumOf(c, args)); put(p, "spellStatus", STATUS.more);
                return p;
            },
            says: {
                "oCSpell::DoLogicInvestEffect": 0,
                "oCSpell::CallScriptInvestedMana": it => {
                    it.args[3] = read(it.made, "manaInvested");
                    const code = it.run() | 0;
                    it.code = code;
                    put(it.made, "spellStatus", code);
                    return 0;
                },
                // the mana is at its end: the spell flies with what it has got
                "oCSpell::SetReleaseStatus": it => { put(it.made, "spellStatus", STATUS.cast); return 0; }
            },
            gives(ran, done, args, r, c, p, it) {
                const status = read(p, "spellStatus");
                if (invested.size > 500) invested.clear();
                invested.set(keyOf(c), { spell: args[0], given: args[3], sum: read(p, "manaInvested") });
                // the next level: the hook has counted it and set the status back, the game counts its own level
                if (it.code === STATUS.next && status === STATUS.more) return STATUS.next;
                if (it.code === undefined && status === STATUS.more) return STATUS.end;     // the scripts were not asked: no mana
                return status;
            }
        },
        "oCSpell::Cast": {
            self(p, args) {
                if (p === 0) return 0;
                withEffect(p, "cast", args);
                // a spell that is cast at once has got no mana in the game yet; the original has counted its first step before it asked the
                // scripts. With 0 a plugin shoots nothing: the bolts of all the mages were missing (New Balance)
                put(p, "manaInvested", Math.max(1, args[3] | 0));
                put(p, "spellStatus", STATUS.cast); put(p, "isMultiEffect", 0);
                return p;
            },
            says: { "oCSpell::StopTargetEffects": 0 },
            // the work of the original at the end of its Cast: the scripts and the shot, here all of it is one
            signs: ["oCSpell::CastSpecificSpell"],
            gives: (ran, done) => ran ? done : 0
        }
    };
}

exports.spellPlaces = spellPlaces;
