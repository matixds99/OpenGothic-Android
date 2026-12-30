// The small moves of a fight as in the original engine of Gothic 2 (oCNpc::FindNextFightAction, ThinkNextFightAction). The scripts (Fight.d) let an
// animal wait or turn between its blows. The original stands or turns on the spot then, it goes back only when it is almost in the enemy: nearer to
// his box than a quarter of its reach (a mole rat: 71 cm). OpenGothic made a jump back of a metre and a half out of each wait and turn near the enemy, and
// every blow that the animal took made it go to the side first: it came back and back again and bit only every five seconds.
"use strict";

const NEXT = "oCNpc::FindNextFightAction", MOVE = "oCNpc::FightAttackMelee";
// the moves of the scripts
const TURN = 4, WAIT = 19, WAIT_LONGER = 23, WAIT_EXT = 24;
// the steps of the game (FightAlgo::Action): MOVE near the enemy is a turn on the spot, the longer wait never becomes a jump
const STEP_TURN = 2, STEP_BACK = 3, STEP_WAIT = 11;
const CLOSE = 0.75 * 1.1;   // of both FIGHT_RANGE_BASE: there the game jumps back (FightAlgo::isInCloseupRange), with something to spare
const TOO_CLOSE = 0.25;     // of the reach
const NAMES = { 1: "run", 2: "run back", 3: "jump back", 4: "turn", 5: "strafe", 6: "attack", 7: "attack", 8: "attack", 9: "attack", 10: "attack", 11: "attack", 15: "turn to hit", 17: "parry", 18: "stand up", 19: "wait", 23: "wait", 24: "wait" };
const WINDOW = 10000, LINES = 40;    // ms of a line of the log, and so many of them

/// the reach of its fists or its weapon from its middle, 0 for a bow and a spell
const reachOf = (c, b) => c.weaponState >= 1 && c.weaponState <= 3 ? b.fightRange[0] + (c.weaponState === 1 ? b.fightRange[1] : b.weaponRange) : 0;
/// from the middle of a body to its side
const depthOf = b => ((b.box[3] - b.box[0]) * b.scale[0] + (b.box[5] - b.box[2]) * b.scale[2]) / 4;

function createFightMoves({ around, gothic, log = () => { }, clock = () => Date.now() }) {
    if (gothic !== "G2") return;
    const seen = new Map();
    let lines = 0;

    /// for the log: what the enemies of the hero do
    function count(self, target, move) {
        if (lines >= LINES || !target.isPlayer) return;
        const now = clock();
        let s = seen.get(self.id);
        if (s === undefined || now - s.last > WINDOW) { if (seen.size > 100) seen.clear(); seen.set(self.id, s = { begin: now, last: now, moves: {} }); }
        s.moves[move] = (s.moves[move] || 0) + 1;
        s.last = now;
        if (now - s.begin < WINDOW) return;
        seen.delete(self.id);
        ++lines;
        log(`[moves] ${self.name || self.instance} (${self.id}) in ${Math.round((now - s.begin) / 100) / 10} s: ${Object.entries(s.moves).map(([m, n]) => `${m} ${n}`).join(", ")}`);
    }

    // A blow that hurts lets the game take MY_W_STRAFE for the next move. The original takes it only for one that goes to the side itself: the
    // first question uses the mark of the blow up, the second one gives the move of the place and the range
    around(NEXT, (self, args, original) => {
        if (!self || self.isPlayer) return undefined;
        original();
        return original();
    });

    around(MOVE, (self, [target, move]) => {
        if (!self || !target || self.isPlayer) return undefined;
        const name = NAMES[move] || `move ${move}`;
        if (move !== TURN && move !== WAIT && move !== WAIT_LONGER && move !== WAIT_EXT) { count(self, target, name); return undefined; }
        const a = self.body, b = target.body;
        if (!a || !b) { count(self, target, name); return undefined; }
        const far = Math.hypot(self.x - target.x, self.z - target.z), reach = reachOf(self, a);
        // farther away the game stands and turns by itself
        if (reach <= 0 || far > (a.fightRange[0] + b.fightRange[0]) * CLOSE) { count(self, target, name); return undefined; }
        const back = far - depthOf(b) < reach * TOO_CLOSE;
        count(self, target, back ? "too close, back" : name);
        return back ? STEP_BACK : move === TURN ? STEP_TURN : STEP_WAIT;
    });
}

exports.createFightMoves = createFightMoves;
