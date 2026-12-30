// A guide that leads the hero somewhere waits for him when he stays behind. The scripts look at him only now and then (ZS_Guide_Player), and a guide
// was far away before: it ran to the end of its way, and the story waited for both of them.
"use strict";

const STATES = new Set(["ZS_GUIDE_PLAYER", "ZS_GUIDE_PLAYERWAIT"]);
const WAIT_FROM = 1000, GO_FROM = 600;          // cm: farther away it waits, this near it goes on
const AROUND = 6000;                            // cm around the hero
const SEARCH_MS = 1000, LOOK_MS = 250, TURN_MS = 1000;
const LOOP = "oCNpc_States::DoAIState";

/// `npcs`, `world` of the game or null, `first` of lib/places.js, `hero()`, `call(name, ...)`: a function of lib/scriptcalls.js, `ready()`: the plugins run
function createGuides({ npcs, world, first, hero, call, ready, now = () => Date.now(), log = () => { } }) {
    const able = npcs !== null && typeof npcs.nearby === "function" && world !== null && typeof world.waypoint === "function";
    const waiting = new Map();                  // the number of a guide -> {state, turned}
    let guides = [], searched = -Infinity, looked = -Infinity, said = 0;
    const note = text => { if (said < 40) { ++said; log(`[guide] ${text}`); } };
    const stateOf = c => String(c.state || "").toUpperCase();
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

    /// while somebody waits: the loop of his state does not send him on
    const holds = on => first(LOOP, on ? (self, [phase]) => phase === 0 && self && waiting.has(self.id) && stateOf(self) === waiting.get(self.id).state ? 0 : undefined : null);
    function go(id) { if (waiting.delete(id) && waiting.size === 0) holds(false); }

    /// the hero is farther from the goal than the guide
    function isBehind(h, c) {
        const goal = call("UNION_GOAL", c), to = typeof goal === "string" && goal !== "" ? world.waypoint(goal) : null;
        return to === null || to === undefined || distance(h, to) > distance(c, to);
    }
    function look(h, c, time) {
        const far = distance(h, c), w = waiting.get(c.id);
        if (w === undefined) {
            if (far <= WAIT_FROM || !isBehind(h, c) || !holds(true)) return;
            waiting.set(c.id, { state: stateOf(c), turned: time });
            call("UNION_NEW_ORDERS", c);
            call("UNION_LOOK_AT", c, h);
            note(`${c.name || c.instance} waits for the hero, he is ${Math.round(far / 100)} m away`);
        } else if (far <= GO_FROM || !isBehind(h, c)) {
            go(c.id);
            note(`${c.name || c.instance} goes on, the hero is ${Math.round(far / 100)} m away`);
        } else if (time - w.turned >= TURN_MS) {
            w.turned = time;
            call("UNION_LOOK_AT", c, h);
        }
    }

    function clear() { for (const id of [...waiting.keys()]) go(id); guides = []; searched = looked = -Infinity; }
    return {
        tick() {
            const time = now();
            if (!able || time - looked < LOOK_MS) return;
            looked = time;
            const h = hero();
            if (!h || !ready()) { if (waiting.size > 0 || guides.length > 0) clear(); return; }
            if (time - searched >= SEARCH_MS) { searched = time; guides = (npcs.nearby(AROUND) || []).filter(c => !c.isPlayer && STATES.has(stateOf(c))); }
            const there = new Set();
            for (const c of guides) {
                if (c.valid === false || c.dead || c.unconscious || !STATES.has(stateOf(c)) || (waiting.has(c.id) && waiting.get(c.id).state !== stateOf(c))) continue;
                there.add(c.id);
                look(h, c, time);
            }
            for (const id of [...waiting.keys()]) if (!there.has(id)) go(id);
        },
        newGame: clear,
        isWaiting: id => waiting.has(id)
    };
}

exports.createGuides = createGuides;
