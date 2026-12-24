// Union: loads the plugins (DLL) of System/Autorun and gives what they change to the game. See docs/UNION.md.
"use strict";

const engines = require("./lib/engines.js");
const { createRuntime } = require("./lib/runtime.js");

const engine = engines[GothicJS.game];
let runtime = null, message = "", plugins = [];

const isOff = name => storage.get("off", []).includes(name);

function setOff(name, off) {
    const list = storage.get("off", []).filter(n => n !== name);
    if (off) list.push(name);
    storage.set("off", list);
    storage.save();
}

const hex = v => "0x" + v.toString(16).toUpperCase();

function start() {
    runtime = null;
    message = "";
    if (typeof union === "undefined") { message = "This build of the game has no Union: build the APK from the branch Onion. New Balance has an engine of its own, without Union."; return; }
    plugins = union.list().map(p => ({ ...p, state: "off", detail: "" }));
    if (plugins.length === 0) { message = "No plugins in System/Autorun or in the VDF files."; return; }
    try {
        if (!union.open()) {
            message = GothicJS.game === "G1" ? "GothicMod.exe is missing in the System folder." : "Gothic2.exe is missing in the System folder.";
            return;
        }
        const r = createRuntime({ union, engine, log: t => console.warn(t) });
        if (!r.matches()) { message = "This version of the program of the game is not the one that the plugins are made for."; return; }
        r.define();
        runtime = r;
    } catch (e) {
        message = e.message;
        return;
    }
    for (const p of plugins) {
        if (isOff(p.name)) continue;
        try {
            const { patches } = union.load(p.name);
            const works = patches.filter(runtime.isServed);
            p.state = patches.length === 0 ? "idle" : works.length === patches.length ? "works" : works.length > 0 ? "part" : "loaded";
            p.detail = `${works.length}/${patches.length} hooks` + (works.length < patches.length
                ? ", missing: " + patches.filter(x => !runtime.isServed(x)).slice(0, 8).map(x => hex(x[0])).join(" ") : "");
        } catch (e) {
            p.state = "failed";
            p.detail = e.message;
        }
    }
}

function report() {
    if (message) console.log(message);
    for (const p of plugins) console.log(`${p.name}: ${p.state}${p.detail ? " (" + p.detail + ")" : ""}`);
}

start();
report();

// a hit with a weapon: the plugins may change how much of the strength and of the dexterity is added
events.on("combat:attributes", e => {
    if (runtime === null) return;
    const bonus = runtime.attributeBonus(e);
    if (bonus !== null) e.bonus = bonus;
});

console.registerCommand("union", () => report(), "the plugins of Union and what works of them");

if (typeof ui !== "undefined") {
    const colors = { works: "#7CD67C", part: "#E8C95A", loaded: "#E8945A", failed: "#E86A5A", idle: "#A0A0A0", off: "#808080" };
    const names = { works: "works", part: "works in part", loaded: "loaded, its hooks are not used yet", failed: "not supported", idle: "loaded, changes nothing", off: "off" };
    let changed = false;
    ui.tab("Union", () => {
        if (message) ui.textWrapped(message);
        for (const p of plugins) {
            const on = !isOff(p.name);
            if (ui.checkbox(p.name, on) !== on) { setOff(p.name, on); changed = true; }
            ui.textColored(colors[p.state], names[p.state]);
            if (p.detail) ui.textWrapped(p.detail);
            ui.separator();
        }
        if (changed) ui.textWrapped("Reset the mod Union in the tab Mods to use the change.");
    });
}
