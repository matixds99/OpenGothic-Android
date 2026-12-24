# Plugins of Union (DLL)

The mod `union` (`mods/union`, JavaScript, a part of the program) runs the plugins of Union: the `.dll` files of
`System/Autorun`, in the folder of the game or in a volume (`Data/Plugins/*.vdf`). It is one of the mods of the menu of
the mods (F10, on a phone *settings → MODS*): start it there, the tab **Union** shows what works of every plugin.

The program of the game of the player is needed in `System`: `Gothic2.exe` (2.6 fix), for Gothic 1 `GothicMod.exe`
(1.08k). The plugins check it and change its code at fixed addresses. It is only read, and it is never a part of this
repository.

## How it works

| Part | What it does |
|---|---|
| `common/union/guestmem.h` | an address space for the plugins. They cannot reach the memory of the game |
| `common/union/x86cpu.*` | an interpreter of 32-bit x86: integers, x87, SSE and SSE2 |
| `common/union/unionvm.*` | loads the exe and the DLL (relocations, imports, thread_local), answers for a small part of Windows and of the C library |
| `common/scripting/api/api_union.cpp` | the object `union` for the scripts |
| `mods/union/lib/engines.js` | the addresses and the layouts of the engines |
| `mods/union/lib/runtime.js` | the answers for the functions of the engine, the places that OpenGothic runs |

A plugin hooks the engine by writing to its code: a jump at the begin of a function, another address in a `CALL` in the
middle of a function, other bytes. So the code of the original is not replaced by a table of hooks:

1. `union.define(address, ...)` puts a NOP of 5 bytes and a trap at the begin of a function of the engine. The trap calls
   the answer in JavaScript. A hook of a plugin overwrites the NOP, and its way back to the original ends in the trap.
2. When something happens in OpenGothic, the event (`combat:attributes`) goes to the mod. If a plugin has changed the
   place of the engine for it, `union.run(start, stop, registers)` runs that piece of the original code with the changes.
3. The result goes back to the game.

The other code of the engine does not run. A call of a function without an answer is an error of the plugin: the place
is switched off and the game goes on as without the plugin.

## The object `union`

`open()` → `false` without the program of the game, `list()` → `[{name, where}]`, `load(name)` → `{name, base, size, patches: [[address, size], ...]}`,
`define(address, {args, cdecl, float}, fn)` (`fn(this, ...args)`, before the plugins are loaded), `allow(address)` (the original code of
this function may run), `call(address, ecx, ...args)`, `run(start, stop, {eax, ecx, edx, ebx, esp, ebp, esi, edi})` → the registers,
`isPatched(address, size)`, `alloc(size)`, `free(address)`, `str(address[, text])`, `u8`, `u16`, `u32`, `i32`, `f32` `(address[, value])`.
What a plugin does wrong is an `Error`.

## What works

| Plugin | State |
|---|---|
| `ImproveWeaponDamageAssignment` | works in Gothic 1 and 2: a hit is stronger by the attribute that the weapon needs |
| `SplashDamage`, `SoundDialogFocus`, `UnfuckedFlyingCreatures`, `zFastSaveLoadGame`, `HackChest`, `FreeAim`, `EngineFixes`, `Union_Wisp_h`, `DMusic8`, `Gothic1_Fix` | loaded, but OpenGothic does not run the places that they change yet |
| `FixSoundManager`, `MSAPISynthDialogs` | need more of Windows |
| plugins of Union 1.0 (`zNoFriendlyFire`, `zBugFixes`, `zUtilities`, ...) | need `Shw32.dll`, the core of Union, not supported yet |

To make the next one work: its missing addresses are in the tab Union and in the command `union` of the console. The event is
added in the game, the piece of the engine to `engines.js` and the functions that it calls to `runtime.js`.

Test: `tests/mods/union_test.cpp`, see `tests/mods/README.md`.
