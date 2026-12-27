// Log_AddEntry of the scripts, changed by a plugin (New Balance): the topic that gets a new entry goes to the begin of the journal. The game
// has this as a rule (rules.configure, newTopicFirst), so the hook itself has nothing to do.
"use strict";

/// `address` of the function of the engine, undefined: not known. true when the rule has been given to the game
function followJournal({ union, address, rules, log = () => { } }) {
    if (address === undefined || !rules || !union.isPatched(address, 5)) return false;
    rules.configure({ newTopicFirst: true });
    log("the hook of Log_AddEntry: a topic with a new entry goes to the begin of the journal");
    return true;
}

exports.followJournal = followJournal;
