# Tests of the JavaScript mods

The host of the mods (common/scripting/modhost.cpp, the network in common/scripting/net) does not depend on the game,
so it is tested alone. Seven programs:

| Test | What it checks |
|---|---|
| `modhost_test.cpp` | folders and zip files, manifests, events, timers, storage, commands, failures of mods |
| `net_test.cpp` | `net`: two mods talk over the loopback, a big message, a busy port, a refused connection |
| `builtin_test.cpp` | mods that come with the program, replaced by a mod of the same id in a folder, `net.localAddresses` |
| `coop_test.cpp` | the co-op mod (mods/coop): a host and a guest, the characters of the host in the game of the guest, the players see each other, hits, deaths, a new world, leaving, bad messages |
| `devtools_test.cpp` | the developer tools (mods/devtools): the tab Debug on a pretended `ui` and a pretended `debug` (`fakedebug.js`): the log and its filter, calling a function of the scripts, variables, teleports, triggers, spawns, the report for Ikarus |
| `parser_test.cpp` | the scripts of the plugins of Union: the bridge `parser` (`common/scripting/game/game_parser.cpp`), the compiler and the loader of mods/union in QuickJS (zParserExtender with META, hooks, namespaces and `while`, a patch of Ninja, a broken file) and the machine of ZenKit that runs the result; without a mod the DAT stays as it is. Also the values of `scripts.watch` (`common/scripting/scriptwatch.h`). It is built with the sources of ZenKit, see below |
| `union_test.cpp` | the plugins of Union (mods/union): a pretended Gothic2.exe and plugins, hooks of a CALL, of a function and of a virtual function, the hooks of the places that the game asks (`lib/hooks.js`: a function of the scripts, the loading screen, `places.wrap` with `CanUse`, `EquipItem`, `EquipArmor`, whose hook puts an armor on by `EquipItem` itself, `UnequipItem`, whose hook does not call the original, and `ChangeAttribute`, whose hook gives another value to the original, `IsHostile`, a question asked once in a frame and answered by the game when the hooks have taken their time of the frame, `OnDamage_Hit`, whose hook doubles the damage in the descriptor, and `OnTradeBegin`, a `__fastcall` without a character), broken files, the page of the plugins in the options, the wisp and the rules of zUtilities in a pretended world. With `Gothic2.exe` or `GothicMod.exe` and DLL files as arguments it tries them too (with the `Shw32.dll` next to the exe) |

`coop_test` also draws the tab of the menu on a pretended `ui` (`fakeui.js`) and presses its buttons: a game is hosted and joined that way.

`coop_test` pretends the game with `fakegame.js`, which behaves like the characters of the engine (puppets take no damage,
the owner of a puppet sets its health). The engine itself (`Npc::setPuppet`, `npcs.snapshot`, ...) needs the data of the game
and is tried in the game.

In the MSYS2 MinGW64 shell, from the root of the repository:

```bash
Q=lib/quickjs; OUT=/tmp/modtest; mkdir -p $OUT
for f in dtoa libregexp libunicode quickjs; do gcc -c -O1 -D_GNU_SOURCE -DQUICKJS_NG_BUILD -I$Q $Q/$f.c -o $OUT/$f.o; done
gcc -c -O1 -Ilib/miniz lib/miniz/miniz.c -o $OUT/miniz.o
SRC="common/scripting/mod*.cpp common/scripting/api/*.cpp common/scripting/net/netlink.cpp common/union/*.cpp"
for t in modhost_test net_test builtin_test coop_test devtools_test union_test; do
  g++ -std=c++20 -Wall -Werror -Icommon -I$Q -Ilib/miniz tests/mods/$t.cpp $SRC $OUT/*.o -lws2_32 -o $OUT/$t || exit 1
done
$OUT/modhost_test && $OUT/net_test && $OUT/builtin_test && $OUT/coop_test . && $OUT/devtools_test . && $OUT/union_test .
Z=lib/ZenKit
g++ -std=c++20 -Wall -Werror -DZK_STATIC -Icommon -I$Q -Ilib/miniz -I$Z/include tests/mods/parser_test.cpp $SRC common/scripting/game/game_parser.cpp \
  $Z/src/DaedalusScript.cc $Z/src/DaedalusVm.cc $Z/src/Stream.cc $Z/src/Logger.cc $Z/src/Error.cc $Z/src/addon/daedalus.cc $OUT/*.o -lws2_32 -o $OUT/parser_test && $OUT/parser_test .
```

The JavaScript of the mods without the game: `node --test tests/js/*.test.js`.

On Linux and Android `-lws2_32` is not needed.
