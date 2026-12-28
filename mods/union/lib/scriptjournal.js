// The bestiary and the list of the bounties of The Chronicles of Myrtana 2.0. On the PC hooks of its scripts in oCMenu_Log and zCMenuItem* write them into
// the items of the menu. OpenGothic has no such objects: here the last step of the scripts (the text of an item, a line of a list) goes into variables
// of the scripts, and the game shows the lists as sections of its journal (rules.configure, journalTopics). The scripts still do the rest: what
// the hero knows, the order and the texts.
"use strict";

const NEEDS = ["BESTIARY_SETTOPICS", "BESTIARY_CLEARTMP", "BESTIARY_UPDATESELECTEDITEM", "BESTIARY_SELECTEDITEMID", "BESTIARYUNLOCKED",
    "BESTIARYITEMLISTNAME", "BESTIARYCONTENTVIEWER", "BESTIARYCONTENTVIEWERDETAILS", "BESTIARYCONTENTVIEWERIMAGE",
    "BOUNTYLOG_SETTOPICS", "BOUNTYLOG_CLEARTMP", "BOUNTYLOG_UPDATESELECTEDITEM", "BOUNTYLOG_SELECTEDITEMID", "BOUNTYLOGUNLOCKED",
    "BOUNTYLOGCONTENTVIEWER", "BOUNTYLOGCONTENTVIEWERIMAGE",
    "ZCMENUITEMLIST__DELETECONTENT", "ZCMENUITEMLIST__INSERTEND", "ZCMENUITEMTEXT_SETTEXT", "ZCMENUITEMTEXT_SETTOPLINE", "ZCMENUITEM_INSERTBACK",
    "NEWLINESTRING", "HLP_STRCMP", "CONCATSTRINGS"];

const TEXT = `
var string UNION_JOURNAL_BEASTS;
var string UNION_JOURNAL_BOUNTIES;
var string UNION_JOURNAL_DETAILS;
var string UNION_JOURNAL_TEXT;
var string UNION_JOURNAL_IMAGE;
func void zCMenuItemList__DeleteContent(var string menuName) {
};
func void zCMenuItemList__InsertEnd(var string title, var string content, var string menuName, var string contentViewerName) {
    if (Hlp_StrCmp(menuName, BestiaryItemListName)) { UNION_JOURNAL_BEASTS = ConcatStrings(ConcatStrings(UNION_JOURNAL_BEASTS, title), newlineString); }
    else { UNION_JOURNAL_BOUNTIES = ConcatStrings(ConcatStrings(UNION_JOURNAL_BOUNTIES, title), newlineString); };
};
func void zCMenuItemText_SetText(var string name, var string val) {
    if (Hlp_StrCmp(name, BestiaryContentViewerDetails)) { UNION_JOURNAL_DETAILS = val; };
    if (Hlp_StrCmp(name, BestiaryContentViewer)) { UNION_JOURNAL_TEXT = val; };
    if (Hlp_StrCmp(name, BountyLogContentViewer)) { UNION_JOURNAL_TEXT = val; };
};
func void zCMenuItemText_SetTopLine(var string name, var int line) {
};
func void zCMenuItem_InsertBack(var string name, var string tex) {
    if (Hlp_StrCmp(name, BestiaryContentViewerImage)) { UNION_JOURNAL_IMAGE = tex; };
    if (Hlp_StrCmp(name, BountyLogContentViewerImage)) { UNION_JOURNAL_IMAGE = tex; };
};
func void UNION_JOURNAL_LISTS() {
    UNION_JOURNAL_BEASTS = "";
    UNION_JOURNAL_BOUNTIES = "";
    if (bestiaryUnlocked) { Bestiary_SetTopics(); };
    if (bountyLogUnlocked) { BountyLog_SetTopics(); };
};
func void UNION_JOURNAL_TOPIC(var int bounty, var int at) {
    UNION_JOURNAL_DETAILS = "";
    UNION_JOURNAL_TEXT = "";
    UNION_JOURNAL_IMAGE = "";
    if (bounty) { bountyLog_SelectedItemId = at; BountyLog_UpdateSelectedItem(); }
    else { bestiary_SelectedItemId = at; Bestiary_UpdateSelectedItem(); };
};
func void UNION_JOURNAL_END() {
    Bestiary_ClearTmp();
    BountyLog_ClearTmp();
};`;

/// the text for the scripts that are being loaded, or nothing for another modification. `sc`: the Script of compiler.js
const journalScripts = sc => NEEDS.every(n => sc.find(n) !== null) && sc.find("UNION_JOURNAL_LISTS") === null ? [{ text: TEXT, merge: "hook", nativeWhile: true }] : [];

const LISTS = [
    { name: "MENU_ITEM_LIST_BESTIARY", title: "Bestiariusz", titles: "UNION_JOURNAL_BEASTS", unlocked: "BESTIARYUNLOCKED" },
    { name: "MENU_ITEM_LIST_BOUNTYLOG", title: "Zlecenia", titles: "UNION_JOURNAL_BOUNTIES", unlocked: "BOUNTYLOGUNLOCKED" }
];

/// `scripts`, `rules` of the game or null, `number(name)`: the value of a variable of the scripts
function createScriptJournal({ scripts, rules, number, log = () => { }, clock = () => Date.now() }) {
    let failed = false;
    const lines = name => (scripts.text(name, 0) || "").split("\n").slice(0, -1).map(t => t.trim());
    const topic = (bounty, name, at) => {
        scripts.call("UNION_JOURNAL_TOPIC", bounty, at);
        const entries = [scripts.text("UNION_JOURNAL_DETAILS", 0), scripts.text("UNION_JOURNAL_TEXT", 0)].map(t => (t || "").trim()).filter(t => t !== "");
        return { name, entries, image: scripts.text("UNION_JOURNAL_IMAGE", 0) || "" };
    };
    return {
        /// the journal is about to open: its lists as they are now
        opening() {
            if (failed || rules === null || scripts === null || scripts.symbol("UNION_JOURNAL_LISTS") === null) return false;
            const from = clock();
            let lists = [];
            try {
                scripts.call("UNION_JOURNAL_LISTS");
                try {
                    lists = LISTS.map((l, bounty) => ({ name: l.name, title: l.title, open: number(l.unlocked) !== 0, topics: lines(l.titles).map((t, i) => topic(bounty, t, i)) }));
                } finally { scripts.call("UNION_JOURNAL_END"); }
            } catch (e) {
                failed = true;
                log(`the bestiary cannot be read: ${e.message || e}`);
            }
            rules.configure({ journalTopics: lists });
            if (!failed) log(`[journal] ${lists.map(l => `${l.name}: ${l.open ? l.topics.length : "not known yet"}`).join(", ")}; ${clock() - from} ms`);
            return !failed;
        },
        /// another game: the scripts may be others
        newGame() { failed = false; }
    };
}

exports.journalScripts = journalScripts;
exports.createScriptJournal = createScriptJournal;
