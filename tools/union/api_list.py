#!/usr/bin/env python3
"""What the plugins of Union need from the engine of the original game: the functions that they call, the places that they hook and
the fields of the objects that they read or write. The more plugins need a thing, the sooner it is worth doing.

    pip install pefile capstone
    git clone https://github.com/gothicuef/gothic-api        (the names, the addresses and the layouts of the classes, BSD 3-Clause)
    python3 -I tools/union/api_list.py <gothic-api> <folder with the DLL files> <out folder> [mods/union/lib [Gothic2.exe [GothicMod.exe]]]

It writes union_api.csv (everything) and UNION_API.md (the top of it). With the program of the game it also tells which functions could
run as they are in the program ("own code"), when the objects are in the memory of the plugins: they call no virtual function and
nothing of Windows, also in the functions that they call.

Nothing of a plugin is run, the code is only read. How sure the result is:
- functions: exact. "calls" is the number of the places in the code of the plugin that call it. The wrappers that the compiler
  has put in only for a table of virtual functions are not counted.
- hooks: the names that the core of Union gets and the addresses of functions that a plugin has without calling them. "place" is an
  address inside of a function, only for the small plugins (in a big one such a number is mostly only a number).
- fields: found by following the registers from a call to the next, so a part of them is missing and a few may be wrong.
"""
import bisect, collections, csv, glob, os, re, struct, sys
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from capstone.x86 import X86_OP_IMM, X86_OP_MEM, X86_OP_REG

GAMES = {"G1": "Gothic_I_Classic", "G2": "Gothic_II_Addon"}
CODE  = {"G1": (0x401000, 0x7D0000), "G2": (0x401000, 0x82E000)}
END   = {"G1": 0x8DE000, "G2": 0xAD0000}
SIZES = {"int": 4, "float": 4, "zREAL": 4, "zBOOL": 4, "short": 2, "char": 1}


class Game:
    """The names and the layouts of one program."""
    def __init__(self, key, root):
        self.key, self.names, self.sigs, self.data = key, {}, {}, {}
        for line in open(os.path.join(root, "ZenGin", GAMES[key], "Names.txt"), encoding="latin1"):
            m = re.match(r"0x([0-9A-Fa-f]{8})\s+(.*\S)", line)
            if not m:
                continue
            a, sig = int(m.group(1), 16), m.group(2)
            self.names.setdefault(a, short(sig))
            self.sigs.setdefault(a, sig)
        lo, hi = CODE[key]
        self.starts = sorted(a for a in self.names if lo <= a < hi and "(" in self.sigs[a])
        self.funcs  = set(self.starts)
        self.byname = {}
        for a in self.starts:
            self.byname.setdefault(self.names[a], a)
        self.classes = {}
        for f in glob.glob(os.path.join(root, "ZenGin", GAMES[key], "API", "*.h")):
            self.header(open(f, encoding="latin1").read())
        self.flat = {}

    def header(self, text):
        stack = []          # (name, depth)
        depth = 0
        for line in text.split("\n"):
            code = line.split("//")[0]
            m = re.match(r"\s*(?:class|struct)\s+(\w+)\s*(?::\s*(?:public\s+)?([\w:]+)[^{]*)?\{", code)
            if m:
                name = m.group(1)
                self.classes[name] = (m.group(2), [])
                stack.append((name, depth))
            f = re.match(r"\s*(.*?)([\w]+)\s*((?:\[[^\]]*\])*)\s*;\s*//\s*sizeof ([0-9A-F]+)h\s+offset ([0-9A-F]+)h", line)
            if f and stack:
                self.classes[stack[-1][0]][1].append((int(f.group(5), 16), int(f.group(4), 16), f.group(2), f.group(1).strip()))
            depth += code.count("{") - code.count("}")
            while stack and depth <= stack[-1][1]:
                stack.pop()

    def layout(self, cls):
        if cls in self.flat:
            return self.flat[cls]
        self.flat[cls] = []
        ret = []
        if cls in self.classes:
            base, own = self.classes[cls]
            if base:
                ret += self.layout(base)
            ret += [(o, s, cls, n, t) for o, s, n, t in own]
        self.flat[cls] = sorted(ret)
        return self.flat[cls]

    def bases(self, cls):
        ret = []
        while cls in self.classes and cls not in ret:
            ret.append(cls)
            cls = self.classes[cls][0]
        return ret

    def field(self, cls, off):
        """(owner, name, type of the pointer in it or None) of the field at the offset."""
        for o, s, owner, name, typ in self.layout(cls):
            if o <= off < o+s:
                t = typ.rstrip("* ")
                if typ.endswith("*") and t.split(" ")[-1] in self.classes and s == 4:
                    return owner, name, t.split(" ")[-1]
                if t in self.classes and self.layout(t) and off >= o and not typ.endswith("*"):
                    inner = self.field(t, off-o)
                    if inner:
                        return owner, name+"."+inner[1], inner[2]
                return owner, name, None
        return None

    def owner(self, a):
        """The function that the address is in, with the distance."""
        i = bisect.bisect_right(self.starts, a)-1
        return (self.names[self.starts[i]], a-self.starts[i]) if i >= 0 else ("?", 0)


def short(sig):
    s = re.sub(r"^(public|protected|private): ", "", sig)
    if "(" not in s:
        return re.split(r"[ *&]", s)[-1] if "vftable" not in s and "`" not in s else s.replace("const ", "")
    head = s[:s.index("(")] if "operator()" not in s else s[:s.index("operator()")+10]
    m = re.search(r"((?:[\w~<>, *]+::)*(?:operator.*|~?\w+))$", head.replace("class ", "").replace("struct ", ""))
    return (m.group(1) if m else head).split("__thiscall ")[-1].split("__cdecl ")[-1].split("__fastcall ")[-1].split("__stdcall ")[-1].strip()


def klass(t):
    m = re.match(r"(?:static |virtual )*(?:const )?(?:class|struct) (\w+)(?: const)? ?[*&]$", t.strip())
    return m.group(1) if m else None


def signature(sig):
    """(class of this or None, type of the pointer that it returns or None, [types of the pointers in the arguments])"""
    s = re.sub(r"^(public|protected|private): ", "", sig)
    this = None
    m = re.match(r"(.*?)(?:__thiscall|__fastcall) (\w+)::", s)
    if m and "static " not in m.group(1):
        this = m.group(2)
    ret = klass(re.split(r"\s*(?:__thiscall|__cdecl|__fastcall|__stdcall)", s)[0])
    args = s[s.index("(")+1:s.rindex(")")] if "(" in s else ""
    out, d, cur = [], 0, ""
    for c in args:
        d += c in "<(" ; d -= c in ">)"
        if c == "," and d == 0:
            out.append(cur); cur = ""
        else:
            cur += c
    if cur and cur != "void":
        out.append(cur)
    return this, ret, [klass(a.strip()) for a in out]


class Plugin:
    def __init__(self, path, games):
        self.name = re.sub(r"\.dll$", "", os.path.basename(path), flags=re.I)
        self.pe   = pefile.PE(path)
        self.base = self.pe.OPTIONAL_HEADER.ImageBase
        self.img  = bytes(self.pe.get_memory_mapped_image())
        self.games = games
        self.iat = {i.address: (i.name or b"#%d" % i.ordinal).decode() for d in getattr(self.pe, "DIRECTORY_ENTRY_IMPORT", []) for i in d.imports}
        self.calls  = {g: collections.Counter() for g in games}
        self.hooks  = {g: collections.Counter() for g in games}
        self.patches = {g: collections.Counter() for g in games}
        self.fields = {g: collections.Counter() for g in games}
        self.writes = {g: collections.Counter() for g in games}
        self.globals = {g: collections.Counter() for g in games}
        self.size = 0
        self.analyse()

    def text(self, va):
        r = va-self.base
        if not 0 < r < len(self.img):
            return None
        e = self.img.find(b"\0", r, r+300)
        s = self.img[r:e]
        return s.decode("latin1") if e > r and all(32 <= c < 127 for c in s) else None

    def disassemble(self):
        """[(begin, end)] of the functions. The code is read again when it is needed: all the instructions of a big one take gigabytes."""
        md = Cs(CS_ARCH_X86, CS_MODE_32)
        spans, targets = [], set()
        for s in self.pe.sections:
            if not s.Characteristics & 0x20000000:
                continue
            a, end, start = s.VirtualAddress, s.VirtualAddress+min(s.Misc_VirtualSize, s.SizeOfRawData), None
            while a < end:
                before = a
                for at, size, m, o in md.disasm_lite(self.img[a:min(end, a+0x10000)], self.base+a):
                    a = at-self.base+size
                    if m == "int3":
                        if start is not None:
                            spans.append((start, at)); start = None
                        continue
                    if start is None:
                        start = at
                    self.size += 1
                    if m == "call" and o.startswith("0x"):
                        targets.add(int(o, 16))
                if a == before:                            # data between the functions
                    a += 1
                # an instruction that the end of the piece cuts is read whole with the next piece
            if start is not None:
                spans.append((start, self.base+end))
        # without padding between them (release builds of small plugins): a begin is also where a call goes
        targets = sorted(targets)
        ret = []
        for a, b in spans:
            cut = [a]+targets[bisect.bisect_right(targets, a):bisect.bisect_left(targets, b)]+[b]
            ret.extend(zip(cut, cut[1:]))
        return ret

    def code(self, span):
        md = Cs(CS_ARCH_X86, CS_MODE_32)
        md.detail = True
        return [i for i in md.disasm(self.img[span[0]-self.base:span[1]-self.base], span[0])]

    def version(self, votes):
        return max(votes, key=votes.get) if votes and max(votes.values()) > 0 else None

    def analyse(self):
        funcs = self.disassemble()
        G = self.games
        # 1. the wrappers of the SDK: a small function with the address of one function of the engine
        wrap, vote, jumps = {}, {}, collections.defaultdict(list)
        for span in funcs:
            f, c = self.code(span), []
            for i in f:
                if i.mnemonic in ("call", "jmp") and i.operands[0].type == X86_OP_IMM: jumps[span[0]].append(i.operands[0].imm)
                for o in i.operands:
                    v = o.imm if o.type == X86_OP_IMM else o.mem.disp if o.type == X86_OP_MEM and o.mem.base == 0 and o.mem.index == 0 else None
                    if v is not None and 0x401000 <= (v & 0xffffffff) < 0xAD0000 and not self.base <= v < self.base+len(self.img):
                        c.append((i, v & 0xffffffff, o.type == X86_OP_MEM))
            vote[span[0]] = {g: sum(1 for _, v, _ in c if v in G[g].funcs or v in G[g].names) for g in G}
            fn = [v for _, v, m in c if not m and any(v in G[g].funcs for g in G)]
            goes = {i.reg_name(i.operands[0].reg) for i in f if i.mnemonic in ("call", "jmp") and i.operands[0].type == X86_OP_REG}
            into = any(i.mnemonic == "mov" and v == fn[0] and i.operands[0].type == X86_OP_REG and i.reg_name(i.operands[0].reg) in goes for i, v, _ in c) if fn else False
            if len(fn) == 1 and into and len(f) < 60 and not any(i.mnemonic == "call" and i.operands[0].type == X86_OP_IMM for i in f):
                wrap[span[0]] = fn[0]
        # the program that a function is made for: its own addresses, those of the wrappers that it calls, then its neighbours
        order = [span[0] for span in funcs]
        for a, to in jumps.items():
            for t in to:
                if t in wrap:
                    for g in G:
                        vote[a][g] += wrap[t] in G[g].funcs
        ver = {}
        for n, a in enumerate(order):
            v = dict(vote[a])
            top = sorted(v.values(), reverse=True)
            if top[0] == 0 or (len(top) > 1 and top[0] == top[1]):
                for m in range(max(0, n-12), min(len(order), n+13)):
                    for g in G:
                        v[g] += vote[order[m]][g]/(4+abs(m-n))
            if not top[0] and sum(v.values()) == 0:
                continue
            ver[a] = self.version(v)
        # 2. the calls, the fields, the hooks
        for span in funcs:
            f = self.code(span)
            if span[0] in ver:
                self.follow(f, G[ver[span[0]]], ver[span[0]], wrap, span[0] in wrap)
                self.named(f, ver[span[0]])

    def named(self, f, ver):
        """Union 1.0: a hook is given to the core by its name, "&oCNpc::OnDamage"."""
        for i in f:
            if i.mnemonic in ("push", "mov") and i.operands and i.operands[-1].type == X86_OP_IMM:
                t = self.text(i.operands[-1].imm)
                if t and re.match(r"^&\w+::~?\w+$", t) and t[1:] in self.games[ver].byname:
                    self.hooks[ver][self.games[ver].byname[t[1:]]] += 1

    def follow(self, f, game, g, wrap, is_wrapper):
        nxt = [0]
        types, acc, copies = collections.defaultdict(set), [], []   # value -> classes; (value, offset, write); (value, value, offset)

        def new(t=None):
            nxt[0] += 1
            if t:
                types[nxt[0]].add(t)
            return nxt[0]
        reg, slot, push = {}, {}, []
        loaded, called = [], set()
        R = lambda i, o: i.reg_name(o.reg)
        lo, hi = CODE[g]
        for i in f:
            ops = i.operands
            m = i.mnemonic
            target = None
            for o in ops:                                  # the addresses of the program in the code
                v = None
                if o.type == X86_OP_IMM: v = o.imm & 0xffffffff
                elif o.type == X86_OP_MEM and not o.mem.base and not o.mem.index: v = o.mem.disp & 0xffffffff
                if v is None or not lo <= v < END[g] or self.base <= v < self.base+len(self.img):
                    continue
                if v in game.funcs and o.type == X86_OP_IMM:
                    if is_wrapper:
                        pass
                    elif m == "mov" and ops[0].type == X86_OP_REG:
                        reg["@"+R(i, ops[0])] = v          # a call when the register is called, otherwise it is given to somebody
                        loaded.append(v)
                    elif m in ("cmp", "test", "add", "sub", "and", "or"):
                        pass
                    else:
                        self.hooks[g][v] += 1
                elif v < hi and o.type == X86_OP_IMM and (v & 3 or v % 0x1000) and len(self.img) < 0x40000 and game.owner(v)[1] < 0x3000:
                    self.patches[g][v] += 1                # only small plugins change the code by hand, a number of a big one is a number
                elif v >= hi and v in game.names and not is_wrapper:
                    self.globals[g][v] += 1
            for o in ops:                                  # the fields
                if o.type == X86_OP_MEM and o.mem.base and i.reg_name(o.mem.base) not in ("ebp", "esp") and o.mem.disp >= 0 and m != "lea":
                    b = reg.get(i.reg_name(o.mem.base))
                    if b:
                        acc.append((b, o.mem.disp, o is ops[0] and m.startswith(("mov", "fst", "fist", "add", "sub", "or", "and", "inc", "dec", "xor"))))
            if m == "call":
                o = ops[0]
                if o.type == X86_OP_IMM and o.imm in wrap:
                    target = wrap[o.imm]
                    if target in game.funcs and not is_wrapper:
                        self.calls[g][target] += 1
                elif o.type == X86_OP_REG:
                    target = reg.get("@"+R(i, o))
                    if target in game.funcs and not is_wrapper:
                        self.calls[g][target] += 1
                        called.add(target)
                ret = None
                if target in game.funcs:
                    this, ret, args = signature(game.sigs[target])
                    if this and reg.get("ecx"):
                        types[reg["ecx"]].add(this)
                    for k, t in enumerate(args):
                        if t and k < len(push) and push[-1-k]:
                            types[push[-1-k]].add(t)
                push = []
                for r in ("ecx", "edx", "@eax", "@ecx", "@edx"): reg.pop(r, None)
                reg["eax"] = new(ret)
                continue
            if m == "push":
                push.append(reg.get(R(i, ops[0])) if ops and ops[0].type == X86_OP_REG else None)
                continue
            if m == "pop" and ops[0].type == X86_OP_REG:
                reg[R(i, ops[0])] = new(); continue
            if m == "mov" and len(ops) == 2:
                d, s = ops
                val = None
                if s.type == X86_OP_REG:
                    val = reg.get(R(i, s))
                    if val is None: val = reg[R(i, s)] = new()
                elif s.type == X86_OP_MEM:
                    b = i.reg_name(s.mem.base) if s.mem.base else None
                    if b in ("ebp", "esp") and not s.mem.index:
                        val = slot.get((b, s.mem.disp))
                        if val is None: val = slot[(b, s.mem.disp)] = new()
                    elif b is None and not s.mem.index:
                        a = s.mem.disp & 0xffffffff
                        val = new(klass(re.sub(r"(\*|&) \S+$", r"\1", re.sub(r"^(public|protected|private): ", "", game.sigs.get(a, "")))))
                    else:
                        val = new()
                        if b and reg.get(b) and not s.mem.index: copies.append((reg[b], s.mem.disp, val))
                else:
                    val = new()
                if d.type == X86_OP_REG:
                    keep = reg.get("@"+R(i, d)) if s.type == X86_OP_IMM else None
                    reg[R(i, d)] = val
                    if keep is None: reg.pop("@"+R(i, d), None)
                elif d.type == X86_OP_MEM and d.mem.base and i.reg_name(d.mem.base) in ("ebp", "esp") and not d.mem.index:
                    slot[(i.reg_name(d.mem.base), d.mem.disp)] = val
                continue
            if ops and ops[0].type == X86_OP_REG and m not in ("cmp", "test"):
                r = R(i, ops[0]); reg[r] = new(); reg.pop("@"+r, None)
        if is_wrapper:
            return
        for v in loaded:
            if v not in called:
                self.hooks[g][v] += 1

        def best(ts):                                      # the class that knows the most: oCNpc for {zCVob, oCNpc}
            ts = [t for t in ts if t in game.classes]
            ts.sort(key=lambda t: -len(game.bases(t)))
            return ts[0] if ts and all(t in game.bases(ts[0]) for t in ts) else None
        for _ in range(4):
            for b, off, v in copies:
                t = best(types.get(b, ()))
                x = game.field(t, off) if t else None
                if x and x[2]: types[v].add(x[2])
        for b, off, w in acc:
            t = best(types.get(b, ()))
            x = game.field(t, off) if t and off else None
            if x:
                key = x[0]+"::"+x[1]
                self.fields[g][key] += 1
                if w: self.writes[g][key] += 1


def supported(path, games=None):
    """What the mod "union" answers or runs: {game: (addresses, ranges, fields)}"""
    ret = {g: (set(), [], set()) for g in GAMES}
    f = os.path.join(path or "", "engines.js")
    if not path or not os.path.isfile(f):
        return ret
    text = open(f, encoding="utf-8").read()
    for g in GAMES:
        part = text[text.index("exports."+g):]
        part = part[:part.index("\n};")]
        r = re.search(r"ranges:\s*\[((?:\[[^\]]*\],?\s*)+)\]", part)
        ret[g][0].update(int(x, 16) for x in re.findall(r"0x([0-9A-Fa-f]{6})\b", part))
        if r: ret[g][1].extend((int(a, 16), int(b, 16)) for a, b in re.findall(r"\[0x(\w+), 0x(\w+)\]", r.group(1)))
        if not games: continue
        for block, cls in (("npc", "oCNpc"), ("item", "oCItem"), ("view", "zCView")):
            m = re.search(r"\n    %s: \{(.*?)(functions:|\})" % block, part, re.S)
            for name, v in re.findall(r"(\w+): 0x([0-9A-Fa-f]{2,3})\b", m.group(1)) if m else ():
                x = games[g].field(cls, int(v, 16)) if name not in ("size", "onDamageSlot") else None
                if x: ret[g][2].add(x[0]+"::"+x[1])
    return ret


class Program:
    """The code of the original program: can a function run on its own?"""
    LIMIT = 60

    def __init__(self, path, game, ready):
        self.pe = pefile.PE(path, fast_load=True)
        self.base, self.img = self.pe.OPTIONAL_HEADER.ImageBase, bytes(self.pe.get_memory_mapped_image())
        self.game, self.ready, self.seen = game, ready, {}
        self.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def body(self, a):
        """(the functions that it calls, does it leave the program)"""
        if a in self.seen:
            return self.seen[a]
        i = bisect.bisect_right(self.game.starts, a)
        end = min(self.game.starts[i] if i < len(self.game.starts) else a+0x4000, a+0x4000)
        out, bad, todo, done = set(), False, [a], set()
        while todo and not bad:
            at = todo.pop()
            if at in done:
                continue
            for p, size, m, o in self.md.disasm_lite(self.img[at-self.base:end-self.base], at):
                if p in done:
                    break
                done.add(p)
                if m == "call" or m[0] == "j":
                    if not o.startswith("0x"):
                        bad = True; break
                    t = int(o, 16)
                    if a <= t < end:
                        todo.append(t)
                    else:
                        out.add(t)
                    if m == "jmp": break
                elif m.startswith("ret"):
                    break
        self.seen[a] = (out, bad)
        return self.seen[a]

    def own(self, a):
        todo, seen = [a], set()
        while todo:
            f = todo.pop()
            if f in seen or f in self.ready[0] or any(x <= f < y for x, y in self.ready[1]):
                continue
            seen.add(f)
            if len(seen) > self.LIMIT or not CODE[self.game.key][0] <= f < CODE[self.game.key][1]:
                return False
            calls, bad = self.body(f)
            if bad:
                return False
            todo.extend(calls)
        return True


def main():
    root, dlls, out = sys.argv[1:4]
    games = {g: Game(g, root) for g in GAMES}
    ready = supported(sys.argv[4] if len(sys.argv) > 4 else None, games)
    programs = {g: Program(sys.argv[n], games[g], ready[g]) for g, n in (("G2", 5), ("G1", 6)) if len(sys.argv) > n}
    plugins = []
    for f in sorted(glob.glob(os.path.join(dlls, "*"))):
        if f.lower().endswith(".dll"):
            p = Plugin(f, games)
            plugins.append(p)
            print(f"{p.name:34}", p.size, *(f"{g}: calls {len(p.calls[g])} hooks {len(p.hooks[g])} places {len(p.patches[g])} fields {len(p.fields[g])}" for g in games), sep="  ", flush=True)
    os.makedirs(out, exist_ok=True)
    rows = []
    for g, game in games.items():
        for kind, attr in (("call", "calls"), ("hook", "hooks"), ("place", "patches"), ("field", "fields"), ("variable", "globals")):
            total, who, wr = collections.Counter(), collections.defaultdict(list), collections.Counter()
            for p in plugins:
                for k, n in getattr(p, attr)[g].items():
                    total[k] += n; who[k].append(p.name)
                if kind == "field": wr.update(p.writes[g])
            for k in sorted(total, key=lambda k: (-len(who[k]), -total[k], str(k))):
                name, own = k, ""
                if kind != "field":
                    name = game.names[k] if kind != "place" else "%s+0x%X" % game.owner(k)
                    known = k in ready[g][0] or any(x <= k < y for x, y in ready[g][1])
                    if kind == "hook" and "~" in name or kind == "variable" and re.search("KERNEL32|RTTI|classDef", name):
                        continue                           # the compiler and the SDK have put them in
                    if kind == "call" and g in programs and not known:
                        own = "yes" if programs[g].own(k) else ""
                else:
                    known = k in ready[g][2]
                rows.append(dict(game=g, kind=kind, name=name, address="" if kind == "field" else f"0x{k:06X}", plugins=len(who[k]), uses=total[k],
                                 writes=wr[k] if kind == "field" else "", ready="yes" if known else "", own_code=own, who=" ".join(who[k])))
    with open(os.path.join(out, "union_api.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    report(rows, [p.name for p in plugins], os.path.join(out, "UNION_API.md"))


def report(rows, names, path):
    BIG = "UNION_ABI"
    pick = lambda g, kind, who=None: [r for r in rows if r["game"] == g and r["kind"] == kind and (who is None or who in r["who"].split())]
    o = ["<!-- made by tools/union/api_list.py, the whole list is in union_api.csv -->", ""]
    for g, title in (("G2", "Gothic II (with the addon)"), ("G1", "Gothic")):
        o += [f"## {title}", "", "### What each plugin needs", "",
              "`ready` of `all`: functions that the mod answers or runs already. `own code`: missing ones that could run as they are in the program.", "",
              "| Plugin | functions | ready | own code | to write | hooks | places | fields |", "|---|--:|--:|--:|--:|--:|--:|--:|"]
        for n in names:
            c = pick(g, "call", n)
            if not c: continue
            rd, own = sum(r["ready"] == "yes" for r in c), sum(r["own_code"] == "yes" for r in c)
            o.append(f"| {n} | {len(c)} | {rd} | {own} | {len(c)-rd-own} | {len(pick(g, 'hook', n))} | {len(pick(g, 'place', n))} | {len(pick(g, 'field', n))} |")
        for kind, head, top in (("field", "Fields of the objects", 80), ("call", "Functions that are missing", 80), ("hook", "Functions that are hooked", 50), ("variable", "Variables", 25)):
            use = [r for r in pick(g, kind) if not r["ready"]] if kind == "call" else pick(g, kind)
            o += ["", f"### {head}", "", f"{len(pick(g, kind))} in all, the first {min(top, len(use))}. `NB`: New Balance (`{BIG}`) needs it too.", "",
                  "| Name | plugins | uses |" + (" writes | ready |" if kind == "field" else " own code |" if kind == "call" else "") + " NB |",
                  "|---|--:|--:|" + ("--:|:-:|" if kind == "field" else ":-:|" if kind == "call" else "") + ":-:|"]
            for r in use[:top]:
                extra = f" {r['writes']} | {r['ready']} |" if kind == "field" else f" {r['own_code']} |" if kind == "call" else ""
                o.append(f"| `{r['name']}` | {r['plugins']} | {r['uses']} |{extra} {'yes' if BIG in r['who'].split() else ''} |")
        if g == "G2" and BIG in names:
            o += ["", f"### New Balance (`{BIG}`): the classes that it uses", "", "| Class | functions | fields | uses |", "|---|--:|--:|--:|"]
            cl = collections.defaultdict(lambda: [0, 0, 0])
            for kind, n in (("call", 0), ("field", 1)):
                for r in pick(g, kind, BIG):
                    if "::" in r["name"]:
                        c = cl[r["name"].split("::")[0]]; c[n] += 1; c[2] += r["uses"]
            for k, c in sorted(cl.items(), key=lambda x: -x[1][0]-x[1][1])[:40]:
                o.append(f"| `{k}` | {c[0]} | {c[1]} | {c[2]} |")
        o.append("")
    open(path, "w", encoding="utf-8").write("\n".join(o))


if __name__ == "__main__":
    main()
