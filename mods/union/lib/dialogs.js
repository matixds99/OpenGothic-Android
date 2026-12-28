// The answers of the hero that a plugin itself puts into a dialog: oCInfoManager::GetInformation(index of the C_INFO) and oCInfo::AddChoice. The
// plugins see no list of the dialogs of the game, so nothing was found and no answer came: Reinar of New Balance bought no weapons
// (RX_Form_Reinar_SellWeapon). Here the C_INFO of the scripts of the game gets the answer (scripts.info), as from Info_AddChoice.
// Which answer the player has taken the plugins hear already (oCInformationManager::OnChoice, lib/hooks.js).
"use strict";

/// the addresses of gothic-api (Names.txt)
const FUNCTIONS = { G2: { find: 0x702910, add: 0x703B20, clear: 0x703D70 }, G1: { find: 0x664A00, add: 0x665A50, clear: 0x665CC0 } };

/// `layout` the places of oCInfo (lib/sites.js). false: nothing is answered, a program without scripts.info
function defineDialogs({ union, gothic, layout, scripts, log = () => { } }) {
    const f = FUNCTIONS[gothic];
    if (f === undefined || layout === undefined || !scripts || typeof scripts.info !== "function") return false;
    const infos = new Map();                                 // the index of the symbol -> the oCInfo, a plugin may keep the pointer
    let told = 0;
    union.define(f.find, { args: 1 }, (self, index) => {
        const info = scripts.info(index | 0);
        if (info === null) return 0;
        let p = infos.get(index);
        if (p === undefined) {
            p = union.alloc(layout.size + 0x40);
            union.u32(p, layout.vtable); union.u32(p + layout.instance, index);
            infos.set(index, p);
        }
        union.u32(p + layout.pd, info.npc >>> 0);
        return p;
    });
    // the text is a zSTRING on the stack itself: its table, the allocator, the letters, how many, the room for them
    union.define(f.add, { args: 6 }, (self, table, allocator, letters, length, room, fn) => {
        const text = letters === 0 ? "" : union.str(letters), index = union.u32(self + layout.instance);
        const done = scripts.info(index, { choice: [text, fn | 0] }) !== null;
        if (told < 30) { ++told; log(`[dialog] a plugin adds the answer "${text}"${done ? "" : ": there is no such dialog"}`); }
        return 0;
    });
    union.define(f.clear, {}, self => { scripts.info(union.u32(self + layout.instance), { clear: true }); return 0; });
    return true;
}

exports.defineDialogs = defineDialogs;
exports.FUNCTIONS = FUNCTIONS;
