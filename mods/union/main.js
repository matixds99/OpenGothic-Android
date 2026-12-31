// Union begins here. In The Chronicles of Myrtana the game itself does all that their scripts need, and two that do the same would be too much
// (a hook that runs twice, a character that is moved twice): nothing of this module runs there. Every other game gets index.js.
"use strict";

if (/^(thechroniclesofmyrtana|archolos)/.test(GothicJS.modification || ""))
    console.log("The Chronicles of Myrtana are played without the module Union");
else
    require("./index.js");
