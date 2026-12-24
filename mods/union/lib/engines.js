// The addresses of the engines that the plugins know. A plugin is made for one program, Gothic2.exe 2.6 (fix) and
// GothicMod.exe 1.08k, and changes it at fixed addresses.
"use strict";

exports.G2 = {
    npc: {
        vtable: 0x83D724, size: 0x1000, player: 0xAB2684,
        fightMode: 0x250, aiVars: 0x288, aiVarCount: 100, enemy: 0x498, instance: 0x770,
        // the place of OnDamage(oSDamageDescriptor&) in the table of the virtual functions
        onDamageSlot: 0xB8, onDamage: 0x6660E0,
        getAttribute: 0x72FF20,
        getWeaponMode: 0x738C40,
        getWeapon: 0x7377A0,
        getEquippedMelee: 0x737930,
        getEquippedRanged: 0x737A40,
        getAttitude: 0x72FAB0,
        isAPlayer: 0x7425A0
    },
    item: { size: 0x400, condAtr: 0x1B4, condValue: 0x1C0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x28 },
    // oCNpc::OnDamage_Hit: the damage of a weapon gets the strength (the first piece) or the dexterity (the second one, for
    // points) of the attacker. `descriptor` is the register with the oSDamageDescriptor.
    attributes: { descriptor: "edi", begin: 0x66AE50, strength: 0x66AE65, dexterity: 0x66AE81, calls: [0x66AE60, 0x66AE7C] },
    // zCOption, the text for a name is a zSTRING or a char*
    option: {
        read: [0x462160, 0x462390, 0x4624F0, 0x463A00, 0x463A20, 0x463A40], readFloat: [0x462650, 0x463A60], readText: [0x4627E0, 0x463A90],
        write: [0x461DE0, 0x461E30, 0x461E60, 0x461F90, 0x4638A0, 0x4638C0, 0x4638E0, 0x463900], exists: [0x462950]
    },
    parser: { getIndex: 0x793470, getSymbol: 0x7938D0, defineExternal: 0x7A0190, getValue: 0x7A1FE0 },
    // the original code that runs: zSTRING, the memory (Shw32.dll has it) and the C library
    zstring: { create: 0x4010C0, methods: [
        0x4010C0, 0x401160, 0x402AF0, 0x416500, 0x435870, 0x435970, 0x445A20, 0x454680, 0x461E90, 0x4639D0, 0x46A9F0,
        0x46AB00, 0x46AC10, 0x46AD60, 0x46AF80, 0x46B1D0, 0x46B340, 0x46B400, 0x46B520, 0x46B6A0, 0x46B890, 0x46B990,
        0x46BAA0, 0x46BBB0, 0x46BCF0, 0x46BEE0, 0x46BFC0, 0x46C170, 0x46C2D0, 0x46C550, 0x46C630, 0x46C770, 0x46C920,
        0x46CA20, 0x46CC60, 0x492680, 0x4936C0, 0x4CFAF0, 0x51AC80, 0x59CEB0, 0x59D010, 0x59D0F0, 0x59D110, 0x674210,
        0x67A7B0, 0x6CFE50, 0x6D9B80, 0x7928D0
    ] },
    ranges: [[0x402B70, 0x403400], [0x565F50, 0x565F70], [0x7B4460, 0x7B4480], [0x7CFA00, 0x7E4000]]
};

exports.G1 = {
    npc: {
        vtable: 0x7DDF34, size: 0x1000, player: 0x8DBBB0,
        fightMode: 0x208, aiVars: 0x240, aiVarCount: 50, enemy: 0x37C, instance: 0x7B0,
        onDamageSlot: 0xB8, onDamage: 0x730FE0,
        getAttribute: 0x68D7B0,
        getWeaponMode: 0x695820,
        getWeapon: 0x6943F0,
        getEquippedMelee: 0x694580,
        getEquippedRanged: 0x694690,
        getAttitude: 0x68D340,
        isAPlayer: 0x69E9D0
    },
    item: { size: 0x400, condAtr: 0x194, condValue: 0x1A0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x24 },
    // oCNpc::OnDamage_Hit: the damage of a weapon gets the strength (the first piece) or the dexterity (the second one, for
    // points) of the attacker. `descriptor` is the register with the oSDamageDescriptor.
    attributes: { descriptor: "ebp", begin: 0x735E6B, strength: 0x735E80, dexterity: 0x735E9C, calls: [0x735E7B, 0x735E97] },
    // zCOption, the text for a name is a zSTRING or a char*
    option: {
        read: [0x45CB80, 0x45CDB0, 0x45CEA0, 0x45E310, 0x45E330, 0x45E350], readFloat: [0x45CF90, 0x45E370], readText: [0x45D080, 0x45E3A0],
        write: [0x45C900, 0x45C950, 0x45C980, 0x45C9B0, 0x45E1B0, 0x45E1D0, 0x45E1F0, 0x45E210], exists: [0x45D1F0]
    },
    parser: { getIndex: 0x6EA0C0, getSymbol: 0x6EA520, defineExternal: 0x6F6840, getValue: 0x6F86E0 },
    // the original code that runs: zSTRING, the memory (Shw32.dll has it) and the C library
    zstring: { create: 0x4013A0, methods: [
        0x401260, 0x4013A0, 0x402B30, 0x415F40, 0x441AC0, 0x45E2E0, 0x465280, 0x465390, 0x4654A0, 0x4655F0, 0x465810,
        0x465910, 0x465A10, 0x465B10, 0x465C60, 0x465DB0, 0x466000, 0x466170, 0x466230, 0x466350, 0x4664D0, 0x4666C0,
        0x4667C0, 0x4668D0, 0x4669E0, 0x466B20, 0x466D10, 0x466DF0, 0x466FA0, 0x467100, 0x467380, 0x467460, 0x4675A0,
        0x467750, 0x467850, 0x467A90, 0x489C00, 0x4C5820, 0x50AC70, 0x57E0C0, 0x57E220, 0x57E2F0, 0x57E310, 0x57E330,
        0x644ED0, 0x6E9570, 0x737C50, 0x73F440
    ] },
    ranges: [[0x402BC0, 0x403400], [0x54EBA0, 0x54EBC0], [0x75AD60, 0x75AD80], [0x7760A0, 0x78A000]]
};
