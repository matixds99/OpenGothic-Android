// The addresses of the engines that the plugins know. A plugin is made for one program, Gothic2.exe 2.6 (fix) and
// GothicMod.exe 1.08k, and changes it at fixed addresses.
"use strict";

exports.G2 = {
    npc: {
        vtable: 0x83D724,
        size: 0x1000,
        getAttribute: 0x72FF20,
        getWeaponMode: 0x738C40,
        getWeapon: 0x7377A0,
        getEquippedMelee: 0x737930,
        getEquippedRanged: 0x737A40
    },
    item: { size: 0x400, condAtr: 0x1B4, condValue: 0x1C0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x28 },
    // oCNpc::OnDamage_Hit: the damage of a weapon gets the strength (the first piece) or the dexterity (the second one, for
    // points) of the attacker. `descriptor` is the register with the oSDamageDescriptor.
    attributes: { descriptor: "edi", begin: 0x66AE50, strength: 0x66AE65, dexterity: 0x66AE81, calls: [0x66AE60, 0x66AE7C] }
};

exports.G1 = {
    npc: {
        vtable: 0,
        size: 0x1000,
        getAttribute: 0x68D7B0,
        getWeaponMode: 0x695820,
        getWeapon: 0x6943F0,
        getEquippedMelee: 0x694580,
        getEquippedRanged: 0x694690
    },
    item: { size: 0x400, condAtr: 0x194, condValue: 0x1A0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x24 },
    attributes: { descriptor: "ebp", begin: 0x735E6B, strength: 0x735E80, dexterity: 0x735E9C, calls: [0x735E7B, 0x735E97] }
};
