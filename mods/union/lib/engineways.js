// Small things that the original engine does another way than OpenGothic, and a story of a modification that waits for them (New Balance):
// a trigger that only has the focus, the one that speaks and is addressed, a point that is not in the net of the ways, a place in the ground, the point of the arrival in another world.
"use strict";

const SCRIPT_TRIGGER = 32;              // oCTriggerScript, the kind of a vob in the files of a world
// The crystals of the city of the orcs: the script trigger of a pedestal (ORC_PORTAL2_FOCUSTRIGGER) took the crystal away and opened the portal when the
// hero came near. The mob fires it, when the crystal is put into it
const ONLY_EVENT = "FOCUSTRIGGER";
const IN_GROUND = new Set(["HIDDENFIND"]);      // the function of the state of a dig place
const IN_TALK = "ZS_TALK";
const NOTHING = 0x7FFFFFFF;
/// the worlds with a point of the arrival that the scripts give: [variable, its value at the last world, its value here, the point]
const ARRIVALS = [["RX_AD_WC_HEROARRIVED", 1, 2, "WP_AD_WC_ENTER_000"]];

/// `around` of lib/places.js, `world` of the game or null, `number(name)`: a number of the scripts or null
function createEngineWays({ around, world, number, log = () => { } }) {
    const told = new Set();
    const note = text => { if (told.size < 40 && !told.has(text)) { told.add(text); log(`[engine] ${text}`); } };
    const nameOf = who => who ? who.name || who.instance : "a thing";
    let before = [];

    around("zCTrigger::OnTouch", (self, [name, kind]) => {
        if (kind !== SCRIPT_TRIGGER || !String(name).toUpperCase().includes(ONLY_EVENT)) return undefined;
        note(`${name}: ${nameOf(self)} touches it, only its crystal fires it`);
        return 0;
    });

    // Npc_GetDistToWP: the engine looks for a point of any kind with this name (Hoshkar after the teleport)
    around("oCNpc::GetDistToWP", (self, [name]) => {
        const to = world !== null && typeof world.waypoint === "function" ? world.waypoint(name) : null;
        if (to === null || to === undefined) return undefined;
        const d = Math.min(NOTHING, Math.trunc(Math.hypot(self.x - to.x, self.y - to.y, self.z - to.z)));
        note(`${name} is not in the net of the ways, but it is there: ${nameOf(self)} is ${d} cm from it`);
        return d;
    });

    // the one that the hero addresses says no more of its own line (the sermon of Vatras) and turns to him: CanBeTalkedTo of the original engine
    // calls StopRunningOU. Here its next command waited for the end of the line. A line of the talk itself goes on
    around("oCNpc::CanBeTalkedTo", (self, args, original) => {
        const r = original();
        if (r !== 0 && self && typeof self.stopSpeaking === "function" && String(self.state).toUpperCase() !== IN_TALK && self.stopSpeaking()) note(`${nameOf(self)} stops speaking, the hero talks to it`);
        return r;
    });

    // a place to dig lies in the ground: nobody sees it, and it was never in the focus
    around("oCNpc::CollectFocusVob", (self, [state]) => IN_GROUND.has(String(state).toUpperCase()) ? 1 : undefined);

    // the scripts of the enter make the point of the arrival: the original engine puts the hero into the world after them
    around("oCGame::ChangeLevel", () => { before = ARRIVALS.map(([variable]) => number(variable)); return undefined; });
    around("oCGame::EnterWorld", (self, [late], original) => {
        const was = before; before = [];
        const i = ARRIVALS.findIndex(([variable, from, to], k) => was[k] === from && number(variable) === to);
        const point = i >= 0 ? ARRIVALS[i][3] : late;
        if (!point) return undefined;
        const r = original([point]);
        note(`the hero arrives at ${point}: ${r === 1 ? "he is there" : "there is no such point"}`);
        return r;
    });
}

exports.createEngineWays = createEngineWays;
