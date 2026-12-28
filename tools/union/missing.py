#!/usr/bin/env python3
"""What a plugin of Union or a modification with Ikarus and LeGo still misses in OpenGothic, by one table of addresses of Gothic2.exe.

    python3 -I tools/union/missing.py <gothic-api> <out folder> <file>... [--skeleton NAME]...

The files, one or more (the kind is seen from the file):
  a log of the game with the mod "union"   "X.DLL: hooks 1/13: +42A2D0 -427090 ...": every hook of the plugins, exact
  a .dll                                   the functions of the engine that the plugin calls (pip install pefile capstone, a minute for a big one)
  addresses.csv of tools/ikarus            what the scripts of a modification hook (HookEngine) and call (CALL__thiscall): Archolos

It writes BRAKI.md (the list by themes) and braki.csv (everything) into the out folder. --skeleton prints the lines to begin a hook with:
the place of C++, the entry of hook_sites.py, the row of CALLS and the test. What the place does has to be written by hand.
Nothing of a plugin or a script is run or copied, only names and addresses are written. The names are the ones of gothic-api (BSD 3-Clause)."""
import collections, csv, importlib.util, json, os, re, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
repo = os.path.dirname(os.path.dirname(here))
LIB, COMPAT = os.path.join(repo, "mods", "union", "lib"), os.path.join(repo, "common", "game", "compatibility")

# the first theme whose pattern is in the name of the function
THEMES = [
    ("Obrażenia i walka", r"Damage|Fight|Attack|Combo|Parade|Melee|HitCombo|DropUnconscious|FinishingMove|AIArrow|Collide|Collision(?!Det)|BowMode|DoDie|Weapon"),
    ("Czary i efekty", r"Spell|Magic|oCMag|VisualFX|ParticleFX|Rune|Transform"),
    ("Ekwipunek, przedmioty i handel", r"Inventory|ItemContainer|NpcContainer|StealContainer|oCItem|ViewDialogItem|ViewDialogTrade|ViewDialogInventory|Equip|Unequip|InInv|PutInInv|OpenDeadNpc|CloseDeadNpc|TradeManager|Slot"),
    ("Skrzynie, drzwi i inne moby", r"oCMob|oCTriggerChangeLevel|zCTrigger|zCMover|oCTouchDamage"),
    ("Dialogi, dziennik i dokumenty", r"Dialog|InformationManager|InfoManager|oCInfo|LogManager|LogTopic|Document|Talk|EV_Output|Subtitle"),
    ("AI, życie świata i cel", r"oCNpc_States|oCNpc|oCAIHuman|AniCtrl|zCEventManager|Spawn|Focus|Route|Way|Guild|Portal|EventMessage|oCMsg|zCAI"),
    ("Zapis, wczytanie i przebieg gry", r"Savegame|oCGame|GameManager|LoadGame|Archive|Loadscreen|Timer|oCWorld"),
    ("Print, okna i menu", r"zCView|zCMenu|oCMenu|Print|Font|zCInput|Console|Option|oCViewStatus|StatusBar|HandleEvent"),
    ("Kamera", r"Camera|CSCam"),
    ("Dźwięk i muzyka", r"Sound|Music|zCSnd|zCSFX"),
    ("Skrypty", r"zCPar_|zCParser"),
    ("Wnętrze starego silnika", r""),
]
# the engine of the original works there and OpenGothic does it its own way: such a place is seldom worth its work
INSIDE = {"Kamera", "Dźwięk i muzyka", "Wnętrze starego silnika"}
# looked at by hand (Onion.md, "Haki: co jest i co da się zbudować")
KNOWN = {
    "działa inaczej": "oCNpc::SetFightRangeBase oCNpc::SetFightRangeFist oCNpc::SetFightRangeG oCAniCtrl_Human::SetFightRangeBase "
                      "oCAniCtrl_Human::SetFightRangeFist oCAniCtrl_Human::SetFightRangeG oCNpc::IsSameHeight",
    "nic nie da": "oCNpc::EV_DrawWeapon1 oCNpc::SetModelScale oCNpc::EV_PlaySound oCNpc_States::CheckRoutines oCMsgMovement::IsOverlay "
                  "oCMsgWeapon::IsOverlay oCNpc::OnMessage oCNpc::CleanUp oCNpc::InsertInLists oCNpc::GetWaypoint oCNpc::EV_RemoveWeapon2 "
                  "oCAniCtrl_Human::PC_JumpForward oCAniCtrl_Human::InterpolateAim oCNpc::IsSpellActive oCNpc::EV_DamagePerFrame "
                  "oCViewDialogTrade::OnTransferRight oCAIHuman::ChangeCamModeBySituation oCItemContainer::OpenPassive "
                  "oCAIHuman::PC_SlowMove oCNpc::EV_DrawWeapon2",
    # the rules of it are in the module: lib/focusinfo.js, lib/statusbars.js
    "jest": "oCGame::UpdatePlayerStatus",
    "odłożone": "oCAIHuman::FightMelee zCEventManager::OnMessage",
}
KNOWN = {n: why for why, names in KNOWN.items() for n in names.split()}
# New Balance: the calls of oCNpc::SetInteractItem, all of them go to one repair of a leak of the memory of the old engine
KNOWN_CALLS = {a: "nic nie da" for a in (0x71FCF7, 0x72115B, 0x7211EA, 0x71DBBD, 0x720D91, 0x721E5C, 0x735C0C, 0x754B07, 0x754B77, 0x754848, 0x75465C,
                                         0x755064, 0x7550C6, 0x755BB3, 0x755C36, 0x7544C4, 0x72E492, 0x74C5CA, 0x73E209, 0x70ED7E)}

# the scripts of Archolos: what the game does itself without the hook (docs/ARCHOLOS_AUDIT_2026-10-24.md), by the name of the script function
SCRIPTS = [
    ("jest", r"^OCITEMCONTAINER__DRAW_HOOK$|^OCITEM__RENDERITEM_HOOK$|^PLAYERSTATUSCONDITIONEND_HOOK$|^BREAKLOCKPICKCHANCE_HOOK$"    # lib/unread.js, lib/scripthooks.js
             r"|^OCMENU_LOG__|^MENUITEM_(HIDE|SHOW)_HOOK$|^ZCMENUITEMLIST__DRAWFRONT_HOOK$|^ZCMENUITEMTEXT__HANDLEEVENT_HOOK$"               # lib/scriptjournal.js
             # the program: who may save, an item that is taken under water; the description of an item is made when it is shown
             r"|^CGAMEMANAGER__MENUENABLED_HOOK$|^OCNPC__EV_TAKEVOB_HOOK$|^OCITEM__INITBYSCRIPT_HOOK$"
             # an answer that is typed (gamescript.cpp), the window of the crafts begins again (directmemory_ui.cpp)
             r"|^ZCVIEWDIALOGCHOICE__HANDLEEVENT_HOOK$|^CRAFTINGVIEW_RESET$"
             # lib/scriptworld.js: the health over the limit, the tables of the games, what falls, the rain, the credits, the pages, the flute; the menu of the journal
             r"|^STATUSBAROVERLAY_|^STARTMENUS$|^STOPALLSOUNDSBYNPCSLOT$|^MORPHMESH_(START|STOP)ANIMATION$|^STARTRAINNOW$|^ZCVOB_GETVISUAL$|^OCMOB_GETMODEL$"
             r"|^OCDOCUMENTMANAGER__|^ZCMENUITEM(TEXT|LIST)?_"
             # the command line that names KmLib.dll (the game does its work), a character that goes through things (directmemory_events.cpp)
             r"|^ZCOPTION__PARM$|^ZCVOB_SETCOLL$"),
    # nobody calls them in the scripts of CoM 2.0.1, or they repair the animations of the old engine
    ("nic nie da", r"^OCSPELL__ENDTIMEDEFFECT$|^ZCRENDERER_DRAWTILE$|^ZRND_D3D_DRAWLINE$|^ZCVISUAL_LOADVISUAL$|^FIXAIMANIMS$|^OCNPC_GETWEAPONMODE$"
                   r"|^OCANICTRL_HUMAN_ISINCOMBO$"),
    # the version of a savegame in the header of the old engine: OpenGothic has files of its own
    ("działa inaczej", r"^PATCHSAVEGAMEVERSION_HOOK$"),
    # the series of blows of an enemy: the old engine breaks it off, OpenGothic does not
    ("działa inaczej", r"^CATINV_|^OCITEM__RENDERITEM_HOOK$|^ZCMENUITEM__UPDATEFX|^_HOOK_OCNPC_EV_ATTACKFORWARD_HITCOMBO_NPC$|^HIDEFOCUSFORPARTYMEMBERS_|^OCAIHUMAN__PC_DIVING_HOOK$|^OCNPCINVENTORY__UNPACK|^INVTRANSPARENCYHACK_"),
    ("nic nie da", r"^OCNPCSTATES_CHANGEROUTINE_HOOK$|^TELEMETRY_"),       # only the text of an error of the old engine, the statistics
    ("odłożone", r"CLIPBOARD|^GLOBAL(LOCK|ALLOC)$"),            # the clipboard of Windows
]

Row = collections.namedtuple("Row", "source kind address name offset state theme note")


def node(expr):
    return json.loads(subprocess.run(["node", "-e", f"console.log(JSON.stringify({expr}))"], cwd=repo, check=True, capture_output=True, text=True).stdout)


def theme(name):
    return next(t for t, p in THEMES if re.search(p, name))


class Engine:
    """What OpenGothic answers: the module Union (JS) and the layer for Ikarus (C++)."""
    def __init__(self):
        lib = LIB.replace("\\", "/")
        self.sites = {v[0]: k for k, v in node(f'require("{lib}/sites.js").G2.functions').items()}
        self.calls = {c["name"].split("#")[0] for c in node(f'require("{lib}/hooks.js").CALLS.map(c=>({{name:c.name}}))')}
        t = node(f'(t=>({{f:Object.values(t.functions).flat().map(x=>x[0]),own:t.own,silent:t.silent.map(x=>x[0]),empty:t.empty.map(x=>x[0])}}))(require("{lib}/tables.js").G2)')
        self.functions, self.silent, self.empty = set(t["f"]) | set(t["own"]), set(t["silent"]), set(t["empty"])
        for f in os.listdir(LIB):                          # the ones that a file of the module defines itself
            if f.endswith(".js") and f != "tables.js":
                self.functions |= {int(x, 16) for x in re.findall(r"\b0x([4-8][0-9A-Fa-f]{5})\b", open(os.path.join(LIB, f), encoding="utf8").read())}
        # Ikarus: the hooks that the game calls (DirectMemory::isHookAnswered) and the functions that are registered for CALL__thiscall
        read = lambda f: re.sub(r"//[^\n]*", "", open(os.path.join(COMPAT, f), encoding="utf8", errors="replace").read())
        value = {n: int(v, 0) for n, v in re.findall(r"(\w+)\s*=\s*(0x[0-9A-Fa-f]{6}|\d{7})\s*;", read("hookaddresses.h"))}
        text = read("directmemory_hooks.cpp")
        text = text[text.index("::isHookAnswered"):]
        self.hooks = {value[n] for n in re.findall(r"HookAdr::(\w+)", text[:text.index("};")])}
        self.hooks |= set(node(f'require("{lib}/scripthooks.js").HOOKS.map(h=>h.at)'))      # and the ones that the module calls (scripts.hook)
        self.patched = {int(x, 16) for x in re.findall(r"G2: 0x([0-9A-F]{6})", open(os.path.join(LIB, "surehits.js"), encoding="utf8").read())}
        self.registered = set()
        for f in sorted(os.listdir(COMPAT)):
            text = read(f)
            local = {n: int(v, 0) for n, v in re.findall(r"(\w+)\s*=\s*(0x[0-9A-Fa-f]{6}|\d{7})\s*;", text)}
            for x in re.findall(r"\bregister_\w+\s*\(\s*(\w+)", text):
                v = local.get(x) or (int(x, 0) if re.match(r"0x[0-9A-Fa-f]+$|[1-9]\d+$", x) else None)
                if v:
                    self.registered.add(v)


# the frame and the animations: OpenGothic calls these itself, whatever the place
OWN_EVENTS = {"_FF_HOOK", "_AI_FUNCTION_EVENT"}


def from_log(path):
    """{plugin: {address: reached}} of the last list of every plugin"""
    ret, parts = {}, {}
    for line in open(path, encoding="utf8", errors="replace"):
        m = re.search(r"(\S+): hooks (\d+)/(\d+): ([-+][0-9A-F]+(?: [-+][0-9A-F]+)*)", line)
        if m:
            if m[2] == "1":
                parts[m[1]] = {}
            parts.setdefault(m[1], {}).update({int(w[1:], 16): w[0] == "+" for w in m[4].split()})
            ret[m[1]] = parts[m[1]]
    return ret


def rows_of(path, game, engine, api):
    ret = []
    def add(source, kind, a, ok, note="", why=None):
        name, off = game.owner(a)
        state = why if why and not ok else "jest" if ok else KNOWN.get(name, "brak") if off == 0 else KNOWN_CALLS.get(a, "brak")
        ret.append(Row(source, kind, a, name, off, state, theme(name), note))
    low = path.lower()
    if low.endswith(".dll"):
        p = api.Plugin(path, {"G2": game})
        for a in p.calls["G2"]:
            if a not in game.funcs or re.match(r"zSTRING|zCArray|std::", game.names[a]):
                continue
            add(p.name + ".DLL", "funkcja", a, a in engine.functions or a in engine.silent, "" if a not in engine.silent else "nic nie robi")
        uses = p.calls["G2"]
        ret = [r._replace(note=r.note or f"{uses[r.address]}x") for r in ret]
    elif low.endswith(".csv"):
        source = "Kroniki (skrypty)" if "archolos" in low else os.path.basename(path)
        for r in csv.DictReader(open(path, encoding="utf8")):
            a = int(r["address"], 16)
            if not 0x401000 <= a < 0x82E000:
                continue
            hook = "hook" in r["status"]
            seen = (a in engine.hooks or bool(OWN_EVENTS & set(r["callbacks"].upper().split(";")))) if hook else a in engine.registered or "missing" not in r["status"]
            who = (r["callbacks"] if hook else r["callers"]).split(";")
            why = next((w for w, p in SCRIPTS if all(re.search(p, x) for x in who)), None)
            add(source, "hak" if hook else "funkcja", a, seen, who[0], why)
    else:
        for name, hooks in from_log(path).items():
            for a, on in hooks.items():
                # an older log does not know the hooks that came after it
                f, off = game.owner(a)
                add(name, "hak", a, on or a in engine.patched or off == 0 and f in engine.calls)
        if not ret:
            sys.exit(f"{path}: no line \"X.DLL: hooks 1/N: ...\" (Union 0.9.104 or newer writes it, some seconds after the world is loaded)")
    return ret


def table(rows):
    """a line for each function of the engine: the whole one first, then the places inside of it"""
    by = collections.defaultdict(list)
    for r in rows:
        by[r.name].append(r)
    out = []
    for name in sorted(by, key=lambda n: (min(r.offset for r in by[n]) != 0, n)):
        rs = sorted(set((r.address, r.offset) for r in by[name]))
        where = ", ".join(f"`0x{a:06X}`" + (f" (+0x{o:X})" if o else "") for a, o in rs[:4]) + (f" i {len(rs)-4} dalszych" if len(rs) > 4 else "")
        note = sorted({r.note for r in by[name]} - {""})
        out.append(f"| `{name}` | {where} | {', '.join(note[:2])} |")
    return out


def report(rows, engine):
    o = ["# Braki: czego wtyczkom i Kronikom brakuje w OpenGothic", "",
         "Plik robi `tools/union/missing.py`, nie zmieniaj go ręcznie. Są tu tylko nazwy i adresy funkcji `Gothic2.exe` z gothic-api.",
         "", "## Ile już jest", "", "| Kto | Co | Razem | Jest | Brak | Gra robi to inaczej, zbędne lub odłożone |", "|---|---|--:|--:|--:|--:|"]
    for (s, k), rs in sorted(groups(rows, lambda r: (r.source, r.kind)).items()):
        n = collections.Counter("jest" if r.state == "jest" else "brak" if r.state == "brak" else "x" for r in rs)
        o.append(f"| {s} | {'haki' if k == 'hak' else 'wywoływane funkcje'} | {len(rs)} | {n['jest']} | {n['brak']} | {n['x']} |")
    # the same function of the engine in more of them: one work for all
    hooks = [r for r in rows if r.kind == "hak"]
    shared = {n: rs for n, rs in groups(hooks, lambda r: r.name).items() if len({r.source for r in rs}) > 1}
    if len({r.source for r in hooks}) > 1:
        o += ["", "## Wspólne miejsca", "", "Funkcje, w które wpina się więcej niż jeden z nich.", "", "| Funkcja | Kto i adres | Stan |", "|---|---|---|"]
        for n, rs in sorted(shared.items(), key=lambda x: (all(r.state == "jest" for r in x[1]), x[0])):
            o.append(f"| `{n}` | " + "; ".join(f"{r.source} `0x{r.address:06X}`" for r in sorted(rs, key=lambda r: (r.source, r.address))) + " | " +
                     "; ".join(f"{s}: {'jest' if all(r.state == 'jest' for r in q) else 'brak' if all(r.state == 'brak' for r in q) else next(r.state for r in q if r.state not in ('jest', 'brak')) if all(r.state != 'jest' for r in q) else 'część'}" for s, q in sorted(groups(rs, lambda r: r.source).items())) + " |")
    for (s, k), rs in sorted(groups(rows, lambda r: (r.source, r.kind)).items(), key=lambda x: (x[0][1] != "hak", x[0][0])):
        rs = [r for r in rs if r.state == "brak"]
        if not rs:
            continue
        o += ["", f"## {s}: brakujące {'haki' if k == 'hak' else 'funkcje'}"]
        for t, _ in THEMES:
            part = [r for r in rs if r.theme == t]
            if not part:
                continue
            o += ["", f"### {t} ({len(part)})", ""]
            if t in INSIDE:
                o += ["OpenGothic robi to po swojemu, rzadko warto.", ""]
            o += [f"| Funkcja | Adres | {'Skrypt' if s.startswith('Kroniki') else 'Uwaga'} |", "|---|---|---|"] + table(part)
    return "\n".join(o) + "\n"


def groups(rows, key):
    ret = collections.defaultdict(list)
    for r in rows:
        ret[key(r)].append(r)
    return ret


def skeleton(name, game, engine):
    a = game.byname.get(name)
    if a is None:
        return f"{name}: gothic-api has no such function"
    if name in engine.calls:
        return f"{name} (0x{a:06X}): the hook is there, see CALLS in mods/union/lib/hooks.js"
    sig = game.sigs[a]
    inner = sig[sig.index("(")+1:sig.rindex(")")]
    types = [t.strip() for t in re.split(r",(?![^<]*>)", inner) if t.strip() not in ("", "void")]
    kinds, args = [], []
    for t in types:
        n = len(args)
        kind = "npc" if "oCNpc" in t else "item" if "oCItem" in t else "text" if "zSTRING" in t else "float" if t == "float" else "msg" if "oCMsg" in t or "EventMessage" in t else "int" if re.match(r"(unsigned )?(int|long|short|char|bool)|enum", t) else None
        kinds.append(kind or f"TODO {t}")
        args.append(f"msg:{re.sub(r'.*class (oCMsg|zCEventMessage)', r'oCMsg' if 'oCMsg' in t else 'zCEventMessage', t).split(' ')[0] if False else re.search(r'(oCMsg.w+|zCEventMessage)'.replace('.w', chr(92)+'w'), t)[1]}" if kind == "msg" else f"{kind}:{n}" if kind else f"=0 /* TODO {t} */")
    result = "void" if re.search(r"\bvoid __", sig) else "bool" if re.search(r"\bbool __", sig) else "int"
    var = re.sub(r"\W", "", name.split("::")[-1])
    var = var[0].lower() + var[1:] + "Place"
    self_ = "npc" if name.startswith("oCNpc::") else "nullptr"
    return "\n".join([
        f"== {name} 0x{a:06X}", f"   {sig}",
        "-- C++, where OpenGothic does the same (a small bridge, a new APK):",
        f'static Scripting::Place {var}("{name}", "{", ".join(kinds)}");',
        f"{var}({self_}, {{{', '.join('/* ' + k + ' */' for k in kinds)}}}, [&]() {{ /* the work of the game as it was */ return 1; }});",
        "-- tools/union/hook_sites.py, SITES (then make sites.js again):", f'    "{name}": "",',
        "-- mods/union/lib/hooks.js, CALLS:",
        f'    {{ name: "{name}", place: "{name}", args: {json.dumps(args)}, result: "{result}" }},' + ("" if name.startswith("oCNpc::") else "   // TODO `this`: the object is not the character"),
        "-- tests/js/union_hooks.test.js: the hook is called with these arguments, it may leave out the original, without a plugin the game works as before", ""])


def main():
    args, wanted, files = sys.argv[1:], [], []
    while args:
        a = args.pop(0)
        if a == "--skeleton":
            wanted.append(args.pop(0))
        else:
            files.append(a)
    if len(files) < 2 or (len(files) < 3 and not wanted):
        sys.exit(__doc__)
    try:
        spec = importlib.util.spec_from_file_location("api_list", os.path.join(here, "api_list.py"))
        api = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(api)
    except ImportError as e:
        sys.exit(f"{e}: pip install pefile capstone")
    game, engine, out = api.Game("G2", files[0]), Engine(), files[1]
    for n in wanted:
        print(skeleton(n, game, engine))
    rows = [r for f in files[2:] for r in rows_of(f, game, engine, api)]
    if not rows:
        return
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "BRAKI.md"), "w", encoding="utf8", newline="\n") as f:
        f.write(report(rows, engine))
    with open(os.path.join(out, "braki.csv"), "w", encoding="utf8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["source", "kind", "address", "function", "offset", "state", "theme", "note"])
        for r in sorted(rows, key=lambda r: (r.source, r.kind, r.address)):
            w.writerow([r.source, r.kind, f"0x{r.address:06X}", r.name, r.offset, r.state, r.theme, r.note])
    for (s, k), rs in sorted(groups(rows, lambda r: (r.source, r.kind)).items()):
        print(f"{s}, {k}: {len(rs)}, " + ", ".join(f"{n} {c}" for n, c in collections.Counter(r.state for r in rs).most_common()))


if __name__ == "__main__":
    main()
