// The engine that the plugins see: the answers for the functions of the engine and the places that OpenGothic runs.
"use strict";

const ATR_STRENGTH = 4, ATR_DEXTERITY = 5;
const POINT = 64;                       // DAM_POINT

function createRuntime({ union, engine, log }) {
    // an object of the engine lives in the memory of the plugins only for the time of a call
    let attacker = null, attackerPtr = 0, victimPtr = 0, weaponPtr = 0, damagePtr = 0;
    let broken = false;

    const isAttacker = ptr => attacker !== null && ptr === attackerPtr;

    function define() {
        const { npc } = engine;
        union.define(npc.getAttribute, { args: 1 }, (self, id) => {
            if (!isAttacker(self)) return 0;
            return id === ATR_STRENGTH ? attacker.strength : id === ATR_DEXTERITY ? attacker.dexterity : 0;
        });
        union.define(npc.getWeaponMode, {}, self => isAttacker(self) ? attacker.weaponMode : 0);
        for (const address of [npc.getWeapon, npc.getEquippedMelee, npc.getEquippedRanged])
            union.define(address, {}, self => isAttacker(self) && attacker.weapon ? weaponPtr : 0);

        attackerPtr = union.alloc(npc.size);
        victimPtr = union.alloc(npc.size);
        weaponPtr = union.alloc(engine.item.size);
        damagePtr = union.alloc(engine.damage.size);
        union.u32(attackerPtr, npc.vtable);
        union.u32(victimPtr, npc.vtable);
    }

    /// the program of the player is the one that the plugins and the table of the addresses know
    const matches = () => engine.attributes.calls.every(a => union.u8(a) === 0xE8 && ((a + 5 + union.i32(a + 1)) >>> 0) === engine.npc.getAttribute);

    /// a plugin works at the places that OpenGothic runs (then it has an effect in the game)
    const served = [[engine.attributes.begin, engine.attributes.dexterity]];
    const isServed = ([address, size]) => served.some(([b, e]) => address < e && address + size > b) ||
        Object.values(engine.npc).some(a => address < a + 5 && address + size > a && a > 0x10000);

    /// The bonus of the attributes for a hit with a weapon, null when the plugins do not change it
    function attributeBonus(hit) {
        const site = engine.attributes;
        if (broken || !union.isPatched(site.begin, site.dexterity - site.begin)) return null;
        attacker = hit;
        try {
            const { item, damage } = engine;
            for (let i = 0; i < 3; ++i) {
                union.u32(weaponPtr + item.condAtr + i * 4, hit.weapon ? hit.weapon.condAtr[i] : 0);
                union.u32(weaponPtr + item.condValue + i * 4, hit.weapon ? hit.weapon.condValue[i] : 0);
            }
            for (let i = 0; i < damage.size; i += 4) union.u32(damagePtr + i, 0);
            union.u32(damagePtr + damage.attacker, attackerPtr);
            union.u32(damagePtr + damage.victim, victimPtr);
            union.u32(damagePtr + damage.type, hit.type);
            const first = union.run(site.begin, site.strength, { [site.descriptor]: damagePtr });
            const second = union.run(site.strength, site.dexterity, first);
            // blunt and edge take the first value, only a point takes the second one
            return ((hit.type & 6) === 0 && (hit.type & POINT) !== 0 ? second.eax : first.eax) | 0;
        } catch (e) {
            broken = true;              // the game goes on as without the plugins
            log(`the hook of the damage is off: ${e.message}`);
            return null;
        } finally {
            attacker = null;
        }
    }

    return { define, matches, isServed, attributeBonus, get broken() { return broken; } };
}

exports.createRuntime = createRuntime;
