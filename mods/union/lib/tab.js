// The tab "Union" in the window of the mods: a row of tabs with the plugins at the top, and under it only the chosen one: its switch, its
// state and its settings. The plugins that are not needed share one tab at the end.
"use strict";

const COLORS = { works: "#7CD67C", part: "#E8C95A", loaded: "#E8945A", failed: "#E86A5A", idle: "#A0A0A0", off: "#808080", unneeded: "#A0A0A0", old: "#E8945A", skipped: "#A0A0A0" };
const STATES = { works: "works", part: "works in part", loaded: "loaded, the game does not ask its hooks yet", failed: "not supported", idle: "loaded, changes nothing", off: "off", unneeded: "not needed", old: "needs a newer APK of the branch Onion", skipped: "not loaded: it did nothing in the last game. Off and on again tries it once more" };
const OTHERS = "Not needed", CHOSEN = "#FFFFFF";

// shorter names than the files have
const TITLES = {
    UNION_WISP_H: "Ognik", ZUTILITIES: "zUtilities", UNION_ADV_INVENTORY: "Inventory", UNION_XP_BAR: "XP Bar", SPLASHDAMAGE: "SplashDamage", FREEAIM: "FreeAim", SOUNDDIALOGFOCUS: "SoundFocus",
    UNIONPLUGIN_ACROBATICSWITCH_V3: "AcrobaticSwitch", HACKCHEST: "HackChest", UNION_QUICKLOOT: "QuickLoot", ZMARKITEMS: "zMarkItems", ZMISCUTILS: "zMiscUtils", ZTORCHCONTROL: "zTorchControl",
    MSAPISYNTHDIALOGS: "SynthDialogs", IMPROVEWEAPONDAMAGEASSIGNMENT: "WeaponDamage", ZNOFRIENDLYFIRE: "zNoFriendlyFire"
};

function titleOf(name) {
    const plain = name.toUpperCase().replace(/\.DLL$/, "");
    return TITLES[plain] || plain.replace(/^HEDIN_/, "").replace(/^UNION_?/, "").replace(/^PLUGIN_/, "") || plain;
}

/// `optionsOf(plugin)` are the settings of a plugin: [{id, section, key, kind, normal, value}], `change(id, value)` keeps one,
/// `extra(plugin)` draws what only this plugin has, `keep` {get(), set(name)} remembers the chosen tab
function createTab({ ui, plugins, message, isOff, setOff, optionsOf, change, extra = () => { }, keep }) {
    let changed = false;

    /// buttons side by side, a new row when there is no more room
    function row(tabs, chosen) {
        const font = ui.fontSize(), room = ui.width(), gap = font * 0.6;
        let used = 0, next = null;
        for (const t of tabs) {
            const label = t.name === chosen ? `[ ${t.title} ]` : t.title, wide = ui.textWidth(label) + font * 1.2;
            if (used > 0 && used + gap + wide <= room) { ui.sameLine(); used += gap + wide; } else used = wide;
            ui.withColor(t.name === chosen ? CHOSEN : t.color, () => { if (ui.button(`${label}##tab ${t.name}`, wide, font * 2)) next = t.name; });
        }
        return next;
    }

    function setting(o) {
        ui.withId(o.id, () => {
            const label = o.key, now = o.kind === "bool" ? Number(o.value) !== 0 : o.value;
            let next = now;
            if (o.kind === "bool") next = ui.checkbox(label, now);
            else {
                ui.setNextWidth(ui.fontSize() * 8);
                const typed = ui.inputText(label, String(now));
                if (typed !== String(now)) next = o.kind === "text" ? typed : typed.trim() === "" ? o.normal : Number(typed);
            }
            // kept also when it is what the plugin takes without a setting: Gothic.ini may have another value (New Balance: bToggleCraftMouse=0)
            if (next !== now && !Number.isNaN(next)) { change(o.id, next); changed = true; }
        });
    }

    function plugin(p) {
        const on = !isOff(p.name), state = on ? p.state : "off";
        if (ui.checkbox(p.name, on) !== on) changed = !setOff(p.name, on) || changed;
        ui.textColored(COLORS[state], STATES[state]);
        if (on && p.detail) ui.textWrapped(p.detail);
        if (!on) return;
        extra(p);
        const list = optionsOf(p);
        if (list.length > 0) { ui.spacing(); ui.text("Settings"); }
        for (const o of list) setting(o);
    }

    return () => {
        if (message()) ui.textWrapped(message());
        const all = plugins(), others = all.filter(p => p.state === "unneeded"), own = all.filter(p => p.state !== "unneeded");
        const tabs = own.map(p => ({ name: p.name, title: titleOf(p.name), color: COLORS[isOff(p.name) ? "off" : p.state] }));
        if (others.length > 0) tabs.push({ name: OTHERS, title: `${OTHERS} (${others.length})`, color: COLORS.unneeded });
        if (tabs.length === 0) return;

        const kept = keep.get(), chosen = tabs.some(t => t.name === kept) ? kept : tabs[0].name;
        const next = row(tabs, chosen);
        if (next !== null) keep.set(next);
        ui.separator();
        if (changed) ui.textColored("#E8C95A", "Reset the mod Union in the tab Mods to use the change.");
        if (chosen === OTHERS) for (const p of others) { plugin(p); ui.separator(); }
        else plugin(own.find(p => p.name === chosen));
    };
}

exports.createTab = createTab;
exports.titleOf = titleOf;
