// The functions that the plugins give to the scripts of the game (zCParser::DefineExternal). The scripts run in OpenGothic; when they call one
// that the game does not have, the function of the plugin runs in the memory of the plugins with the same arguments.
"use strict";

// zPAR_TYPE_*
const TYPE = { none: 0, float: 1, int: 2, text: 3, class: 4, func: 5, prototype: 6, instance: 7 };
// Functions that look deep into the models of the engine, which are not in the memory of the plugins: OpenGothic knows the answer itself
const plain = mds => String(mds).toUpperCase().replace(/\.MDS$/, "");
const INSTEAD = {
    MDL_HASOVERLAYMDS: (who, mds) => who !== null && (who.overlays || []).some(o => plain(o) === plain(mds)) ? 1 : 0,
    RX_SETDEATHCOUNTER: () => 0                          // how often the hero has died, for the statistics of the plugin
};
const MISSES = 2000;                                     // calls for nobody before a function is off
const MOST = 12;                                         // words of the arguments of DefineExternal that are read

/// `setText(ptr, text)` puts a text into a zSTRING that is there, `failed(plugin, name, why)` hears of a function that does not work,
/// `instead` are more functions that are not asked in the plugin (lib/statusbars.js, lib/worldvobs.js)
function createExternals({ instead = {}, union, parser, objects, symbols, textOf, setText, owner, failed, asScript = (name, fn) => fn(), log = () => { } }) {
    const all = new Map();                               // NAME -> {name, fn, result, types, plugin}
    const off = new Set(), missed = new Map();           // missed: NAME -> how often it was called for nobody
    let call = null;                                     // the call that runs now: {args, touched, result}

    const toFloat = new DataView(new ArrayBuffer(4));
    const floatOf = v => { toFloat.setUint32(0, v >>> 0); return toFloat.getFloat32(0); };

    /// a character or a thing of the scripts in the memory of the plugins
    function object(v) {
        if (v === null || typeof v !== "object") return 0;
        if (v.instance === undefined || v.valid === false) return 0;
        if (typeof v.count === "number") {
            // whether it is worn (ITEM_ACTIVE) is in the object, before the call and after it: a function that changes it says that the thing of the
            // hero is worn now, or not any more (lib/worn.js)
            const worn = objects.settings && objects.settings.worn, ptr = objects.itemObject(worn ? { ...v, equipped: worn.isWorn(v.instance) } : v, "scripts");
            if (worn) call.things.set(ptr, { instance: v.instance, active: objects.isActive(ptr) });
            return ptr;
        }
        const ptr = objects.paint(v, true);
        call.touched.add(ptr);
        objects.later(ptr);
        return ptr;
    }

    function define() {
        // (parser, name, function, type of the result, types of the arguments..., 0)
        union.define(parser.defineExternal, { args: MOST, cdecl: true }, (self, name, fn, result, ...rest) => {
            const text = textOf(name).toUpperCase(), end = rest.indexOf(TYPE.none);
            if (text !== "") all.set(text, { name: text, fn, result, types: end < 0 ? rest : rest.slice(0, end), plugin: owner(), used: 0 });
            return 0;
        });
        // the last argument is taken first
        const take = () => call !== null && call.args.length > 0 ? call.args.pop() : null;
        const number = v => typeof v === "number" ? v : 0;
        union.define(parser.takeInt, { args: 1 }, (self, at) => { union.u32(at, number(take()) >>> 0); return 0; });
        union.define(parser.takeFloat, { args: 1 }, (self, at) => { union.f32(at, number(take())); return 0; });
        union.define(parser.takeText, { args: 1 }, (self, at) => { const v = take(); setText(at, typeof v === "string" ? v : ""); return 0; });
        union.define(parser.takeInstance, {}, () => object(take()));
        if (parser.takeInstanceIndex) union.define(parser.takeInstanceIndex, { args: 1 }, (self, at) => {
            const v = take();
            union.u32(at, v !== null && typeof v === "object" && v.instanceId !== undefined ? v.instanceId : 0xFFFFFFFF);
            return object(v);
        });
        const give = fn => (self, v) => { if (call !== null) call.result = fn(v); return 0; };
        union.define(parser.giveInt, { args: 1 }, give(v => v | 0));
        union.define(parser.giveFloat, { args: 1 }, give(floatOf));
        union.define(parser.giveInstance, { args: 1 }, give(v => objects.character(v) || null));
        union.define(parser.giveText, { args: 1 }, give(textOf));
    }

    /// undefined: the plugin cannot answer
    function run(name, args) {
        const e = all.get(name);
        if (e === undefined || off.has(name)) return undefined;
        const own = instead[name] || INSTEAD[name];
        if (own !== undefined) {
            const answer = own(...args);
            if (answer !== undefined) { ++e.used; return answer; }           // undefined: it does not know, the plugin is asked
        }
        const before = call;
        call = { args: args.slice(), touched: new Set(), things: new Map(), result: undefined };
        try {
            symbols.pull();
            asScript(name, () => union.call(e.fn, 0));
            symbols.push();
            for (const ptr of call.touched) objects.collectOf(ptr);
            for (const [ptr, t] of call.things) if (objects.isActive(ptr) !== t.active) objects.settings.worn.mark(t.instance, !t.active);
            ++e.used;
            if (call.result !== undefined) return call.result;
            // a function without SetReturn: what it gives back itself is not the value of the script
            return e.result === TYPE.none ? 0 : e.result === TYPE.text ? "" : e.result === TYPE.instance ? null : 0;
        } catch (err) {
            // a function that wants a character and got nobody (the scripts give SELF while a game is made and he is not there yet): it is this
            // call that cannot be answered, the function works the next time (New Balance: Ext_PutInSlot, off for the whole game after a savegame)
            const nobody = objects.hasHero && !objects.hasHero() || args.some((a, i) => a === null || e.types[i] === TYPE.instance && (typeof a !== "object" || a.valid === false));
            if (nobody && (missed.get(name) || 0) < MISSES) {
                if (!missed.has(name)) log(`${name} was called for nobody: ${err.message}`);
                missed.set(name, (missed.get(name) || 0) + 1);
                symbols.restore();
                return undefined;
            }
            off.add(name);
            symbols.restore();
            failed(e.plugin, name, err.message);
            return undefined;
        } finally {
            call = before;
        }
    }

    return { define, run, list: () => [...all.values()], used: plugin => [...all.values()].filter(e => e.plugin === plugin && e.used > 0).length, count: plugin => [...all.values()].filter(e => e.plugin === plugin && !off.has(e.name)).length };
}

exports.createExternals = createExternals;
