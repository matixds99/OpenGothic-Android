// The journal.
// Log_AddEntry of the scripts, changed by a plugin (New Balance): the topic that gets a new entry goes to the begin of the journal. The game
// has this as a rule (rules.configure, newTopicFirst), so the hook itself has nothing to do.
"use strict";

// The original knows the lists of the journal by their names in MENU.DAT (oCMenu_Log::SetLogTopics), and does not look at their USERSTRING.
// A mod may have other texts there: with them the finished missions and the bestiary of New Balance have changed places
const LISTS = {
    MENU_ITEM_LIST_MISSIONS_ACT: "CURRENTMISSIONS", MENU_ITEM_LIST_MISSIONS_OLD: "OLDMISSIONS",
    MENU_ITEM_LIST_MISSIONS_FAILED: "FAILEDMISSIONS", MENU_ITEM_LIST_LOG: "LOG"
};

/// Each list shows what it shows in the original; `on` false: the game goes by the USERSTRING again
function nameLists(rules, on = true) {
    if (rules) rules.configure({ journalLists: on ? LISTS : {} });
}

/// `address` of the function of the engine, undefined: not known. true when the rule has been given to the game
function followJournal({ union, address, rules, log = () => { } }) {
    if (address === undefined || !rules || !union.isPatched(address, 5)) return false;
    rules.configure({ newTopicFirst: true });
    log("the hook of Log_AddEntry: a topic with a new entry goes to the begin of the journal");
    return true;
}

exports.nameLists = nameLists;
exports.followJournal = followJournal;
