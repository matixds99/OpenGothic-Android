#!/usr/bin/env python3
"""mods/union/lib/sites.js: the functions of the engine where the game asks the hooks of the plugins (lib/hooks.js), for both games.

    python3 -I tools/union/hook_sites.py <gothic-api> <out: sites.js>

functions  name: [address, the places of 4 bytes on the stack, the arguments]
fields     the places of the fields that the answers of the original write
Only numbers are taken from the headers of gothic-api (Names.txt and the offsets in the comments of the classes), no code."""
import os, re, sys

GAMES = {"G2": "Gothic_II_Addon", "G1": "Gothic_I_Classic"}
# name: a part of the signature that tells which of the functions with the name it is ("" when there is one)
SITES = {
    "oCGame::OpenLoadscreen": "",
    "oCNpc::GetAttitude": "", "oCNpc::GetPermAttitude": "", "oCNpc::IsDead": "", "oCNpc::CanSee": "", "oCNpc::GetTalentSkill": "",
    "oCNpc::GetTrueGuild": "",
}
FIELDS = {"oCGame": "load_screen"}


def api_args(sig):
    """How many places of 4 bytes the arguments take on the stack (as in engine_tables.py)"""
    inner = sig[sig.index("(")+1:sig.rindex(")")]
    if inner.strip() in ("", "void"):
        return 0
    n, d, cur, parts = 0, 0, "", []
    for c in inner:
        d += c in "<("; d -= c in ">)"
        if c == "," and d == 0:
            parts.append(cur); cur = ""
        else:
            cur += c
    parts.append(cur)
    for p in parts:
        p = p.strip()
        n += 5 if p.endswith("zSTRING") else 3 if re.search(r"zCArray<.*>$", p) else 3 if p.endswith("zVEC3") else 2 if p in ("double", "__int64") else 1
    return n


def main():
    root, out = sys.argv[1:3]
    text = ['// made by tools/union/hook_sites.py from the headers of gothic-api (Copyright 2025 Gratt & Union Team, BSD 3-Clause: ../LICENSE-gothic-api.txt):',
            '// only numbers, no code', '"use strict";', ""]
    for key, folder in GAMES.items():
        here = os.path.join(root, "ZenGin", folder)
        sigs = []
        for line in open(os.path.join(here, "Names.txt"), encoding="latin1"):
            m = re.match(r"0x([0-9A-Fa-f]{8})\s+(.*\S)", line)
            if m and "(" in m.group(2):
                sigs.append((int(m.group(1), 16), m.group(2)))
        text.append(f"exports.{key} = {{")
        text.append("    functions: {")
        for name, part in SITES.items():
            found = [(a, s) for a, s in sigs if re.search(r"[ *]" + re.escape(name) + r"\(", s) and part in s]
            if len(found) != 1:
                raise SystemExit(f"{key}: {name} is found {len(found)} times")
            a, s = found[0]
            args = s[s.index("("):s.rindex(")")+1].replace("class ", "").replace("struct ", "").replace("enum ", "")
            text.append(f'        "{name}": [0x{a:X}, {api_args(s)}, "{args}"],')
        text.append("    },")
        fields = []
        for cls, names in FIELDS.items():
            header = open(next(os.path.join(here, "API", f) for f in os.listdir(os.path.join(here, "API"))
                               if re.search(r"\bclass " + cls + r"\b[^;]*\{", open(os.path.join(here, "API", f), encoding="latin1").read())), encoding="latin1").read()
            body = header[re.search(r"\bclass " + cls + r"\b[^;]*\{", header).end():]
            for n in names.split():
                m = re.search(r"\b" + n + r"\b[^;]*;\s*//\s*sizeof \w+\s+offset (\w+)h", body)
                if m is None:
                    raise SystemExit(f"{key}: {cls}::{n} is not found")
                fields.append(f"{cls}_{n}: 0x{int(m.group(1), 16):X}")
        text.append("    fields: { " + ", ".join(fields) + " }")
        text.append("};")
        text.append("")
    open(out, "w", encoding="utf-8").write("\n".join(text))


if __name__ == "__main__":
    main()
