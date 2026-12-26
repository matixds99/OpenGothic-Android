// made by tools/union/hook_sites.py from the headers of gothic-api (Copyright 2025 Gratt & Union Team, BSD 3-Clause: ../LICENSE-gothic-api.txt):
// only numbers, no code
"use strict";

exports.G2 = {
    functions: {
        "oCGame::OpenLoadscreen": [0x6C2690, 6, "(bool,zSTRING)"],
        "oCNpc::GetAttitude": [0x72FAB0, 1, "(oCNpc *)"],
        "oCNpc::GetPermAttitude": [0x72FB30, 1, "(oCNpc *)"],
        "oCNpc::IsDead": [0x736740, 0, "(void)"],
        "oCNpc::CanSee": [0x741C10, 2, "(zCVob *,int)"],
        "oCNpc::GetTalentSkill": [0x7317F0, 1, "(int)"],
        "oCNpc::GetTrueGuild": [0x730770, 0, "(void)"],
    },
    fields: { oCGame_load_screen: 0x80 }
};

exports.G1 = {
    functions: {
        "oCGame::OpenLoadscreen": [0x6384C0, 6, "(bool,zSTRING)"],
        "oCNpc::GetAttitude": [0x68D340, 1, "(oCNpc *)"],
        "oCNpc::GetPermAttitude": [0x68D3C0, 1, "(oCNpc *)"],
        "oCNpc::IsDead": [0x693480, 0, "(void)"],
        "oCNpc::CanSee": [0x69E010, 2, "(zCVob *,int)"],
        "oCNpc::GetTalentSkill": [0x68ED40, 1, "(int)"],
        "oCNpc::GetTrueGuild": [0x68DFC0, 0, "(void)"],
    },
    fields: { oCGame_load_screen: 0x80 }
};
