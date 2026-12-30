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
        isAPlayer: 0x7425A0,
        // oCNpc::SetFightRangeBase, SetFightRangeFist, SetFightRangeG, GetFightRange, IsSameHeight
        fight: [0x67CDB0, 0x67CE10, 0x67CE20, 0x67CD80, 0x737BE0],
        attributes: 0x1B8, level: 0x234, experience: 0x42C, experienceNext: 0x430, learningPoints: 0x434,
        inventory: 0x668, inventoryVtable: 0x83C714, inventoryCreate: 0x82DF4B, create: 0x82DF20, isInventoryOpen: 0x709200, getInstance: 0x72E380
    },
    item: { size: 0x400, condAtr: 0x1B4, condValue: 0x1C0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x28 },
    // oCNpc::OnDamage_Hit: the damage of a weapon gets the strength (the first piece) or the dexterity (the second one, for
    // points) of the attacker. `descriptor` is the register with the oSDamageDescriptor.
    attributes: { descriptor: "edi", begin: 0x66AE50, strength: 0x66AE65, dexterity: 0x66AE81, calls: [0x66AE60, 0x66AE7C] },
    // zCArchiverBinSafe; oCNpc::Archive, Unarchive; the same of oCItemContainer (lib/remembered.js)
    archive: { vtable: 0x8316D4, npc: [0x746470, 0x747230], others: [0x70A270, 0x70A460] },
    // zCOption
    option: {
        // the functions of the second line take the name as a zSTRING
        read: { bool: 0x462160, int: 0x462390, dword: 0x4624F0, float: 0x462650, text: 0x4627E0 },
        readNamed: { bool: 0x463A00, int: 0x463A20, dword: 0x463A40, float: 0x463A60, text: 0x463A90 },
        getDir: 0x465260, rootDir: 24,
        write: { bool: 0x461DE0, int: 0x461E30, dword: 0x461E60, float: 0x461F90, text: 0x461FD0 },
        writeNamed: { bool: 0x4638A0, int: 0x4638C0, dword: 0x4638E0, float: 0x463900, text: 0x463930 }, exists: [0x462950]
    },
    // Log_AddEntry of the scripts
    logAddEntry: 0x6E3DF0,
    parser: { object: 0xAB40C0, callFunc: 0x7929F0, defineExternal: 0x7A0190,
        // what a function of the scripts takes and gives back
        takeInt: 0x7A0760, takeFloat: 0x7A0770, takeText: 0x7A07B0, takeInstance: 0x7A08F0, takeInstanceIndex: 0x7A0920,
        giveInt: 0x7A0960, giveFloat: 0x7A0980, giveInstance: 0x7A09A0, giveText: 0x7A09D0 },
    // zCView, the windows of the interface: `screen` is the variable with the one that has all others
    view: {
        screen: 0xAB6468, vtable: 0x83E30C, inputVtable: 0x83E304, size: 0x100, color: 0x78AEF0,
        flags: 0x14, blend: 0x20, tint: 0x24, alpha: 0x28, owner: 0x3C, texture: 0x40, typeface: 0x64, fontTint: 0x68, x: 0x44, y: 0x48, width: 0x4C, height: 0x50, pixelX: 0x54, pixelY: 0x58, pixelWidth: 0x5C, pixelHeight: 0x60,
        functions: {
            baseCreate: 0x68DEE0, baseDestroy: 0x68DF70, inputCreate: 0x7A53F0, inputDestroy: 0x7A5400,
            create: 0x7A5640, createAt: 0x7A5700, init: 0x7A5990, initAt: 0x7A5B20, destroy: 0x7A57C0,
            remove: 0x7A56E0, nax: 0x7A5E00, nay: 0x7A5E40, anx: 0x7A5E80, any: 0x7A5EC0, setTransparency: 0x7A6060,
            setBlend: 0x7A6070, setColor: 0x7A6080, getColor: 0x7A6090, setFlags: 0x7A60A0, clearFlags: 0x7A60B0,
            hasFlag: 0x7A60D0, insertBack: 0x7A6130, blitText: 0x7A62A0, blit: 0x7A63C0, drawItems: 0x7A6750, top: 0x7A6790,
            setPos: 0x7A75B0, getPos: 0x7A7660, getPixelPos: 0x7A76C0, move: 0x7A76E0, setSize: 0x7A77A0,
            getSize: 0x7A7810, getPixelSize: 0x7A7830, getViewport: 0x43D4F0, printTimed: 0x7A7D20, printTimedCX: 0x7A7DB0,
            printTimedCY: 0x7A7F00, printTimedCXY: 0x7A7FC0, setFontColor: 0x7A9910, setFont: 0x7A9920,
            getFontName: 0x7A9960, fontY: 0x7A99F0, fontSize: 0x7A9A10, print: 0x7A9A40, printCX: 0x7A9E50,
            printCY: 0x7A9F40, printCXY: 0x7AA030, printwin: 0x7AA8D0, clear: 0x7AA140, insertItem: 0x7ABAD0, removeItem: 0x7ABD10
        }
    },
    game: { pointer: 0xAB0884, input: 0x8D1650, inputVtable: 0x830B64,
        information: 0x65F790, informationFinished: 0x6609D0, slotDir: 0x4397B0,
        keyPressed: 0x4D51C0, keyToggled: 0x4D51D0 },
    // the original code that runs: zSTRING, the memory (Shw32.dll has it) and the C library
    zstring: { create: 0x4010C0, assign: 0x4CFAF0, methods: [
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
        isAPlayer: 0x69E9D0,
        attributes: 0x184, level: 0x1EC, experience: 0x31C, experienceNext: 0x320, learningPoints: 0x324,
        inventory: 0x550, inventoryVtable: 0x7DD004, inventoryCreate: 0x7CFFA3, isInventoryOpen: 0x668F30, getInstance: 0x68BE50
    },
    item: { size: 0x400, condAtr: 0x194, condValue: 0x1A0 },
    damage: { size: 0x100, attacker: 0x08, victim: 0x0C, type: 0x24 },
    // oCNpc::OnDamage_Hit: the damage of a weapon gets the strength (the first piece) or the dexterity (the second one, for
    // points) of the attacker. `descriptor` is the register with the oSDamageDescriptor.
    attributes: { descriptor: "ebp", begin: 0x735E6B, strength: 0x735E80, dexterity: 0x735E9C, calls: [0x735E7B, 0x735E97] },
    // zCOption
    option: {
        // the functions of the second line take the name as a zSTRING
        read: { bool: 0x45CB80, int: 0x45CDB0, dword: 0x45CEA0, float: 0x45CF90, text: 0x45D080 },
        readNamed: { bool: 0x45E310, int: 0x45E330, dword: 0x45E350, float: 0x45E370, text: 0x45E3A0 },
        getDir: 0x45FC00, rootDir: 23,
        write: { bool: 0x45C900, int: 0x45C950, dword: 0x45C980, float: 0x45C9B0, text: 0x45C9F0 },
        writeNamed: { bool: 0x45E1B0, int: 0x45E1D0, dword: 0x45E1F0, float: 0x45E210, text: 0x45E240 }, exists: [0x45D1F0]
    },
    parser: { object: 0x8DCE08, callFunc: 0x6E9690, defineExternal: 0x6F6840,
        takeInt: 0x6F6DF0, takeFloat: 0x6F6E00, takeText: 0x6F6E40, takeInstance: 0x6F6F80,
        giveInt: 0x6F6FB0, giveFloat: 0x6F6FD0, giveInstance: 0x6F6FF0, giveText: 0x6F7020 },
    // zCView, the windows of the interface: `screen` is the variable with the one that has all others
    view: {
        screen: 0x8DE1BC, vtable: 0x7DEA20, inputVtable: 0x7DEA18, size: 0x100, color: 0x6E1BC0,
        flags: 0x10, blend: 0x1C, tint: 0x20, alpha: 0x24, owner: 0x38, texture: 0x3C, typeface: 0x60, fontTint: 0x64, x: 0x40, y: 0x44, width: 0x48, height: 0x4C, pixelX: 0x50, pixelY: 0x54, pixelWidth: 0x58, pixelHeight: 0x5C,
        functions: {
            baseCreate: 0x752E70, baseDestroy: 0x752F00, inputCreate: 0x6FB800, inputDestroy: 0x6FB810,
            create: 0x6FBB60, createAt: 0x6FBC20, init: 0x6FBEB0, initAt: 0x6FC040, destroy: 0x6FBCE0,
            remove: 0x6FBC00, nax: 0x6FC320, nay: 0x6FC360, anx: 0x6FC3A0, any: 0x6FC3E0, setTransparency: 0x6FC570,
            setBlend: 0x6FC580, setColor: 0x6FC590, getColor: 0x6FC5A0, setFlags: 0x6FC5B0, clearFlags: 0x6FC5C0,
            hasFlag: 0x6FC5E0, insertBack: 0x6FC640, blitText: 0x6FC7B0, blit: 0x6FC8C0, drawItems: 0x6FCBD0, top: 0x6FCC10,
            setPos: 0x6FDA10, getPos: 0x6FDAC0, getPixelPos: 0x6FDB20, move: 0x6FDB40, setSize: 0x6FDC00,
            getSize: 0x6FDC70, getPixelSize: 0x6FDC90, getViewport: 0x439A70, printTimed: 0x6FE1A0, printTimedCX: 0x6FE230,
            printTimedCY: 0x6FE380, printTimedCXY: 0x6FE440, setFontColor: 0x6FFD80, setFont: 0x6FFD90,
            getFontName: 0x6FFDD0, fontY: 0x6FFE60, fontSize: 0x6FFE80, print: 0x6FFEB0, printCX: 0x700280,
            printCY: 0x700370, printCXY: 0x700460, printwin: 0x700D20, clear: 0x700570, insertItem: 0x701EA0, removeItem: 0x7020E0
        }
    },
    game: { pointer: 0x8DA6BC, input: 0x86CCA0, inputVtable: 0x7D2A0C,
        information: 0x72ABD0, informationFinished: 0x72BCC0, slotDir: 0x436260,
        keyPressed: 0x4C87A0, keyToggled: 0x4C87B0 },
    // the original code that runs: zSTRING, the memory (Shw32.dll has it) and the C library
    zstring: { create: 0x4013A0, assign: 0x4C5820, methods: [
        0x401260, 0x4013A0, 0x402B30, 0x415F40, 0x441AC0, 0x45E2E0, 0x465280, 0x465390, 0x4654A0, 0x4655F0, 0x465810,
        0x465910, 0x465A10, 0x465B10, 0x465C60, 0x465DB0, 0x466000, 0x466170, 0x466230, 0x466350, 0x4664D0, 0x4666C0,
        0x4667C0, 0x4668D0, 0x4669E0, 0x466B20, 0x466D10, 0x466DF0, 0x466FA0, 0x467100, 0x467380, 0x467460, 0x4675A0,
        0x467750, 0x467850, 0x467A90, 0x489C00, 0x4C5820, 0x50AC70, 0x57E0C0, 0x57E220, 0x57E2F0, 0x57E310, 0x57E330,
        0x644ED0, 0x6E9570, 0x737C50, 0x73F440
    ] },
    ranges: [[0x402BC0, 0x403400], [0x54EBA0, 0x54EBC0], [0x75AD60, 0x75AD80], [0x7760A0, 0x78A000]]
};
