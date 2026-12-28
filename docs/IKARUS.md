# Ikarus and LeGo

Current DAT/source audit and remaining gaps: [24 October 2026](ARCHOLOS_AUDIT_2026-10-24.md).
See [the audit tool documentation](../tools/ikarus/README.md) for `--dat`, static
call counts, complete disassembly and semantic-review reports. Counts below are
historical and do not certify current campaign compatibility.

Ikarus and LeGo are libraries of scripts for Gothic 2. They read and write the memory of the original program
(`MEM_ReadInt`, `_^`, `_@`), call its functions by their addresses in `Gothic2.exe` (`CALL__thiscall`) and replace its
code (`HookEngine`). The mods that use them, for example *The Chronicles of Myrtana: Archolos* (CoM), cannot run in
OpenGothic as they are, because there is no such memory.

OpenGothic runs the scripts of the libraries in its own virtual machine and gives them a **pretended 32-bit memory**
(`common/game/compatibility`). Upstream: https://github.com/Try/OpenGothic/issues/231.

| File | What it does |
|---|---|
| `mem32.cpp` | the memory: regions that are allocated by the scripts, pinned to the data of the game, or *typed* (a function is called when a script reads or writes them) |
| `mem32instances.h` | the layouts of the classes of the original engine that scripts read (`oGame`, `zCParser`, `zCMover`, ...), from `EngineClasses_G2` of Ikarus |
| `cpu32.cpp` | a tiny x86 interpreter: Ikarus builds machine code for `CALL__*`, which is run here; the functions of the engine and of Windows are *answered* by C++ (`register_thiscall`, `register_cdecl`, `register_stdcall`) |
| `directmemory.cpp` | the functions of the libraries that are replaced by C++ (`override_function`), the engine functions that are answered, the pinned data |

### Archolos 2.0 (28 December 2026, new APK)

Its scripts hook more places than the version of the audit ([the list](archolos-audit/2026-12-28/addresses.csv), [what is missing](union/BRAKI.md)).
The module Union calls the hooks of these places (`mods/union/lib/scripthooks.js`, with `scripts.hook` of the program; up to Union 0.9.110 the program did):
`oCAIArrow::ReportCollisionToAI` (the chance to hit in `[esp+24]`), `oCNpc::DoDie`, `oCNpc::OpenDeadNpc` (somebody else in `eax`: the body stays closed),
`oCNpc::PutInInv` and `oCItem::GetDescription` (the function `magic` of the item writes its description), `oCInformationManager::OnTradeBegin`,
`oCItem::GetStateEffectFunc` (the item in `ecx`), `oCGame::UpdatePlayerStatus` (`eax` is not 0: the health is shown all the same),
`oCNpc::DoShootArrow` (the shooter in `ecx`), `0x724D41` in `oCMobLockable::Unlock` (the sides of the die in `ecx`), `0x4344A3` and `0x43324C` in
`HandleResultString` (the cheats). `ZCMOVER.MOVESPEED` can be written: the gate moves so fast. The program
answers `oCNpc::DropUnconscious`, `AddEffect`, `RemoveEffect` (one effect of a kind on a character) and the member `oCNpc.trader` (not null while the
player trades). `tests/js/compat_hooks.test.js` checks both.

`ZS_TALK_LOOP` of Archolos returns `LOOP_CONTINUE` for ever when it has never seen a character in `oCInformationManager.npc`. The original calls it
between `AI_ProcessInfos` and the first info; `mods/union/lib/archolos.js` ends the talk instead. Without the module Union a talk where only the other one
speaks does not end.

### The addresses

Two pretended 32-bit memories are in the game, and since 25 December 2026 (new APK) they are one address space, as the memory of
one process on the PC (`common/union/sharedmemory.h`). Every address has one owner, by pages of 4 KB:

| Addresses | Owner | What is there |
|---|---|---|
| `0x0..0x400000` | the plugins | the trampolines of the hooks of the plugins (`VirtualAlloc` near the code) |
| `0x400000..0x1000000` | the image of `Gothic2.exe` | the pins of Ikarus first: the addresses of the engine one by one (`oGame*` `0xAB0884`, `zTimer` `0x99B3D4`, the parser `0xAB40C0`, `screen` `0xAB6468`, the bytes of `.text` that CoM patches, `zinput*`, `zoptions*`, ...). The rest is the player's `Gothic2.exe` in the memory of the plugins, with what the `.patch` files have written |
| `0x1000000..0xF000000` | Ikarus (`Mem32`) | the blocks: `MEM_Alloc`, the symbols and the variables of the scripts, the handles of the characters and the items (8192 slots of 2576 bytes) |
| `0xF000000..0x30000000` | the plugins (`GuestMem`) | the stack `0xF000000..0xF100000`, the DLLs `0x10000000..0x20000000`, their heap `0x20000000..0x30000000` |
| `0x30000000..0x6FFF0000` | Ikarus | the big blocks that are not below |
| `0x6FFF0000..` | the plugins | the thunks of Windows and of the engine `0x70000000`, the TEB `0x7EFD0000` |

A script of Ikarus reads and writes an address of the plugins (`MEM_ReadInt`, `MEM_WriteInt`, `MEM_CopyBytes`, a `zSTRING`), and
a plugin reads and writes the blocks of Ikarus. So `MEM_ReadInt(0x8399F8)` gives what a `.patch` has written there, and an object
that a plugin has made is a pointer for the scripts. The object of a character in the memory of the plugins
(`mods/union/lib/objects.js`) is its pointer for both: `MEM_InstToPtr(hero)` is that address and `MEM_PtrToInst` of it is the hero
(`npc.pointer`, `InstanceHandles` asks `SharedMemory::addressOf` first). Without Union, or with an old module, everything is as before:
an address that nothing has is an error of the script (`deref: address translation failure`), not of the game.

What is not as on the PC:

- the engine runs in OpenGothic, not in `Gothic2.exe`: each side has its own singletons of the engine. A pin of Ikarus in the image
  (`oGame*`) is seen by Ikarus, the plugins see their own global at the same address;
- Ikarus writes into the image only where the program writes (`.data`, `.bss`): its code and its constants stay as the program and
  the plugins have them (`Union::Vm::isExeData`);
- the plugins do not run the code of Ikarus (`X86Cpu` fetches only from its own pages), and a function of a DLL is not called from
  the scripts (`CALL__thiscall` into a plugin): that is the next step;
- the memory of Ikarus is reached only on the thread of the scripts (the world loads on one thread, the frames run on another one);
  a plugin on another thread gets a fault, as for an address that is not there;
- the layer does not keep a pointer into the memory of the plugins (`Mem32::derefv`: `memset`, `swap`, a `zSTRING` field that is
  set, a buffer of a file): it is logged as `deref: the memory of the plugins is not written through a pointer`. `MEM_ReadInt`,
  `MEM_WriteInt`, `MEM_CopyBytes`, the fields of an object of LeGo (`create`, `MEM_PtrToInst`) and the texts that are read work.

`tests/sharedmemory_test.cpp` checks both directions, the threads, the code of the program and the objects.

Before 25 December 2026 the blocks without an address could lie in the image: the block of the symbols of a mod of 53-74 thousand
symbols took `0x401004..0x82E000`, the next pin of `.text` threw `std::bad_alloc` and the mod did not start
(`tests/mem32_test.cpp`).

`HookEngine` is not a patch of the engine. It is a table of the places where the library wants to be called (a frame, an
event of an animation); the ones that OpenGothic can answer with an event are answered, the others are listed in the log
as `not implemented call [HookEngineI]`.

## What a mod needs: the analysis of the sources

`tools/ikarus/analyze.py` reads the scripts of Ikarus, LeGo and a mod (CoM has a decompilation:
https://github.com/lmichaelis/tcom-decompilation) and lists the engine functions that the mod reaches through the
libraries and OpenGothic does not answer for, by how often the mod uses them:

```bash
python tools/ikarus/analyze.py --ikarus <Ikarus> --lego <LeGo> --mod <tcom-decompilation>
```

What it showed for CoM (scripts of CoM: about 5000 functions):

- The mod itself touches the engine objects very little: 579 variables of `zCMover` (only `moverState`, 1156 reads),
  53 of `oCNpc` (22 fields: `attribute`, `protection`, `bitfield`, `focus_vob`, `aivar`, ...), a few lists, views and symbols.
  The rest is **in the libraries**: `AI_Function` (1730 calls), `Trialoge` (`TRIA_*`, about 1300), frame functions
  (`FF_*`, 700), `MEM_SearchVobByName` (583), `PermMem`, `HookEngine` (about 90 places in the mod and in LeGo).
- The engine functions that the libraries need and were not answered: see the output of the tool. After the work below the
  list is short: file functions of Windows (`CreateFile`, ...), the drawing of LeGo (`zCRnd_D3D__*`, `zCView__Render`),
  fonts (`zCFont__GetFontX/Y`), `oCNpc__PutInSlot/RemoveFromSlot/Equip/UnequipItem`, `zCVob::SetVobName`, `zCAICamera::StartDialogCam`.

## Done

- `MEM_SearchVobByName`, `MEM_SearchAllVobsByName`: the movers of the world are mirrored as `zCMover`
  (`Compatibility::zCMover`, 624 bytes, the layout of Gothic 2) and found by the name of the vob. A script that waits for a
  mover reads `moverState` (0 open, 1 opening, 2 closed, 3 closing), which comes from the real mover (`MoveTrigger::moverState`).
  Other vobs are not found yet.
- `MEM_GetGothOpt`, `MEM_SetGothOpt`, `MEM_GothOptExists`, `MEM_GothOptSectionExists` (Gothic.ini, the values are kept),
  `MEM_GetModOpt`, `MEM_ModOptExists`, `MEM_ModOptSectionExists` (the ini of the mod, the parameter `-game`).
- The x86 interpreter has the register of the floating point (`fstp`), so the functions of C that return a float work:
  `sinf`, `acosf`, `atan2f` (LeGo `Sin`, `Acos`, `Atan2f`). `memset` (`MEM_Clear`), the swap of bytes (`MEM_SwapBytes`),
  the box of the message (`MEM_MessageBox` goes to the log).

- Characters and items have a pointer of their own (`MEM_InstToPtr`, `_@`, `InstanceHandles`): the pointer can be kept,
  compared, put in a list and turned back (`MEM_PtrToInst`), the first word is `oCNpc_vtbl` or `oCItem_vtbl`. The members of
  `oCNpc` and `oCItem` (`attribute`, `protection`, `aivar`, `value`, `description`, ...) are registered as the members of
  `C_NPC` and `C_ITEM`, so a script that reads them through such an instance reads the real character. The members of the
  engine that the VM does not have (`focus_vob`, the bitfields, the matrix of the vob) are not there: reading them raises
  an exception of the script, which is in the log with the stack of the script.
- `MEM_World.voblist_npcs` is the list of the characters of the world (made again every second).
- The arguments of the engine functions that the scripts call (`Cpu32::callExternal`) are popped in the order of the
  declaration. They were popped from the last to the first by GCC (the order of the evaluation of the arguments of a
  function is not specified), so every handler with two or more arguments got them reversed: `zCParser::CreateInstance`
  wrote the object over the parser, the views of LeGo got a pointer "2". Found with the log of CoM.
- The elements of an array member of an instance that lives in the pretended memory (`memory_instance`) are read with the
  size of the element (4 bytes, 20 for a string); the size of the class was used before.
- **Hooks** (`HookEngineF`) are events of OpenGothic: the layer keeps the table address -> functions, and the game calls
  `DirectMemory::fireHook` with the registers (`ECX`, `ESI`, ..., the variables of LeGo) and a stack in the pretended memory
  that the functions read (`MEM_ReadInt(ESP+4)`) and may change; what they leave there goes back to the game. Addresses:
  `hookaddresses.h`. The first call of every place is in the log (`DMA: the first call of the hook ...`). Answered:
  change of the level (begin, end), saving and loading, `oCNpcInventory::Insert` (the player takes an item: the quests of CoM),
  `oCNpc::ChangeAttribute` (the hook may change the value), `oCNpc::OnDamage` and the script of the damage (armor penetration,
  the damage that must not kill: `oSDamageDescriptor` is filled), the fall damage, the keys of the game (`oCGame::HandleEvent`),
  the change of the zone of the music (the places that CoM checks), `oCInformationManager::Update` (every frame, as the
  engine calls it: `ECX` is an `oCInformationManager` at the address of `MEMINT_oCInformationManager_Address` of Ikarus, with
  `Npc`, `Player`, `IsDone` and `Mode` of the dialog of OpenGothic; `CRAFTINGVIEW_UPDATE` of CoM is called from the choices,
  see `eventDialogChoice`).
- **Savegames.** LeGo writes the handles of PermMem to `SCRPTSAVE.SAV` through `CreateFileA`, `WriteFile`, `ReadFile`: these
  functions work on files in memory, which go into the savegame of OpenGothic (the entry `game/dma`). After a load the
  original engine calls `Init_Global` and `Init_<world>`, and the layer does the same (`GameSession`, only for such mods): LeGo
  then reads its file. At a change of the level LeGo is told by the hooks, otherwise it takes the init for a load and loses
  the handles.
- **Views and texts of LeGo** are drawn by OpenGothic (`directmemory_ui.cpp`, `MainWindow::drawDmaOverlay`): the engine
  functions `zCView::zCView/Open/Close/Top/Move/SetSize/InsertBack` keep the views (the position, the size, the texture
  as an object whose name a script can read), the texts are read from the lists of the views and from the print view of
  the screen (`PrintS`, `Print_Ext`), the texts with a time are removed when the time is over, the width and the height of
  a text come from the real fonts (`zCFont::GetFontX/Y`, the screen of the scripts is 800x600). A view with the texture
  `DEFAULT.TGA` is a rectangle of its color. Not done: the color and the alpha of the text (the font has its own color),
  `zCFont::GetFontName`, the animations of `zCView` (`fxOpen`), the children of a view.
- Every exception of a script prints the stack of the script the first two times (log, red): it says who did it.
- `HookEngine` places that are not answered are listed in the tab Debug, Ikarus, and in the log, one line for each
  (`not implemented call [HookEngineI] (0x660bb0 -> ...)`).
- **A talk that does not start** (`[talk]` in the log): what `B_AssessTalk` has called, the variables of int that it has read
  (`PC_HERO.AIVAR[4]=1`) and set (`:=`). After a dialog the log tells the same for the loop of the state of the character
  (`ZS_Talk_Loop`) and its end function, and when the state of the talk ends before its dialog.

## Current CoM coverage and remaining work

The detailed current implementation and manual acceptance list are maintained in
[PROGRESS.md](PROGRESS.md), [ARCHOLOS_REMAINING_2026-10-24.md](ARCHOLOS_REMAINING_2026-10-24.md)
and [ARCHOLOS_AUDIT_2026-10-24.md](ARCHOLOS_AUDIT_2026-10-24.md). A registration alone
is not proof of complete semantics or campaign playability.

Implemented adapters include equipment/torch/quivers, protected unconsciousness,
party target selection, scene camera/menu/HUD/subtitles, picklocks and telekinesis,
important-item restrictions, journal ordering, native inventory categories, LeGo
sprites/model previews and the crafting panel. The user confirmed the crafting
panel's appearance and menu music. Crafting quantities/costs, quests, load cycles
and the newest scene/input changes still need manual acceptance.

The old private CATINV widgets and approximately 40 remaining hook contracts are
not generally emulated. Review must distinguish paths handled by the native UI
from behavior still missing. KmLib platform services and arbitrary DLL exports
remain unsupported; CoM's recorded music uses native adapters, and `KM_PerFrame`
(the quest and random events; its caller on the PC is not KmLib, probably a patch in KM_Patches.mod)
is called by the module Union (`mods/union/lib/archolos.js`, compiled around `_FF_Hook`), not by the program. WLD_IsRaining and
Mdl_ApplyRandomAni/Freq remain incomplete and are listed explicitly in the backlog.

The analyzer writes `callback-references.csv` alongside direct BL/BE call counts.
It resolves constant callback targets passed to AI_Function, FF_Apply and selected
MEM_Call wrappers only when the pushes are unambiguous. Unresolved expressions stay
visible. Callback references do not count as direct calls or runtime frequency.

## How to try CoM

```
Gothic2Notr.exe -g "C:/Program Files (x86)/Steam/steamapps/common/TheChroniclesOfMyrtana" -game:TheChroniclesOfMyrtana.ini
```

On Android there is no command line: when the installation has an ini in `System` that names its own game or VDFs
(`TheChroniclesOfMyrtana.ini`), it is chosen at the start as `-game:` does, and the log says `mod of the installation: ...`.
An installation without such an ini starts the plain Gothic.

The messages of the libraries are in the log (`log.txt` next to the program): `mem_*: address translation failure`
(a script reads a memory that is not mirrored), `not implemented call [...]` (an engine function or a hook that is not
answered). They are the list of what to do next; `tools/ikarus/analyze.py` orders them by the use in the mod.

The same log is in the game: F10 (on a phone the Mods button of the settings), tab *Debug*. The buttons `mem_` and
`not implemented` of the log filter it to these lines, *Scripts* calls a function of the mod to try it (`MEM_SearchVobByName`
users, `INIT_*`, a dialog function), *World* moves the player and opens movers (`EVT_*`), and *Ikarus* shows the report
of the layer (the memory, the movers, the hooks that nobody answers).
