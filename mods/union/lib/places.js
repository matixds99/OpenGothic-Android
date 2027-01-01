// places.wrap of the game holds one function of the mod for a place. The hooks of the plugins (lib/hooks.js) come and go with their code, and the
// mod has something of its own to say at a few places: both go into one function here.
"use strict";

/// given by a function of `first`: the game does its work without the hooks
const PLAIN = Symbol("the game alone");

/// `places`: the object of the game, null in an older APK. `told(name, self, args, ms)`: how long a place took (lib/slowlog.js)
function createPlaces(places, { told = null, clock = () => Date.now() } = {}) {
    let names = null;
    const hooks = new Map(), own = new Map(), first = new Map(), around = new Map(), early = new Map();
    const able = places !== null && typeof places.wrap === "function";
    function has(name) {
        if (!able) return false;
        if (names === null) names = new Set(typeof places.list === "function" ? places.list().map(p => String(p.name).toLowerCase()) : []);
        return names.has(name.toLowerCase());
    }
    function put(name) {
        const key = name.toLowerCase(), h = hooks.get(key), o = own.get(key), rule = first.get(key), e = early.get(key), a = around.get(key);
        // the one of `before` is asked before the one of `first`
        const f = e === undefined ? rule : rule === undefined ? e : (self, args) => { const r = e(self, args); return r === undefined ? rule(self, args) : r; };
        if (o === undefined && f === undefined && a === undefined) { places.wrap(name, h === undefined ? null : h); return true; }
        const work = (self, args, engine) => {
            // the numbers that a hook has changed are the ones of the next
            const changed = values => Array.isArray(values) ? args.map((x, i) => typeof x === "object" || values[i] === undefined ? x : values[i]) : args;
            let done = false, result;
            const original = a === undefined ? engine : values => {
                if (done) return result;                      // once, as the one of the game
                done = true;
                const v = changed(values), r = a(self, v, engine);
                return result = r === undefined ? engine(v) : r;
            };
            const game = () => a === undefined ? undefined : original();
            const before = f === undefined ? undefined : f(self, args);
            if (before === PLAIN) return game();
            if (before !== undefined) return before;
            if (h !== undefined) {
                // the original of a hook is the game as the mod makes it
                const r = h(self, args, o === undefined ? original : values => { const v = o(self, args); return v === undefined ? original(values) : v; });
                if (r !== undefined) return r;
            }
            const mine = o === undefined ? undefined : o(self, args);
            return mine === undefined ? game() : mine;
        };
        places.wrap(name, told === null ? work : (self, args, engine) => {
            const begin = clock(), r = work(self, args, engine);
            told(name, self, args, clock() - begin);
            return r;
        });
        return true;
    }
    const into = map => (name, fn) => {
        if (!has(name)) return false;
        if (fn === null) map.delete(name.toLowerCase()); else map.set(name.toLowerCase(), fn);
        return put(name);
    };
    return {
        /// the hooks of the plugins: fn(self, args, original), null takes them away. false when the game does not have the place
        hook: into(hooks),
        /// what the game does there, under the hooks: fn(self, args) gives the result, undefined for the game itself
        own: into(own),
        /// before the hooks: fn(self, args), undefined goes on, PLAIN: the game does it, the hooks are not asked
        first: into(first),
        /// the same, asked before the one of `first`: for a rule that stays while the one of `first` comes and goes
        before: into(early),
        /// under everything else, next to the game: fn(self, args, original), undefined for the game itself. original([values]) changes the numbers
        around: into(around)
    };
}

exports.createPlaces = createPlaces;
exports.PLAIN = PLAIN;
