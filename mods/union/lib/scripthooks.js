// The hooks of a modification with Ikarus and LeGo in the original program (The Chronicles of Myrtana 2.0): its scripts put a function of Daedalus at an
// address of Gothic2.exe. The game has places that do what these functions of the engine do (places), and scripts.hook runs the functions of the scripts at
// an address with the registers and the stack that they read. What is around it is here: which place it is, what the scripts get and what
// their answer changes. A program without scripts.hook (up to 0.9.109) does this itself, then nothing is done here.
"use strict";

const ARROW = { size: 256, owner: 92 };             // oCAIArrow: the character that has shot
const HEALTH_ONLY = 2;                               // oCGame::UpdatePlayerStatus: only the bar of the health is there
const FULL = [0, 1];                                 // C_Item.range of a crossbow that is loaded after every shot
const NO_RELOAD = ["HUMANSCBOWT0NORELOADMDS", "HUMANSCBOWT1NORELOADMDS", "HUMANSCBOWT2NORELOADMDS"];
const HURTS = 6, KEEPS = 1;                          // the places in the arguments, see engineplace.h of the game

/// `at` the address that the scripts hook, `run(hook, self, args, original, tell, text)`: undefined goes on as without it. `hook(registers)` is null when no script hooks it
const HOOKS = [
    // an arrow has met a character, before the dice: [esp+24] is the chance to hit, [esp+28] the target. 0: it does not hurt (the companions of the hero)
    { place: "oCAIArrow::ReportCollisionToAI", at: 0x6A1A0A, run: (hook, self, args, original) => {
        const target = args[4];
        if (!target) return undefined;
        const r = hook({ ebp: { size: ARROW.size, at: { [ARROW.owner]: self } }, args: [0, 0, 0, 0, 0, 100, target] });
        if (r === null || r.args[5] > 0) return undefined;
        const all = args.slice(); all[HURTS] = 0;
        return original(all);
    } },
    // a character dies: the scripts take the weapon out of the hands of the ones that may not be robbed, it does not fall down then
    { place: "oCNpc::DoDie", at: 0x736898, run: (hook, self, args, original) => {
        const r = hook({ esi: self });
        if (r === null || !r.hands) return undefined;
        const all = args.slice(); all[KEEPS] = 1;
        return original(all);
    } },
    // the hero opens a dead body: another character in eax means that this one may not be robbed
    { place: "oCNpc::OpenDeadNpc", at: 0x762996, run: (hook, self, args, original, tell) => {
        const r = hook({ eax: args[0] });
        if (r === null || r.eax === r.given.eax) return undefined;
        tell(self);
        return 0;
    } },
    // the function of an item writes its description: when the hero gets it and before it is shown
    { place: "oCNpcInventory::Insert", at: 0x749393, run: hook => { hook({ esi: { arg: 0 } }); return undefined; } },
    { place: "oCItem::GetDescription", at: 0x7120E0, run: hook => { hook({ ecx: { arg: 0 } }); return undefined; } },
    // an item is used: the scripts write down which letters the hero has read (lib/unread.js)
    { place: "oCItem::GetStateEffectFunc", at: 0x712B8D, run: hook => { hook({ ecx: { arg: 0 } }); return undefined; } },
    // a crossbow shoots, before the animation: C_Item.range is the number of the bolts in it, the scripts count them and take the loading away with an overlay
    // until the last one. They look for this overlay in a list of the engine that is not here: for another crossbow it is taken off here
    { place: "oCNpc::DoShootArrow", at: 0x7446B0, run: (hook, self, args, original, tell, text) => {
        if (!args[2]) return undefined;
        if (!FULL.includes(args[1])) { hook({ ecx: self }); return undefined; }
        const plain = n => String(n || "").toUpperCase().replace(/\.MDS$/, ""), names = NO_RELOAD.map(n => text(n)).filter(n => n);
        for (const o of Array.isArray(self.overlays) ? self.overlays : []) if (names.some(n => plain(n) === plain(o))) self.removeOverlay(o);
        return undefined;
    } },
    // a wrong turn of a pick: ecx are the sides of the die that is thrown against the skill, more of them break it sooner
    { place: "oCMobLockable::PickLock#dice", at: 0x724D41, run: hook => {
        const r = hook({ ecx: 100 });
        return r === null || r.ecx <= 0 ? undefined : r.ecx;
    } },
    // the scripts have hidden the status of the hero, and they may want his health all the same (the contest of the drinkers): [0, 1] as arguments
    { place: "oCGame::UpdatePlayerStatus", at: 0x6C316B, run: (hook, self, args) => {
        if (args[0] !== 0 || args[1] === 0) return undefined;
        const r = hook({ eax: 0 });
        return r === null || r.eax === 0 ? undefined : HEALTH_ONLY;
    } },
    // the trade is open: the scripts count the gold until it is over
    { place: "oCInformationManager::OnTradeBegin", at: 0x662E60, run: (hook, self, args, original) => { const r = original(); hook({}); return r; } },
    // the cheats of the game have been typed: MARVIN, and the word that makes the hero immortal. The scripts write it down and the hero says something
    { place: "HandleResultString", at: 0x4344A3, run: hook => { hook({}); return undefined; } },
    { place: "HandleResultString#god", at: 0x43324C, run: hook => { hook({}); return undefined; } }
];

/// `scripts`: the object of the game or null, `around`: a place under everything else (lib/places.js), `lego()`: the scripts have LeGo,
/// `nothing(hero)`: tells the player that there is nothing to take
function createScriptHooks({ scripts, around, lego, nothing, log = () => { } }) {
    const able = scripts !== null && typeof scripts.hook === "function";
    const text = name => scripts.text ? scripts.text(name, 0) : null;       // a constant of the scripts
    let on = false;
    return {
        /// once in a frame: the places are taken when the scripts with LeGo are there, and given back for another game
        tick() {
            const now = able && lego();
            if (now === on) return;
            on = now;
            const missing = [];
            for (const h of HOOKS) {
                const hook = registers => scripts.hook(h.at, registers);
                if (!around(h.place, now ? (self, args, original) => h.run(hook, self, args, original, nothing, text) : null)) missing.push(h.place);
            }
            if (now && missing.length > 0) log(`the scripts do not hear of ${missing.join(", ")}: the program is older`);
        },
        active: () => on
    };
}

exports.createScriptHooks = createScriptHooks;
exports.HOOKS = HOOKS;
