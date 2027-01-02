# Plugins of Union (DLL)

The mod `union` (`mods/union`, JavaScript) is not a part of the program: the player adds it as a zip and switches it on, the program has only the bridges for it. It runs the plugins of Union: the `.dll` files of
`System/Autorun`, in the folder of the game or in a volume (`Data/Plugins/*.vdf`). It is one of the mods of the menu of
the mods (F10, on a phone *settings → MODS*): start it there, the tab **Union** shows what works of every plugin.

Two files of the game of the player are needed in `System`:

- `Gothic2.exe` (2.6 fix), for Gothic 1 `GothicMod.exe` (1.08k). The plugins check it and change its code at fixed addresses.
- `Shw32.dll`, the core of Union 1.0 (tried with two versions, one of them 1.0m), for the plugins that are made with Union 1.0 (`zNoFriendlyFire` and most of the ones with
  a `z`). It is the file that the installer of Union puts there.

They are only read, and they are never a part of this repository.

## How it works

| Part | What it does |
|---|---|
| `common/union/guestmem.h` | an address space for the plugins. They cannot reach the memory of the game, only the blocks of the scripts of Ikarus (`shared`, `sharedmemory.h`) |
| `common/union/sharedmemory.h` | one address space with the scripts of Ikarus, as one process on the PC: who owns which address, and the objects of the characters that both see (docs/IKARUS.md, "The addresses") |
| `common/union/x86cpu.*` | an interpreter of 32-bit x86: integers, x87, SSE and SSE2 |
| `common/union/unionvm.*` | loads the exe and the DLL (relocations, imports, thread_local), answers for a small part of Windows and of the C library |
| `common/union/winapi.cpp` | more of Windows and of the C++ library, for `Shw32.dll` and the plugins of Union 1.0. Texts of the folder of the game can be read (`*.ini`, `*.txt`), nothing is written |
| `common/union/typenames.*` | the names of the C++ types: the core compares the signature of a hook with them |
| `common/scripting/api/api_union.cpp` | the object `union` for the scripts |
| `mods/union/index.js` | the start of the module and what joins its parts |
| `mods/union/lib/engines.js` | the addresses and the layouts of the engines |
| `mods/union/lib/views.js` | zCView, the windows, pictures and texts of a plugin: they become `screen.draw` |
| `mods/union/lib/colors.js` | the named colors of the engine (`GFX_WHITE`...), which the program of the game sets when it starts |
| `mods/union/lib/pointer.js` | a finger as the mouse of the plugins, while one of them shows a cursor. In the window of SnC a finger that stays on a plus is a click with `LSHIFT` (0.5 s, +10) or `LCTRL` (1.4 s, +50) |
| `mods/union/lib/keynames.js` | the names of the keys (`LSHIFT + G`) for the plugins |
| `mods/union/lib/attitudes.js` | a new character has the attitude of its guild, as at the end of `oCNpc::InitByScript`, and not the one that the script of its instance has set |
| `mods/union/lib/heroname.js` | a hero without a name in the scripts (New Balance) is `player` |
| `mods/union/lib/humans.js` | the human guilds above 15 (`GIL_SEPERATOR_HUM` of the scripts, 21 in New Balance): the values of `GIL_HUMAN` in `Gil_Values`, `oCNpc::IsHuman` and `oCNpc::IsMonster`; when the mod is started in a game that runs, the border is read from the scripts that are there |
| `mods/union/lib/fightreach.js` | how far a blow reaches while no plugin runs as DLL (Gothic 2), as `oCNpc::IsInFightRange` and `IsSameHeight` of the original: from the middle of the attacker to the box of the target. The game measures to the root of the skeleton in the file, which is one metre behind the body of a scavenger |
| `mods/union/lib/spellsounds.js` | the sound of the Blink (the one of the teleport), and for the log the sound of each spell of the hero |
| `mods/union/lib/beside.js` | a character whose point is inside of a table and whom the game has put on the top of it: the nearest free place on the floor beside it (used by `waypoints.js`) |
| `mods/union/lib/waypoints.js` | the characters at their way points: one whom the game has put on the ground far under the floor of a house (more than 60 m from the hero it does not walk there) is put on the floor when the hero is near; one who fell for ever outside of the world (`TOT2`) and kept his speed when the game put him at his next point is stopped and stands on the floor there; and `AI_AlignToWP` turns as the nearest point says, as in the original; the lines `[routine]` of the log |
| `mods/union/lib/falls.js` | the falls: the height of a fall from the speed that the game gives, the height without harm and the damage of a guild |
| `mods/union/lib/bars.js` | the numbers of the bars, the health over the name, the icons, the preview of the healing and the middle of the screen of the one who aims (`hud:bars`, `hud:focus`, `focus.aiming`) |
| `mods/union/lib/surehits.js` | a plugin has taken the dice out of `oCAIArrow::ReportCollisionToAI`: an arrow that has met somebody hurts him (`sureShots`) |
| `mods/union/lib/itemtext.js` | the comparison of the weapons, the columns of the history and the name at the slot of Union_Adv_Inventory (`inventory:item`, `inventory:paint`); the search is in `inventory.js` (`inventory:key`, `inventory:find`) |
| `mods/union/lib/quicksaves.js` | the numbers and the slots of the quick saves of zUtilities (`save:quick`, `load:quick`) |
| `mods/union/lib/theft.js` | whether somebody who minds a theft sees the hero, for the color of the things of zUtilities |
| `mods/union/lib/trample.js` | the meatbugs under the feet of the hero (`TrampleMeatbugs` of zUtilities), and the training dummies of New Balance: every new blow begins with all of their health and what its effects take stays until the next one, and the ones that lie dead in a savegame stand again |
| `mods/union/lib/places.js` | one function for a place of the game (`places.wrap`): the hooks of the plugins and what the mod itself does there |
| `mods/union/lib/hotkeys.js` | the keys of the plugins for a finger: buttons of the sprint, of the combo, and what the window NB does (ammunition, summoned creatures, SnC); the one that leaves out a scene (`RX_IsCutsceneActive`, `Script_Use_Button_Cutscene`) |
| `mods/union/lib/movers.js` | who goes with a boat, a lift or a platform |
| `mods/union/lib/doors.js` | the log of a door that the hero tries (`[door]`): the focus, the key, the lockpick, the condition, the room at its handle, the animation. And the rule of the original for the focus: the door is to be seen, the place at its handle (`ZS_POS`) does not matter |
| `mods/union/lib/engineways.js` | a few ways of the original engine that a story waits for: triggers with the focus only, a character that is addressed stops its own line, points outside the net, dig places, the arrival in another world |
| `mods/union/lib/sight.js` | the sight of a low animal as in the original (`oCNpc::CanSee`): from the top of its body, not from the bone of the head at the ground; the lines `[sight]` of the log: who notices the hero, or why it does not see him |
| `mods/union/lib/fightmoves.js` | the small moves of a fight as in the original of Gothic 2: a wait or a turn near the enemy is no jump back, a blow does not send the character to the side first; the lines `[moves]` of the log |
| `mods/union/lib/mobtries.js` | a character without room at its bench, bed or tool tries again after 1, 2, 4 and 8 s and not in every frame: the search for a free place took 13 ms each time |
| `mods/union/lib/moverparts.js` | after a savegame was loaded the parts of a mover are where the mover is |
| `mods/union/lib/slowlog.js` | lines of the log: `[slow]` a place of the game that took more than 8 ms, `[memory]` the memory of the mods has been cleaned |
| `mods/union/lib/options.js` | zCOption, the settings of the plugins. The player changes them in the options of the game (*Ustawienia → Pluginy*), all of them are in the tab Union too |
| `mods/union/lib/pages.js` | the page *Pluginy* in the options of the game: the list of the plugins, on and off, their settings |
| `mods/union/lib/focusinfo.js` | what `oCGame::UpdatePlayerStatus` of the original shows (OpenGothic has no such function): the color and the signs of the name in the focus, the health over it and as a number, the bar of the stagger, the frame of the bar of a rare enemy (AIVAR 94), the bars of the hero, and with which weapons the game does not turn him to the enemy. Only for settings that a plugin has asked for (`options.current`) |
| `mods/union/lib/ritual.js` | the mages at the ritual of the Eye of Innos (`ZS_CIRCLE`) notice the hero behind their backs, and their loop does not wait |
| `mods/union/lib/usedjewels.js` | a ring, an amulet or a belt with a function for its use and none for putting it on (the rings of teleportation, the sleeping bag) is used |
| `mods/union/lib/ravenghosts.js` | the ghosts that have to walk to Raven at the end of his fight: one that is stuck is put beside him |
| `mods/union/lib/guides.js` | a guide of the scripts (`ZS_Guide_Player`) waits for the hero who stays behind |
| `mods/union/lib/hitrules.js` | rules of the hits: the bosses are not thrown, a jump back saves only the one with a weapon for one or two hands (Gothic 2), the traps and the zones that hurt, the focus of a fight |
| `mods/union/lib/keysfile.js` | `System/Gothic_Keys.ini`, the keys that New Balance reads itself: on a phone the plugin gets it with the keys of the buttons (`union.file`), other work on the same keys is `DISABLED` |
| `mods/union/lib/drawdistance.js` | two sliders among the graphics of the game, the world and the characters (`world.setDrawDistance`) |
| `mods/union/lib/stopwatches.js` | the stopwatches of Union (`Common::Timer` of Shw32.dll) of the characters whose turn does not come in every frame: they are not thrown away in between |
| `mods/union/lib/engineaddresses.js` | the addresses that `FindEngineAddress` of Shw32.dll has found for the hooks of the plugins, kept in the storage of the mod: from the second start on nobody looks for them |
| `mods/union/lib/remembered.js` | what a plugin keeps with a character goes into the savegame of the mod: `Archive` and `Unarchive` of the class of the plugin are called with an archiver of this file |
| `mods/union/lib/newtarget.js` | a character that fights gets another enemy: `AI_StartState` with the state that it is in already begins this state again, as in the original engine (the scripts have turned its perceptions off) |
| `mods/union/lib/instancevars.js` | what the instance function of a character tells the plugins (the learning points of a boss): the characters of a savegame that does not have it get what is missing, once for every world |
| `mods/union/lib/dryrun.js` | a function of the scripts is run without the game: the variables stay here, the functions of the engine are answered by the caller |
| `mods/union/lib/deathtalk.js` | for the log: what the scripts have asked the plugins about a character that the hero has killed, and what the plugins keep with it |
| `mods/union/lib/picture.js` | the brightness of the picture (`world.setBrightness`) and the switch of the trails, under these sliders |
| `mods/union/lib/trails.js` | the trail of a weapon in a blow and the streak behind an arrow, ribbons of the particles of the game |
| `mods/union/lib/partialfocus.js` | the free side steps in a fight, off until the player wants them (`rules.configure`, `partialFocus`) |
| `mods/union/lib/helpwindow.js` | the help of New Balance (`KEY_SHOW_HELP`) with a finger |
| `mods/union/lib/gamesettings.js` | the settings that a plugin draws itself over an empty page of the options (New Balance: *Ustawienia gry*), as a page of the mod |
| `mods/union/lib/itemdata.js` | the fields of an item from the scripts, for the items that a plugin makes from the number of an instance |
| `mods/union/lib/life.js` | the state loop, the interruption by a hit, the danger for the music, the dead bodies: the objects of the original that these hooks need |
| `mods/union/lib/spells.js` | a step of the mana and the cast of a spell: the oCSpell that these hooks need, and their answer |
| `mods/union/lib/things.js` | the things that a plugin puts into the world itself (the stone of a troll): the mesh, its matrix; the rays of the plugins against the world and the characters, a free place for a character |
| `mods/union/lib/flights.js` | the effects of a plugin that fly (the bolts of a boss): the way, what is met, the hit with its damage |
| `mods/union/lib/members.js` | the places of the fields of the classes of the scripts in the objects of the original engine |
| `mods/union/lib/tab.js` | the tab *Union* in the window of the mods: a tab for every plugin with its state and its settings |
| `mods/union/lib/menus.js`, `daedalus.js` | the menus that the plugins bring (`.D` with `Parser = Menu`), and the part of Daedalus that they need |
| `mods/union/lib/xpbar.js` | the bar of `Union_XP_Bar`, with its place on the screen of a phone |
| `mods/union/lib/wisp.js` | the wisp of `Union_Ognik`, made of the effects and the items of OpenGothic with the numbers of the plugin |
| `mods/union/lib/worn.js` | the helmet, the trophy and the artifact of the hero: they wait while he is a creature (the place `oCNpc::CopyTransformSpellInvariantValuesTo`), and are put on his model again after it and after a teleport |
| `mods/union/lib/wornlight.js` | the fire and the light of a thing on a bone of the hero (a torch, a lantern) in an app whose `npc.setDecor` does not play the effect of the thing itself |
| `mods/union/lib/npchelmets.js` | a helmet that the scripts put on a character as its armor (the skeletons of New Balance) goes on its head, the armor stays on |
| `mods/union/lib/measure.js` | the line `[measure]` of the log: what a frame of the plugins costs and which functions of the engine take most (`union.measure`), and what the scripts of the game ask the plugins |
| `mods/union/lib/summons.js` | the summoned creatures of the hero (`aivar[91]` is `RX_SUMMON_ID`) go when he becomes a creature, in another world and after a savegame is loaded, with the rules of New Balance |
| `mods/union/lib/blasts.js` | the blast of a spell: how far it goes and whom it spares |
| `mods/union/lib/blink.js` | the Blink (`ITRU_BLINK`, `ITSC_BLINK`): two quick taps on the world show the place, the rules are the ones of the plugin, which has the mouse for it |
| `mods/union/lib/locks.js` | the action at a locked chest (the place `oCMobLockable::Interact`) presses the key of the plugin for what the hero holds: `KEY_BREAKCHEST_STR` with a weapon or the rune, `KEY_BREAKCHEST_DEX` with empty hands; `focus.locks` puts the chest into the focus of a fight |
| `mods/union/lib/rhythm.js` | how often the plugins have their frame: about 60 times in a second while something happens (a fight, a window or a key of a plugin, things that fly, a picture that changes, the start of a world), about 30 without it. `[Union] bSavePower=0`: always the full pace |
| `mods/union/lib/categories.js` | the categories of the options that are not shown on a phone while plugins run: the keys of a keyboard (`menu:categories`) |
| `mods/union/lib/language.js` | the language of the pages of the mod in the options, from the names of the categories when the game does not know it (`menu:categories`) |
| `mods/union/lib/buttons.js` | the places of the buttons of the plugins on the screen of a phone: the first that wants a place has it, the fifth one is only for the loot, the sixth for the window NB, the seventh for the quick wheel |
| `mods/union/lib/barplace.js` | the bars of the life, the mana (the air), the stamina and the experience with their texts where the player wants them, and the window in which a finger moves them |
| `mods/union/lib/savesymbols.js` | a savegame from before an update of the modification: the numbers of the symbols of its scripts become the ones of the scripts now |
| `mods/union/lib/maps.js` | where on the screen a map of the scripts is (`Doc_CreateMap`) and the shape of its land |
| `mods/union/lib/gains.js` | "+2 Siła" on the screen after a potion, a book or a plant that raises an attribute for good, when the scripts say nothing themselves; the experience and the learning points go to the log |
| `mods/union/lib/wheel.js` | the quick wheel: nine things of the bag that the player has chosen, with a button of its own |
| `mods/union/lib/itemuse.js` | a thing of the bag that a window of this mod uses (the wheel, the window NB): the hero takes it as from the bag, and its picture |
| `mods/union/lib/nbwindow.js` | the window NB: tiles for the style of fighting, the ammunition, the potions, the targeting of calm creatures, the tools, the recipes, the gifts of the gods, the wisp of the amulet, SnC and the shapes of a druid; the orders for the summoned creatures, with a button of their own |
| `mods/union/lib/wispsight.js` | what the wisp of New Balance knows about the whole location: how many plants and tablets are left, 30 plants for ore, the view of a rare plant or a tablet (the answers for `PlantsInLoc`, `PlantsRareInLoc`, `FindPlates`, `FindPlants`, `RX_ShowWispRare`, `RX_ShowWispStone`) |
| `mods/union/lib/nbtools.js` | what New Balance has in its quick menu: the style of fighting with the weapon and the tools of the bag |
| `mods/union/lib/nbicons.js` | the icons of it, drawn of plates of one color |
| `mods/union/lib/nbsize.js` | the page *Okno NB*: its size |
| `mods/union/lib/followers.js` | a summoned creature that cannot come after the hero is put behind him |
| `mods/union/lib/statwindow.js` | the page *Okno statystyk* among the categories of `lib/gamesettings.js`: the window of the statistics (`ASTMENU.TGA`) as high as the screen, larger letters (`[Union] bStatsFullHeight`, `iStatsLetters`). `lib/views.js` enlarges it while it draws (`enlarge`), the plugin does not know of it |
| `mods/union/lib/inventorysize.js` | the page *Rozmiar ekwipunku* (size of the inventory on a touch screen) among the categories of `lib/gamesettings.js`, or a page of its own in a game without them: columns, rows, slots, description, texts (`[Union] iInventoryColumns`, `iInventoryRows`, `iInventorySlot`, `iInventoryInfoWidth`, `iInventoryInfoHeight`, `iInventoryText`) |
| `mods/union/lib/tools.js` | the rules of `zUtilities`, OpenGothic draws it (`hud`, `screen.draw`) |
| `mods/union/lib/inventory.js` | the rules of `Union_Adv_Inventory`, OpenGothic draws it (`inventory`) |
| `mods/union/lib/addons/*.js` | the small plugins, a file has `{file, defaults, table, create}` for each: the settings, their rows in the page, and the rules. The engine does the work (`rules`, `focus`, `touch.buttons`) |
| `mods/union/lib/objects.js` | the objects of the engine in the memory of the plugins: characters, things, the world, the game. They are painted before the plugins run in a frame, and what a plugin has changed goes back to the game |
| `mods/union/lib/tables.js` | addresses and layouts for both games, made by `tools/union/engine_tables.py` |
| `common/union/streams.cpp` | the streams of the C++ library (`std::stringstream`) |
| `mods/union/lib/runtime.js` | the answers for the functions of the engine, the places that OpenGothic runs |
| `mods/union/lib/hooks.js` | the functions of the engine that the game asks when it does the same (a function of the scripts, an event), whichever plugin has hooked them |
| `mods/union/lib/hooklist.js` | all the hooks of a plugin in the log (`+` reached, `-` not), some seconds after the world is there; `tools/union/missing.py` makes [union/BRAKI.md](union/BRAKI.md) of it |
| `mods/union/lib/sites.js` | their addresses for both games, made by `tools/union/hook_sites.py` from gothic-api, and the tables of the files of the engine |
| `mods/union/lib/files.js` | the files of the engine (`zFILE_VDFS`, `zFILE_FILE`): a plugin asks whether a file is in the volumes and what its name is |

A plugin hooks the engine by writing to its code: a jump at the begin of a function, another address in a `CALL` in the
middle of a function, other bytes. So the code of the original is not replaced by a table of hooks:

1. `union.define(address, ...)` puts a NOP of 5 bytes and a trap at the begin of a function of the engine. The trap calls
   the answer in JavaScript. A hook of a plugin overwrites the NOP, and its way back to the original ends in the trap.
2. When something happens in OpenGothic, the event (`combat:attributes`, `combat:hit`) goes to the mod. If a plugin has changed the
   place of the engine for it, `union.run(start, stop, registers)` runs that piece of the original code with the changes.
3. The result goes back to the game.

### The hooks, whatever the modification is

A hook at the begin of a function of the engine works when OpenGothic does what that function does, at its own place. Nothing in the
module knows a plugin or a modification: `lib/hooks.js` has a list of functions of the engine and of the places of the game that do
the same. When a plugin has hooked one of them (`union.isPatched` at its begin, or at a CALL of it: Union can change all the calls of a function
in the program and leave the function as it is, `Hook_CallPatch`, see `lib/calls.js` and `calls` in `lib/sites.js`), the game asks it from then on:

| The function of the engine | When the game asks |
|---|---|
| `oCNpc::GetAttitude`, `GetPermAttitude`, `IsDead`, `CanSee`, `GetTalentSkill`, `GetTrueGuild` | the scripts call `Npc_GetAttitude`, `Npc_GetPermAttitude`, `Npc_IsDead`, `Npc_CanSeeNpc`, `Npc_GetTalentSkill`, `Npc_GetTrueGuild`: the original answers these with the function of the engine (`scripts.watch`) |
| `oCNpc::EquipItem` | an item is put on (`Inventory::use`: a weapon, armor, a rune, a ring...): the game puts it on only when the hooks call the original (`places.wrap`) |
| `oCNpc::CanUse` | the conditions of an item when it is put on (`Inventory::setSlot`): a hook may say yes or no |
| `oCNpc::Equip` | the player puts an item on or takes it off in the inventory; a hook that calls `EquipItem` or `UnequipItem` itself for the item lets the game do it (`parts`) |
| `oCNpc::EquipArmor`, `EquipWeapon`, `EquipFarWeapon` | the armor, a weapon, a bow or a crossbow is put on (`Inventory::implUse`): inside of `EquipItem`. A hook that calls `oCNpc::EquipItem` itself for the same character and item (as `UNION_ABI` does) lets the game put it on (`parts`). The item that the plugins get has its instance (`oCItem::GetInstance`), its category among the flags (`oCItem::HasFlag(ITM_CAT_ARMOR)`) and `wear`, as in the engine |
| `oCNpc::UnequipItem` | an item is taken off, also when another one takes its place (`Inventory::setSlot`). The slots are kept by the game, not in the memory of the plugins: the game takes the item off after the hooks, also when they have not called the original (`must`). An item that leaves the inventory always leaves its slot |
| `oCNpc::AddItemEffects`, `RemoveItemEffects` | what an item gives and takes away when it is put on and off: the protection, the damage of a weapon in the hand, `on_equip` and `on_unequip` of the scripts; the game does it after the hooks, also without the original (`must`) |
| `oCNpc::IsHostile`, `CanSense`, `FreeLineOfSight`, `IsMonster` | the questions of the game: is another one an enemy (`Npc::isEnemy`), what does a character sense of another one, does it see it without a wall between (`Npc_CanSeeNpcFreeLOS`, the enemies near it), is it a monster. The same question in the same frame gets the same answer without the plugins, after 120 of them in a frame the game answers itself |
| `oCNpc::CanDrawWeapon` | a character draws a weapon, a bow or its fists |
| `oCNpc::DoDie` | a character dies (the killer): a hook that does not call the original keeps it alive |
| `oCNpc::DoTakeVob` | a character picks up an item from the ground |
| `oCNpc::DoDropVob` | a character drops an item (`Npc::dropItem`): a hook that does not call the original keeps it |
| `oCNpc::DoShootArrow` | a shot of a bow or a crossbow begins, before its animation; without the original there is no shot |
| `oCItem::GetStateEffectFunc` | an item is used (`Inventory::implUse`): what the hook gives back is the function that runs, 0 or less none. Its own function is written into the item before (`C_ITEM.on_state`): the hooks read it there |
| `oCNpc::CanBeTalkedTo`, `oCNpc::OpenDeadNpc` | the player talks to a character, the player opens a dead or knocked out one (`PlayerControl::interact`): a no of a hook keeps the talk or the bag closed |
| `oCNpc::BeamTo` | a character is teleported to a way point (`AI_Teleport`), the text is the name of the point |
| `oCNpc::EquipBestWeapon` | a character takes its best melee weapon (2) or bow (4) (`AI_EquipBestMeleeWeapon`, `AI_EquipBestRangedWeapon`) |
| `oCNpc::RemoveOverlay`, `oCNpc::IsHuman` | an overlay of animations is taken off (`Mdl_RemoveOverlayMds`); a question: is it a human |
| `oCMobInter::CanInteractWith`, `StartInteraction`, `StopInteraction`, `CallOnStateFunc`, `CanChangeState`, `HasUseWithItem`, `oCMobLockable::PickLock`, `oCMobContainer::Open` | a character uses a mob (`Interactive`: a table of alchemy or of runes, a chest, a door, a bed): may it use it, it starts, it ends, the function of a state (`POTIONALCHEMY_S1`), a change of the state, the item to use, a key of the lock (`L`, `R`), a chest opens. The mob is `this`: an `oCMobInter` of its class (`oCMobContainer`, `oCMobDoor`...) with its name, scheme (`LAB`, `RMAKER`), state, number of the states, the functions, the item, the key and the code of the lock; the game gives them in the first 12 arguments of the place. A mob without a function of the states asks `CallOnStateFunc` too, as in the original. The end and the opening of a chest the game does after the hooks (`must`). The log tells what the hooks have done for the hero (`the hook of oCMobInter::CallOnStateFunc for the hero (LAB ...)`) |
| `oCNpc::EV_InsertInteractItem`, `EV_ExchangeInteractItem`, `EV_DestroyInteractItem` | an item comes into the hands of a character in an animation, is changed for another one or is destroyed (the flask at the table of alchemy, the food, the tools of the mobs). The message `oCMsgManipulate` has the item by its name and the slot (`ZS_LEFTHAND`...). The thing in the hand is the one of the game: when a hook does the work itself (New Balance) and does not call the original, the game does it after the hook, and what the hook has done to the bag is taken back (`hands` in `lib/hooks.js`) |
| `oCNpc::EV_EquipItem` | `AI_EquipArmor`: the message `oCMsgManipulate` with the name of the armor |
| `oCMobInter::InterruptInteraction` | a character is taken off a mob at once (a hit, a teleport, a cutscene); the mob is `this` as for the other hooks of the mobs, the game does it after the hooks (`must`) |
| `oCMobInter::AI_UseMobToState` | not a hook of a plugin, a rule of the original (`lib/mobstates.js`): `AI_UseMob` with a state that the mob does not have ends at its last state. OpenGothic waits for that state for ever |
| `oCMobInter::StartInteraction` | also a rule of the mod (`lib/mobtries.js`), before the hooks: a character (not the hero) that is asked again within 0.6 s at the same mob had no room there; 0 until its next try is due |
| `zCMover::StartMovingToKey` | a rule of the original (`lib/movers.js`): who stands on a boat or a lift goes with it. When it starts with the hero, his companions go on board too |
| `zCMover::Unarchive` | a rule of the original (`lib/moverparts.js`): a mover that is not at its first key in the savegame has its parts with it. The savegame of OpenGothic has no place for a plain `zCVob`, so the wood and the flames of a camp fire stayed under the ground |
| `oCAniCtrl_Human::ShowWeaponTrail` | every frame of a blow with a weapon in the hand (`lib/trails.js`): where its handle and its tip are |
| `oCAIArrowBase::CreateTrail` | an arrow or a bolt leaves the bow (`lib/trails.js`): the number of an effect that flies with it |
| `zCTouchDamage::FireDamageMessage` | a zone hurts a character (`lib/hitrules.js`): the hero loses at least `NPC_MINIMAL_DAMAGE` of the scripts, as in the original; the ones that hit in every frame with an edge or a weight (spikes, falling ceilings) kill everyone who is not immune |
| `oCNpc::IsInFightRange` | a character is farther away than the focus of a fight goes (`lib/hitrules.js`): the hero has it in the focus all the same when his blow reaches it (a dragon) |
| `zCTrigger::OnTouch`, `oCNpc::GetDistToWP`, `oCNpc::CollectFocusVob`, `oCGame::EnterWorld` | rules of the original (`lib/engineways.js`): the pedestals of the crystals, a point outside the net of the ways, the dig places in the ground, the point of the arrival that the scripts of the enter make |
| `oCNpc::CanSee`, `oCNpc::FreeLineOfSight` | rule of the original (`lib/sight.js`): what the bone of the head does not see is looked at from the top of a body that is at most 150 cm high |
| `oCNpc::FindNextFightAction`, `oCNpc::FightAttackMelee` | rule of the original for Gothic 2 (`lib/fightmoves.js`), under the hooks of the plugins: `MOVE_WAIT` and `MOVE_TURN` stay on the spot, back goes only who is nearer to the box of the enemy than a quarter of its reach; no `MY_W_STRAFE` after a hit |
| `oCGame::ChangeLevel` | the plugins get "the level changes" (event 10) while the old world is still there, and not when the new one is loaded |
| `oCSpawnManager::DeleteNpc` | a character goes away from the world (`Wld_RemoveNpc`...); the game takes it away after the hooks (`must`) |
| `CGameManager::HandleEvent`, `oCGame::HandleEvent` | a key of the keyboard in a world (`key:down`), as the key of DirectInput (`DIK_*`): first the manager of the game, then the game; a hook that gives 1 has used the key (the mods do not get it then). The game does its own work of the key as before. The plugins ask the keys too: `zCInput::KeyPressed`, `KeyToggled` (pressed in this frame of the plugins) and `GetState` give the keys of the keyboard (lib/pointer.js) |
| `oCGame::CallScriptStartup` | the scripts `STARTUP_` of a world, the first time (inside `oCGame::CallScriptInit`) |
| `oCGame::Pause`, `oCGame::Unpause`, `oCGame::CloseLoadscreen` | the game stops (a menu, the screen of a chapter) and goes on, the loading screen closes: the hooks are told, the game does it itself |
| `oCNpc::EV_DrawWeapon`, `EV_RemoveWeapon` | a character draws a weapon, a bow, a spell or its fists, and puts it away (the player and the AI): the message `oCMsgWeapon` is made for the hooks |
| `oCNpc::EV_AttackForward`, `EV_AttackLeft`, `EV_AttackRight`, `EV_AttackRun`, `EV_Parade`, `EV_ShootAt` | a blow forward, left, right, in a run, a parade, a shot (`Npc::doAttack`, `Npc::shootBow`): `oCMsgAttack` with the target |
| `oCNpc::EV_CastSpell`, `oCSpell::Invest`, `oCSpell::Cast` | a spell is invested (each time the scripts are asked for the mana) and cast: `oCMsgMagic` and an `oCSpell` of the caster with the spell, the target, the level and the mana |
| `oCNpc::EV_AlignToFP` | the action `AI_AlignToWP`: the name of the way point that the character is turned by. Only for the rule of `lib/waypoints.js`, no row in `CALLS` |
| `oCNpc::EV_PlayAni`, `EV_StandUp`, `EV_GotoVob`, `EV_UseItemToState` | the actions `AI_PlayAni`, `AI_StandUp`, `AI_GotoNpc`, `AI_UseItemToState` of the AI. A hook that does not call the original and gives 0 lets the game do the action again in the next frame, as the message stays in the original |
| `oCAniCtrl_Human::TurnDegrees`, `oCNpc::EV_RobustTrace`, `oCNpc::RbtGotoFollowPosition` | a character of the game turns, walks to a point, walks after another one. A hook that does not call the original holds it there (New Balance: the web of a spider); asked twice a second for each character |
| `oCNpc::PutInInv` | the hero has taken something from another character, which is in his focus then (New Balance: the skill of hunting) |
| `oCNpc_States::DoAIState` | the function of a state is called: its begin and its loop, not for the hero (New Balance: the loop of most routines every 500 to 900 ms, `lib/life.js`) |
| `oCNpc::Fighting` | a character with an enemy, before its next move; when the hook has begun an animation the fight waits for its end (New Balance: a troll throws a stone, `lib/life.js`) |
| `zCModel::DoAniEvents` | an animation has come to an `*eventTag` that the game does not know (New Balance: `TRO_STONETHROW`) |
| `oCNpc::Interrupt` | a hit stops what the character does; a hook that does not do the work of the original keeps it going (a special attack) |
| `oCAIHuman::GetEnemyThreat` | the danger for the music: 0 none, 1 somebody attacks, 2 a fight |
| `oCSpawnManager::CheckInsertNpc` | the world is set up again (sleep, another world): a dead body goes away, or a hook keeps it |
| `oCSpawnManager::UseDeadNpcRoutinePos` | the same for a body that stays: at its first place (1) or where it lies (0). Gothic 2 only |
| `oCSpell::EndTimedEffect` | a transformation of the hero ends. The game does not tell the spell: it is the first transformation (47) |
| `oCNpc::OnDamage` | a whole hit (`Npc::takeDamage`), with the parts below inside of the original and the same `oSDamageDescriptor`. A hook that does not call the original stops the hit. In an older APK the hooks are only asked whether the hit may be done |
| `oCNpc::OnDamage_Script`, `OnDamage_Hit`, `OnDamage_Anim`, `OnDamage_Events` | the parts of a hit: the perception of the damage, the damage itself, the stumble, what the others see. An `oSDamageDescriptor` is made: the damages and "do not kill" that a hook writes into it before the original go to the game |
| `oCNpc::OnDamage_Sound` | not a place of the game: a hit that a plugin makes itself (its call of `oCNpc::OnDamage`) ends with the cry of the one who lives, `SVM_<voice>_AARGH`, one in 700 ms. The hook gets the descriptor of the plugin with the name of its spell and may leave the original out |
| `oCAIHuman::BowMode` | the hero aims with the free aim (`Place` with the held way and "he shoots"): made here, `lib/aimwalk.js`. While a plugin hooks it and `[AST] AutoAIM` is 0, the hero aims with the camera, with the picture and the size of `aimLastTextureId` and `aimLastTextureSize`. With a rune or a scroll in the hand `[AST] bToggleNontargetMagic` decides instead of `AutoAIM`. After the work of the game the hook itself runs for its numbers alone (`ownWork` of `lib/hooks.js`, `objects.byGame`): the stamina of a shot, how far the string is drawn (more damage) and the color of the picture. A shot is told when an arrow of the hero is gone |
| `zCRigidBody::SetVelocity` | a side step of the hero (the place `oCAIHuman::PC_Strafe`): made here, `lib/sidesteps.js`: with the overlay `HUMANS_ACROBATIC.MDS` one press is one roll of 2.75 m |
| `oCItem::RenderItem` | the signs of the items in the bags (`hud:label`, `inventory.icons`): made here, `lib/itemsigns.js` |
| `oCNpc::FocusCheck` | a character comes into the focus of the hero: a no of a hook keeps it out (asked again after 250 ms) |
| `oCVisualFX::ProcessCollision` | a spell has met a character (`Npc::takeDamage`): `this` is an effect of the caster, the argument a `zSVisualFXColl`; the answer of the scripts (`C_CanNpcCollideWithSpell`) is the original, 0: the spell does nothing |
| `oCNpc::DropUnconscious`, `CreateFallDamage` | a character is knocked out, a character falls. The hook of a fall gets the way in cm after a deep fall (`S_FALL`, `S_FALLB`), with the values of the guild from `Gil_Values`. When it does not call the original, the game still lands the character, without its own damage, and the damage that the hook has sent (`oCMsgDamage`) goes through `oCNpc::OnDamage` |
| `oCGame::LoadGame`, `oCGame::LoadSavegame`, `CGameManager::Write_Savegame`, `oCSavegameManager::SetAndWriteSavegame` | a new game, the loading and the saving of a savegame (the slot). Before the saving the plugins get the key Escape, as when the menu of the original opens. A save that a hook refuses is done all the same, unless `[Union] bPluginMayStopSaving` is 1 |
| `oCGame::CallScriptInit` | the scripts `STARTUP_` and `INIT_` of a world run |
| `oCTriggerChangeLevel::TriggerTarget` | the player goes into another world: the world and the place that a hook writes into the trigger are taken |
| `oCInformationManager::CollectChoices`, `zCViewDialogChoice::AddChoice`, `oCInformationManager::OnChoice`, `OnTradeBegin` | the infos of a dialog and each line of its choices (the text that a hook writes is shown), a choice of `Info_AddChoice`, the trade (`__fastcall`, `union.callFast`) |
| `oCDocumentManager::Show` | the scripts call `Doc_Show` |
| `oCNpc::ChangeAttribute` | an attribute changes (a hit, `Npc_ChangeAttribute`, a trap...; `Npc::changeAttribute`): a hook may give another value to the original. The changes of the mods themselves (`setHealth`, `heal`, the network) are not given to it |
| `oCNpc::AssessEnemy_S`, `oCNpc::AssessPlayer_S`, `oCNpc::AssessBody_S` | a character notices its enemy, the player, a body (the perceptions `PERC_ASSESSENEMY`, `PERC_ASSESSPLAYER`, `PERC_ASSESSBODY`, `Npc::perceptionProcess`) |
| `oCNpc::IsInFightFocus` | a blow lands: is the target in front of the one who strikes (`Npc::commitDamage`). New Balance takes wider angles for big and for small monsters |
| `oCAniCtrl_Human::HitCombo` | the same moment for the hero with a weapon of the hand, before that question (`first` in `lib/hooks.js`, `lib/hitframe.js`): the frame of his blow that hits. The hook sees the animation of the blow and the target far away, so the game does the hit of the target itself. New Balance hits the other enemies in reach too and takes stamina for each of them. Only with a target in the focus |
| `oCAniCtrl_Human::CanParade` | a blow meets the target (`Npc::takeDamage`): is it stopped by a parade or a jump back. `this` is of the one who is struck, the argument is the attacker. Under the hooks `lib/hitrules.js` lets a blow through the jump back of the one without a weapon |
| `oCAniCtrl_Human::StartParadeEffects` | the blow was stopped: the sparks and the sound. `this` is of the attacker, the argument is the one who has parried. New Balance has its perfect parade here (the first frames of the animation: the stamina comes back, a row of parades counts more). While the hooks of both run, the models of the two characters have the animations that they play in the game |
| `oCAIArrow::SetupAIVob` | an arrow or a bolt is shot (`World::shootBullet`). `this` has the item with its matrix and its body: a hook may change the velocity and take the gravity off (New Balance: some bosses shoot straight and faster). It aims at the middle of the target |
| `oCAIArrow::CanThisCollideWith` | an arrow in flight meets a character: a no lets it fly on. New Balance: the shots of some characters hit only their own target |
| `oCAIArrow::ReportCollisionToAI` | an arrow has hit the world or a character. When the hook takes the physics from the item, the game stops the arrow and does no hit of its own (New Balance: the explosive bolts and arrows) |
| `oCVisualFX::SetCollisionEnabled` | an effect of a spell begins to collide. The class that the hook gives to it (`zCVob::SetCollisionClass`) is the answer: the box of the particles (everyone whom they reach is hit) or a projectile; without a class it is the original, where `_SPREAD` is the box. `lib/blasts.js` makes a distance of it, and the zone in the game grows with the particles so far. It also tells who is spared: the one whom the spell itself has hit, for the hero everyone who is no enemy, for the others their friends |
| `oCVisualFX::CanThisCollideWith` | a spell meets a character. `this` has the caster, the target and the name of the effect. New Balance: a spell does not hurt the ones of the same side, `_SPREAD` does |
| `oCSpawnManager::SummonNpc` | a creature is summoned (`Wld_SpawnNpcRange`): it is there after the original |
| `oCNpc::FindNextFightAction` | the next move of a character in a fight (`FightAlgo::fetchInstructions`), not for the hero: the hooks may give another one, the numbers are the ones of `C_FightAI` |
| `oCNpc::FightAttackMelee` | a move becomes blows. The original makes the ones of the game, also of another move; a hook that posts its own messages (`oCMsgAttack`, a strafe, a jump back, a wait) gives them as the steps of the game, at most 6. Neither of both: the character waits a moment |
| `oCNpc::GetNextEnemy` | `Npc_GetNextTarget`: the hooks give the character, the ones that `this` can sense are in its list |
| `oCNpc::GetFightRange` | how far a blow reaches (`FightAlgo::prefferedAttackDistance`, `prefferedGDistance`). Not a hook: the mod answers it itself while a plugin runs (Gothic 2, `[Union] bOriginalReach=0` leaves it to the game). Without a plugin `lib/fightreach.js` answers. The game adds `FIGHT_RANGE_BASE` of both characters. The original counts from the middle of the attacker to the box of the target: `FIGHT_RANGE_BASE` and the range of the weapon, or of the fists, of the attacker. The ranges go through `oCNpc::SetFightRangeBase`, `SetFightRangeFist` and `SetFightRangeG`, so a plugin can change them (New Balance: more for a bigger monster). The original measures it on the ground and asks for the height apart (`oCNpc::IsSameHeight`), the game with the height: on a slope the difference is added to the reach while the original calls it the same height |
| `oCGame::OpenLoadscreen` | the loading screen opens (`game:loading`): `gameStart` is 0 as in the original for every loading in the game (a new game, a savegame, another world), it is 1 only at the start of the program. The picture that a hook puts into `load_screen` is shown |
| `oCNpc::ProcessNpc` | the work of a character in every frame of the original. Here the hooks are called in the frames of the plugins, in turns: the hero every 100 ms, the living characters near it (30 m) every 300 ms, about 4 ms of a frame at most (a longer turn is paid back in the next frames). `ztimer` says there the time since the last turn of this character (a second at most), so what is counted down lasts as long as in the original. New Balance does its poisons, burning, frost, stuns and regeneration there. `[Union] iProcessNpcMs` is the time for the hero in ms, 0 turns it off. In the same frames `lib/standoff.js` looks for a character that has stood in a fight for 4 s: it gets new orders, and the log tells what it was doing (`[Union] bNewOrders=0` turns it off) |
| the attributes in `oCNpc::OnDamage_Hit` (and `oCNpc::OnDamage` in an older APK) | a hit (`combat:hit`, `combat:attributes`), see above |

Some functions are only asked by the plugins, the mod answers them (`answer` in `lib/objects.js`, the addresses in `lib/tables.js`): `oCNpc::IsMunitionAvailable` and `oCNpc::HasMunitionInHand` (the arrows for a weapon in the bag, and one in the hand while the bow is drawn: without it New Balance made a new arrow each time the bow was put away; an arrow that a plugin puts into a hand with `oCNpc::PutInSlot` is left out, the game has its own there), `oCNpcInventory::GetAmount` (also of an archer who is not in the focus), `oCNpc::IsInFightFocus`. A name must be in `WANTED` of `tools/union/engine_tables.py`, else its answer is never used (`tests/js/union_ammo.test.js` looks after that). `Log_AddEntry` of a plugin becomes the rule `newTopicFirst` (`lib/journal.js`). The lists of the journal are known by their names in MENU.DAT, as in `oCMenu_Log::SetLogTopics` of the original (`nameLists` in `lib/journal.js`, `journalLists` of `rules.configure`).

The questions (`IsHostile`, `CanSense`, `FreeLineOfSight`, `IsMonster`), the functions of the scripts and the places that the game comes to in every frame while they last (the messages of the AI, `EV_*`) get 3 ms of a frame together, and only for the characters within 45 m of the hero (the original engine runs the AI only of the near ones); after that the game does them itself in that frame, as without the plugins. An answer to the same question holds 250 ms, 2 s when it is about the character alone (`IsMonster`). The fields of an item that the plugins get are written in every call: a plugin changes its flags itself. When the hooks have let the game do a message of the AI, the same character comes to them again after 1 s. The game does a message of the AI also when a hook has done it itself (the hook needs the animations of the model of the old engine, which are not here); its result tells whether the message is over. For the hero the log tells what a hook of putting on did with the work of the game and which functions of the engine it called. A hook that asks `oCNpc::CanUse` itself (outside of the place of the game) gets the answer of the original engine: the conditions of the item against the attributes, the circle of a rune against the magic. Every 5 s the log tells how long the hooks took (`the hooks of the plugins took ...`) when it was much.

The function is called in the process of the plugins with the objects of the game: the hooks of all the plugins run, in the order that
they have hooked it, as on a PC. The original, which a hook calls in the end, gives what the game has computed for the same arguments,
and the answer of the module (`runtime.js`, `objects.js`) for other ones. At a place of the game (`places.wrap`) the game does its work
only when the original is called: a hook that does not call it keeps the game from doing it, as on a PC. The numbers that a hook gives
to the original go to the game (`original([...])` of `places.wrap`). What the game calls while it does that work goes to the hooks too,
as in the original (`EquipItem` calls `EquipArmor` and `AddItemEffects`), but not the same place again. Before the original runs, what
the hooks have changed in the characters goes to the game, after it what the game has done comes back to them. What the hook gives back
goes to the game, what it has changed in the characters too: the health, the mana, the maximums, the strength, the dexterity, the
protection and the AIVAR. A new place is a line in `CALLS` of `lib/hooks.js` and the name in `tools/union/hook_sites.py`. The program has spare
places that nobody asks yet (*Spare places* in [MODS.md](MODS.md)): a hook there needs only a new zip. The objects that a hook gets and that
the game does not have (a message of the AI, a spell, a damage descriptor, an info, a trigger) are made for the call at the places of
the fields of the original (`objects` of `lib/sites.js`, from the headers of gothic-api), with the table of the virtual functions of their class.
A place of the game itself (a savegame, a dialog) has no character: the object of the function is the one of the engine (the game, its manager). The hooks that the game
does not ask yet are in the state of a plugin with the names of their functions (`missing: oCNpc::EV_DrawWeapon, ...`), the log has all of them once.

### The keys of the plugins and their buttons on the screen

A plugin asks `zCInput::GetControlValueByName` for the key of a name in its settings. The table of the original is made with its input, which does not
run here, so `lib/keynames.js` answers with the English names of the original and with the ones that a plugin has added to the table itself. On a phone
the letters that the buttons of the game send (`A B C D L M Q X Z` and the digits) are for the plugins keys that no keyboard has: sneaking (`C`) would
open a window of New Balance. A button of the module can still press them (`combinationOf(text, true)`).

`lib/hotkeys.js` puts its buttons (the sprint, the combo, leaving out a scene) on the screen (`touch.buttons`, `touch.places` for all mods; a button whose place is taken goes to a free one of the first four):

The button of the combo is there while a melee weapon (or the fists) is in the hands and the app has `input.hold`: one tap holds the step to the left
for 25 ms, and 150 ms after the tap the action for 75 ms (the times that the player has found in New Balance). Everything lasts two frames of the game at
least. Its switch is in the settings of New Balance too, in the category of the gameplay.
A tap while it runs is one more after it. The weapon put away, a window, a menu or the death of the hero ends it.

| Button | There when | What it does |
|---|---|---|
| sprint | the scripts have `B_HOTKEY_SPRINT` | presses `KEY_SPRINT`; lit while `SPRINT_ACTIVE` is 1. When no plugin asks for the key in `HandleEvent`, it calls `B_HOTKEY_SPRINT` |
| summons (the third place) | a living creature with aivar 91 = `RX_SUMMON_ID` is within 60 m | four cards: `KEY_ATTACK_SUMMONS`, `KEY_SUMMON_CHANGEMOD`, `KEY_SUMMON_TELEPORT`, `KEY_RESET_SUMMONS`. The plugin keeps its own list of the creatures, and not every creature of this engine is in it: what has not happened after 300 ms is done by the module |
| NB: SnC | `RX_FMODE` of the scripts is not 0 (the hero grows from the damage that he does) | presses `KEY_SHOW_SNC` (`LSHIFT + Z`), the window of the plugin. Only its loop gets the key: not `HandleEvent` of the scripts, not a script that asks with `RX_KeyPressed`, not a hook that the engine runs before the loop, any of them could use it up. "Absolute SnC" (`isOldSnc`) has another window, without a mouse: it is known by the window alone, a finger is its mouse and "back" closes it. When no window comes, the log says why (who asked for the key, `singleStep`, the state of the hero) |
| NB: arrows, bolts | the hero wears a bow or a crossbow and the scripts have `EQUIPARROW`, `EQUIPBOLT` | a list of the kinds with their numbers, calls the function of the scripts |

`pointer.press(keys, event)` holds the keys down until the next frame of the plugins is over, with every other modifier up; the hooks of `HandleEvent`
get the key first. A key that a plugin has used (it clears the byte of the key itself) is up until the next press. Another key: `KEY_SPRINT` and the
others in `[KEYS]` of `Gothic.ini`; a button is turned off by `bButtonSprint`, `bButtonNB`, `bButtonSummons`, `bButtonCombo`, `bButtonSkip` = 0 in `[Union]` or in the page of
`UNION_ABI.DLL`. The log has `[button]` lines.

### Savegames from before an update of the modification

A savegame keeps the numbers of the symbols of the scripts, and a new `GOTHIC.DAT` moves them ("Cannot init ...: not an instance"). `lib/savesymbols.js`
needs no plugin. A savegame of 0.9.147 and later has the names of the functions and instances (`game/symtab`), so each has its new number by its name.
An older one knows the names of its variables and of the characters and items in use: a function is the symbol before its first parameter, and between
two known symbols the row of the kinds is compared, with one block of symbols added or removed. What is not sure gets no number. An item or a character
without one is looked for among the new symbols by its look (the fields that the code of the instance writes); an item that is not there any more is
left out, the routine of a character with a lost state is made again. The worlds that the hero has left are not written again, their numbers go
through `worlds/<name>.symmap`. The log has `[save]` lines.

### The window NB

`lib/nbwindow.js`: one button (the sixth place) for what the plugin has behind many keys. It opens with tiles, six on a page: an arrow beside the window or a finger that wipes to the side turns the page, also of a full bag of potions. The summoned creatures have a button of their own, which opens their orders at once; "back" goes to the tiles and from them out. It is there
when the scripts or the plugins have at least one thing of it besides the potions. The tile of SnC is grey where `RX_FMODE` is 0, the one of the druid where `RX_ISDRUIDWAY` is not 1 and no shape is known.

- calm creatures: `[AST] bHideBadFocus`, what `KEY_NOFOCUS_PEACEFUL_NPC_IN_FIGHT` (`LSHIFT + H`) turns. It is set as a setting of the player, the plugin reads it again at once and it stays
- style of fighting (`lib/nbtools.js`): `RX_QUICKPANEL_CHANGEANIM` takes the number from `RX_QUICKPANELSUBINDEX`, written by `UNION_QUICKPANEL`. Skill 30, 60, 90 for the styles 1, 2, 3; with `RX_ISFULLSNC`
  also `RX_GETLEARNEDANIMLEVEL_ASNC`. `RX_LASTANIM_1H` and `_2H` say which one is used. With the addition of the plugin where the player puts the styles together (`RX_ISEXP1SCRIPTSACTIVE`) it is `RX_QUICKPANEL_CHANGEANIMNEW`
- tools: `RX_QUICKPANEL_TORCH`, `_LIGHTER`, `_WEAPONSHARP`, `_SLEEPBAG`, `_FISHING`, `_RESSURECT`
- recipes: `KEY_CRAFTREC` (`C`), a window like the statistics (`lib/windows.js`). Gifts of the gods: `KEY_KARMA_MENU` (`LCTRL + F1`), a window with a mouse, opened as the one of SnC
- wisp: calls the one of the amulet, as the tab and `LSHIFT + F5` do (`lib/summonedwisp.js`); grey without the amulet. When it is there the tile opens a page: what is left in the location (`lib/wispsight.js`), to talk
  (also `KEY_MONSTER_DIALOG`, `LSHIFT + C`), to send it away, and with `RX_WISPSHOWPERMPLANTS` the things that it shows. The world is looked through while this page or the dialog with the wisp is open, 4 ms of a frame
- druid: the shape of the rune is the variable `RX_DRUID_CURRENTTRFINDEX`, written by `UNION_DRUID_SHAPE` (put into the scripts when they are loaded), learned ones have `RX_DRUID_TRF_1`..`9` = 1.
  *OPISY PRZEMIAN* opens the window of the plugin (`KEY_OPEN_DRUID_MENU`); in it a finger up or down goes through the list and a tap chooses
- the size of the window is `[Union] iNbWindowSize` (60 to 140 percent), the one of the button is in the editor of the buttons
- the game cuts every place and size to whole pixels, so the strips of the icons and of the round corners are put on the pixels first. The picture is given again only when it has changed or after 200 ms

### Summoned creatures that do not come

The state `ZS_MM_RTN_SUMMONED` sends a creature straight to the hero, and a big one goes round and round at stairs and doors. `lib/followers.js`: one that is more than 7 m away (or on another floor
and not seen) and has stayed within 4 m for 5 seconds is put on the way the hero has come, where there is a floor and room for its body. Not in a fight, a talk or in water. The log has `[followers]` lines.

### The quick wheel

`lib/wheel.js` needs no plugin. `[Union] bButtonWheel` = 1 turns it on (0 without it): the row *Quick wheel* in the list of the plugins, or the switch in the category of the gameplay of New
Balance. Its button takes the seventh place. An empty place opens the bag (only things that can be used, in tabs and pages), a full one uses its thing: `useItem` of the hero, once; a hero that
runs is stopped first. What is worn already stays on. A rune or a scroll is put among the ready spells and comes into the hand with `UNION_READY_SPELL` (`AI_ReadySpell`). The pictures are the models
of the things (`screen.models`), `UNION_ITEM_LOOK` tells `VISUAL`, `MATERIAL` and `INV_ROT*`. Both functions are put into the scripts of the game when they are loaded; without them there are names,
and a spell is only among the ready ones. What lies on the wheel is kept in the storage of the module for each modification, by the names of the instances. The log has `[wheel]` lines.

### The help

`lib/helpwindow.js`: the help of New Balance is used with the arrows too. The plugin writes `RX_STR_HELP_SHOW_START` and the key in the corner once in a game
(`RX_HELPSHOWN`); a tap on it (`touch:world`) presses `KEY_SHOW_HELP`. The row *Menu pomocy* in the category of the interface of the settings of the mod does the same
at any time after the first talk with Xardas (`RX_XARDASFIRSTDIALOG`, the condition of the plugin). The window is known by `RX_STR_HELP_MENU` over a column of subjects: a tap on a
subject presses up or down as often as needed, a swipe or a tap on a half of the page the arrows, "back" is Escape. The log has "the help of the plugin".

### The settings of a new game

`Game_Init` of New Balance writes the settings of a new game (`bOptionSNC`, `bOptionLP`...) as they are normally. In the original this is before the menu, here it is when the scripts are there, so
after it. During it, for a new game, `options.starting` keeps every setting that is in the file already; one that is not there is written. The log has "a new game keeps what the menu has shown".

### A window that is used with the arrows

Some windows of the plugins have no mouse. `lib/windows.js` has a table of them: the menu of the game that the window stands in for, its key, the pictures it
is known by and the keys it is used with. There are three rows, the statistics of New Balance (`KEY_MAINSTATS`, normally `B`), and two that only the window NB opens: the recipes and the shapes of a druid. When the game is about to open
`MENU_STATUS` (`menu:open`) and the scripts have `REFRESHSTATUSMENUDATA`, the menu stays closed and the plugin gets its key. The plugin has its own
conditions (no weapon in the hand, no mob). When its window does not come in 40 frames, the next press opens the menu of the game. A finger is turned into keys:

- a tap on a tab, or a swipe to the side: the arrows left and right
- up and down: the arrows up and down, with Shift when the way is long, until the texts on the screen have moved as far as the finger
- the button "back": Escape

### The menus of a new game

New Balance writes the difficulty in its hook of `zCMenu::HandleEvent`, by the name of the menu that is open (`MENU_OPTIONS_GOTHIC`,
`MENU_OPTIONS_NIGHTMARE`...). At `menu:open` the module makes a `zCMenu` with this name, answers `zCMenu::GetActive` with it and calls the hooks with the key 0.
Then the settings of the plugins are written to `Gothic.ini` at once, because the menu shows them from there. After that the file has the word: what the
player changes in the menu comes after what a plugin has written.

The game gives the name of an option the left half of the screen, and the names of New Balance are sentences. When a name of a page has no room there,
`lib/menupage.js` draws the rows (`menu:paint`): the controls at the right edge, the name before them in one or two lines.

### Effects and animations of the plugins

`oCVisualFX::CreateAndPlay` with a character as the origin: the game plays the effect with `Wld_PlayEffect` (`lib/scriptfx.js`). A mod can call
only functions of the scripts, so two small ones are compiled into the scripts of the game when they are loaded. The same effect of a character
is not begun again within a second, at most 4 begin in a frame, and all of them with a name are stopped 15 s after the last one has begun. The plugin gets 0
instead of an object. An effect at a place without a character is not played. `zCEventManager::OnMessage` plays the animation of an
`oCMsgConversation` with `EV_PLAYANI`; the other messages of the plugins are dropped, as the game has its own AI.

The other functions of the engine that only the scripts can call go the same way (`lib/scriptcalls.js`): `oCNpc::CanSee`, `StandUp`,
`CreatePassivePerception`, `SetTalentValue`. The particles that a plugin makes itself (`zCParticleFX::Load`, a `zCVob` with them as its visual, `CreateParticles`) are played once by
`effects.add` at the place of the vob; the nodes of the hands and of the head (`zCModel::SearchNode`) are where a man has them. `SummonNpc`, `SpawnNpc` and `DeleteNpc` use `npcs.spawn` and `remove()` of a character.

A monster of a mod begins with `Npc_SetToFistMode` and may be told to put its weapon away (`AI_RemoveWeapon`). Its model has no animation
for it, and the game would wait for ever, so `lib/beasts.js` takes the fists down at once, as the original engine does. The queue of its AI
is emptied by that (`setPuppet`); what the script orders after `AI_RemoveWeapon` stays. `[monster]` in the log tells the targets and fights.

A plugin may also give a blow of its own: it calls `oCNpc::OnDamage` (New Balance: the explosion of a bolt, some frames after the hit). It goes
through the hooks of `oCNpc::OnDamage_Hit`, or takes the damage without the protection when there are none; the victim falls, or feels it
(`PERC_ASSESSDAMAGE`). `[hit] a plugin hits ...` in the log. The things that a plugin makes for it work too: `new oCVisualFX` with `Init` and `Cast` is
played by the game (a character: `Wld_PlayEffect`, a place: `effects.visual`), `zsound->PlaySound3D` at its place, and
`zCBspBase::CollectVobsInBBox3D` gives the characters in a box (`lib/shots.js`).

The damages of the attacker itself (`oCNpc::damage`) are in its memory when it has no weapon (`objects.ownDamage`): New Balance adds them once more
for some guilds. With a weapon they are 0 there, because the list of the game has them already.
A hook of `oCNpc::OnDamage_Hit` may do the whole hit itself, without the original (New Balance does). The health that it takes goes to the
game, and so do the knock-out and the death that the plugin decides (`oCNpc::DropUnconscious`, `oCNpc::DoDie`, `StartAIState` with
`ZS_UNCONSCIOUS` or `ZS_DEAD`): the game does them when the function of the plugin is over. After such a hit the game also does its own hit,
for the stumble, the blood and the sound, and its loss of health is left out. The log has a line `[hit]` for the hits of and on the hero.

A shot comes to the hooks as in the original (Gothic 2): `aryDamage` is empty and `pItemWeapon` is the arrow or the bolt with the damage of the
bow (`munitionOf` in `lib/objects.js`). The hook adds the dexterity, or the strength for a thing with `ITEM_CROSSBOW`. The list of the game has the
damage and the attribute in one number, so it is put back when the original runs: the numbers of the game stay the same, with what a hook has added.
The dice for the chance to hit are thrown before `oCNpc::OnDamage`: a shot that misses does not reach the hooks. An older APK does not tell the
arrow, there the list stays full and `pItemWeapon` is 0.

The objects of the things in the bags have all fields of `C_ITEM` (weight, damage, its type, protection, texts), read with `lib/itemdata.js`: what is
worn at once, the rest of the bag of the hero a few milliseconds in every frame. What the game or the plugin has written there stays. New Balance
counts the bleeding from the worn weapon and the cost of the stamina from the weight of the armor.

Such a hook counts the damage from the object of the attacker, so the object has `hitChance`, `damagetype` and `guildTrue`. JavaScript cannot ask
the game for the first and the last one: the small function `UNION_FIGHT` in the scripts gives them (`lib/scriptcalls.js`), read again after a
second and before a hit. A plugin that writes another chance there (SnC of New Balance: the hero learns by his blows) changes it in the game too,
with `UNION_HIT_CHANCE`. Gothic 1 has no chances in `C_NPC`. `pItemWeapon` of the descriptor is the weapon in the hand for a blow; it is 0 for a
fist, a spell and a shot, whose damages are in `aryDamage` already. A blow that misses its chance does only a small part of the damage, as in Gothic 2.

The state of a character (`oCNpc_States`: the function of the scripts, its index, valid) is painted with the character. The animations that it plays
now are in its model when a plugin asks for the model (`oCNpc::GetModel`, read once in a frame): name, number, layer and frame. New Balance chooses
the style of a fighter from both. `zCModel::StartAni` plays an animation by its name, its number or its object, but not from the hook of a message of
the AI (`EV_AttackForward`, `EV_DrawWeapon`...): the game does the work of the message after the hook, with its own animations. The speed of all
animations of a model (`zCModel::timeScale`) goes to the game after `oCNpc::ProcessNpc` with `npc.setModelSpeed` (rounded to 2 %; an older APK has
no such function, there the speed stays normal). The speed of one animation (`fpsRate`) is not taken over.

The stamina of New Balance is counted by the plugin from the numbers of the animations in `oCAniCtrl_Human` (`lib/tables.js` has the names of the
original program, those of the fight are copied for the weapon in the hand). For the hero the hook of an attack is asked once for each blow, with
a new message: when it refuses (it has begun no animation and has not called the original) there is no blow. In a run or a series the game goes
first, because it decides whether the press was in time, and the hook pays when a blow has begun.

The bars that the scripts show with `Bar_SetShow`, `Bar_GetShow`, `Bar_SetBarTex`, `Bar_SetValue` and `Bar_SetMaxRange` are drawn by
`lib/statusbars.js` in place of the plugin, which would draw the life and the mana a second time.

The plugin of New Balance moves its bars with Shift+V (`KEY_BARS_SETTINGS`): the keys 1 to 8 choose the life, the stamina, the mana, the icons, the size of the bars or one of the three texts, the arrows
move it, and `[AST] healthBarPositionX`, `healthStringPositionX`, `barSizeX`... keep it. `lib/barplace.js` does the same with a finger: the row *Ustawienie pasków* of the category of the interface, or
Shift+V. The places are in the storage of the mod (`bars`, 0..8192 of the screen), not in these settings: they are pixels of the screen of a computer. While nothing is moved the game draws the life and
the mana itself; then `hud.configure({ hideBars: true })` leaves them out and `barplace.js` draws them. A text stands over the middle of its bar, as in the plugin, until it gets a place of its own.
The bar of the experience (`lib/xpbar.js`) draws itself and asks `own(id)` for its place and the ones of its three texts; a number set in the options of its plugin takes the place of the finger again.
As in the plugin one thing is chosen first: the place or the size, of the bars or of the texts, and only that can be changed then. A place and a size are kept one without the other.
The icons of the effects cannot be moved yet.

The scripts for the death of a boss (`AI_OnDead_<instance>`, `AI_OnDead_Common`) are called by the plugin: `ZS_DEAD` calls its function
`RX_CallOnDead(other, self)`. The first call of each function of the scripts by a plugin is in the log: `[script] a plugin calls ...`.

### The files of the engine

A plugin makes a file of the engine (`zfactory->CreateZFile(name)`, `new zFILE_VDFS(name)`, a `zFILE_FILE` on its stack) and asks
whether it is there, or takes the name of a world apart: `UNION_ABI` of New Balance counts the pictures of the loading
(`/_work/data/textures/_compiled/LOADING_NEWWORLD_01-C.TEX` ...) so. `lib/files.js` answers the makers and the virtual functions of
both classes, with the tables in the order of the program (`sites.js`; MSVC puts the functions of one name together, the last one
first: `Exists(zSTRING const&)` before `Exists()`). A file is there when the game has one of its name in its volumes or folders
(`screen.hasImage`). What is in a file is not read: `Open` fails.

A plugin of Union 1.0 is loaded with the real `Shw32.dll`, which places its hooks. It gives a list of functions to the core
(`Game_Entry`, `Game_Init`, `Game_Loop`, ...): `union.event(name, number)` calls one of them. The mod does it when the game starts,
when the first world is there and in every frame. The numbers are the places in the table of the core
(`unionvm.h`). zSTRING and the memory are the original code of the exe (`union.allow`), the
settings (`zCOption`) answer what is set in the tab Union, then `Gothic.ini`, then the default, the symbols of the scripts come from the game. A character keeps one address
as long as the world stays, because the plugins remember it.

Functions of the engine that call nothing virtual and nothing of Windows run as they are in the program of the player, on the objects of the
mod (`own` in `tables.js`). The other code of the engine does not run. A call of a function without an answer is an error of the plugin: the place
is switched off and the game goes on as without the plugin.

The function of an event is a list of calls (the loop of `UNION_ABI` has about 110). Each of them is a part of its own: when one fails, the VM takes the
stack and the registers back to where it was called, goes on after it and does not call it again. Three failures at most are told of a plugin
(`union.failures`), with the places that called it. A window over the whole screen that does not change for 3 s is not drawn when a part of its plugin is off:
it is a fade that nobody ends.

Functions of the engine that are not done here (`empty` in `tables.js`) do nothing and give back 0, an empty text or an empty vector. The log names each of them once.

A window with the picture of a cursor means that the plugin wants the mouse: `touch.pointer(true)`. A tap is `GetCursorPos` and `GetMouseButtonPressedLeft`, a swipe the
wheel, "back" the key Escape. When the window is still there 20 frames after Escape, it is not shown until the plugin opens it again.

The loop runs about 60 times in a second at most, and less often when it takes more than a third of the time. The log tells after 600 frames how long it takes.
A new game sends the events 6 and 7, a savegame 8 and 9, another world 10 and 11 (`savegame.game()` tells which it is). What a plugin writes with
`zCOption::Write...` goes to `Gothic.ini`, but not in the sections that OpenGothic reads itself (`OURS` in `options.js`).

## The object `union`

`scripts()` → `[{name, where, path}]` (the `.D` and `.SRC` files of `System/Autorun`), `source(name)` → the text of a `.D` or `null`,
`ninja()` → `[{name, where, path}]` (the patches of Ninja, `Ninja/<NAME>` in a volume), `patches()` → `[{name, where, path}]` (the `.patch` files),
`text(path)` → a text of the plugins by its path (`SYSTEM/AUTORUN/SUB/A.D`, `NINJA/PATCH/CONTENT_G2.SRC`, `SYSTEM/UNION.PATCH`; the folder of the game
first, then the volumes) or `null`, `open()` → `false` without the program of the game, `list()` → `[{name, where}]`, `load(name)` → `{name, base, size, patches: [[address, size], ...]}`,
`define(address, {args, cdecl, fastcall, float}, fn)` (`fn(this, ...args)`, a fastcall `fn(this, edx, ...args)` with `args` the ones on the
stack, before the plugins are loaded), `allow(address[, end])` (the original code of
this function or of this range may run), `event(name, number)` → the new patches or `null` (the plugin has no function for it), `call(address, ecx, ...args)`, `callFast(address, ecx, edx, ...args)` (a `__fastcall` of the engine), `run(start, stop, {eax, ecx, edx, ebx, esp, ebp, esi, edi})` → the registers,
`failures(from)` → `[{plugin, place, why}]`, `cursor(x, y)` (the mouse in pixels), `setting(section, name)` → the text in `Gothic.ini` or `null`, `keepSettings([[section, name, value], ...])`,
`file(name, content)` (a file that the plugins find in any folder, it is not on the disk), `isPatched(address, size)`, `alloc(size)`, `free(address)`, `str(address[, text])`, `u8`, `u16`, `u32`, `i32`, `f32` `(address[, value])`.
`watch(symbol, address, count)` puts the numbers of a variable of the scripts to an address, `pull()` and `push()` carry what has changed to the
memory and back, `restore()` forgets what a plugin has written before it failed, `ints(address, count)` reads many numbers at once. `measure(on)` begins or ends to measure the plugins and gives what was
measured until now: `{instructions, answers, ms, by: [[address, count, ms], ...]}`, `null` when it was off. `union.follow(address, npc, count, back)`: the variables of a character (AIVAR) that stand at the address; what the game has changed goes there, with `back` what a plugin has changed there goes to the game → how many, `null`: the character is not there. `union.follow(address)`: not any more. `version` is 8 (7: no `follow`, 6: no `measure`, 5: no `callFast`, 4: no fastcall).
What a plugin does wrong is an `Error`.

The process of the last `open()` and the scripts of Ikarus have one memory, as on the PC (new APK, docs/IKARUS.md, "The addresses"): `u32`,
`str`, a plugin and its code read and write the blocks of Ikarus (`0x1000000..0xF000000`, `0x30000000..0x6FFF0000`), and a script of Ikarus
reads the program and the objects of the plugins. A character has a writable `pointer` (`npc.pointer`): the address of its object in the
memory of the plugins, which `lib/objects.js` gives to it, so `MEM_InstToPtr` and `MEM_PtrToInst` of Ikarus work with the same object.

## The scripts of the game and the plugins

A plugin gives functions to the scripts with `zCParser::DefineExternal`, in `Game_DefineExternals` (event 16). They are remembered (`lib/externals.js`), and
when a script calls a function that OpenGothic does not have, the one of the plugin runs with the same arguments (`scripts.define`). One that fails is off
until the mod starts again; the script gets 0, as without the plugin.

`lib/symbols.js` has the variables of the scripts as `zCPar_Symbol`: a plugin reads and writes the number at its place, `zCParser::CallFunc` calls a function
of the scripts. A plugin with a class of its own for the characters (`oCObjectFactory::CreateNpc`) makes them itself, the mod fills in the fields.

The roles `SELF`, `OTHER`, `HERO`, `VICTIM` and `ITEM` are instances without elements (count 0) in the compiled scripts. A plugin keeps them and gives
them back, so they must never be missing: a lost `SELF` makes every `Hlp_GetInstanceID(self) == ...` of `ZS_DEAD` true.

A plugin may read the texts of a modification (`*.ini`, `*.txt` in `System`, `_work` and `Data`) and ask whether a file is in the archives of the game
(`vdf_fexists`, `vdf_searchfile`). New Balance checks its version so.

`tests/mods/scripts_run.cpp` runs the real scripts of a modification (`GOTHIC.DAT`) with a real plugin, without the game:
`scripts_run . Gothic2.exe UNION_ABI.DLL GOTHIC.DAT dead:OGRE born:NONE_100_XARDAS talk:DIA_XARDAS_FIRSTEXIT_INFO frames:200`. It tells when a function
of the plugin has lost `SELF`, `SCRIPTS_PUT=1 ... call:STARTUP_NEWWORLD` makes all characters of a world. It is built with the headers of the game and
ZenKit, with `-fno-access-control`. `load`, `new` and `level` go to another game or world, `tap:X,Y`, `swipe:X,Y,Y2` and `key:Escape` use a window (`call:POTIONALCHEMY_S1` opens one), `SCRIPTS_DRAW=1` prints what is on the screen, `SCRIPTS_INI="bShowFPS=0"` sets
settings of the section `AST`.

`UNION_LOADING=1` plays the loading of a new game in a second thread with 1500 characters.
`UNION_CALLS=1 union_run ...` calls every function that a plugin gives once and tells which of them fail.

## The scripts of the plugins: zParserExtender, Ninja and `.patch`

On the PC the plugin `zParserExtender` compiles the `.d` and `.src` of `System/Autorun` into the parsers of `Gothic2.exe` in the memory, Ninja does the same
with the patches `Ninja/<PATCH>/` of the volumes, and Union writes the `.patch` files into the program. Here the module Union does it in JavaScript, the
engine of OpenGothic and the files of the game are not changed for it:

- `lib/compiler.js`: a compiler of Daedalus with the bytecode of the original compiler (the order of the operands, the references, the calls). It knows
  what zParserExtender adds: a hook with `MergeMode` (the object of the same name gets the new code, the old one is `NAME_OLD`, a second hook makes the
  first one `NAME_OLD@1`), `namespace A { }` and `META Namespace`/`Using` (`A:B:f`, `:f` is one higher), `while`/`break`/`continue` with `NativeWhile`,
  `extern` (only when the name is not there). In the texts of this module a function may be without a body (`externals`): JavaScript answers it. The files of one script (a `.src`, a patch of Ninja) go in all or not at all; an error names the file
  and the line. A hooked function or instance keeps its symbol, every `BL` to its old code goes to the new one, `NAME_OLD` has copies of its
  parameters and locals. Ninja replaces without `NAME_OLD`.
- `lib/autorun.js`: what is compiled. zParserExtender: the files of `System/Autorun` itself, the `.d` of its subfolders only for `After`
  (one that is missing: the script is not compiled), `META Parser` (Game when there is none), `Engine` (`G1`, `G2` without the addon, `G2A`), `Mod`
  (the volumes of `[FILES] VDF` of the ini of the modification), `[zParserExtender] MergeMode` (on) and `NativeWhile` (off) of `Gothic.ini`.
  Ninja: the patches from the oldest volume, `Content_G1.src`, `Content_G130.src` or `Content_G2.src` for the scripts of the game, `Menu`, `PFX`,
  `SFX`, `VFX`, `Camera`, `Fight` with the postfix or without it. `NINJA_VERSION` (2000), `NINJA_MODNAME` (the name of the ini of the modification,
  `GOTHICGAME` without one), `NINJA_PATCHES` (0) and `NINJA_ID_<PATCH>` are made or filled, `Ninja_<PATCH>_Init()` runs after `Init_Global` (in Gothic 1
  after `Init_<world>`): a hook of these functions.
- `lib/unionpatch.js`: the `.patch` files (`System/*.patch`, `System/Autorun/*.patch`, both also in the volumes; the files of `lib/patchinfo.js` in
  `System/` of a volume are asked for by the mod, the program of 0.9.8 does not list them). `#engine [G1, G2A]` (the program that the plugins run in:
  `GothicMod.exe` 1.08k or `Gothic2.exe` 2.6, a comment may follow), `#patch [Name]`, `#disable [Name]`, the variables of a patch (`INT begin = 0x...`),
  `IF`/`ELSE IF`/`ELSE`/`END`, the options `@FILE:SECTION:Key` (only `GAME`, Gothic.ini, is known; an option that is not there is 0, as in Union),
  `@address` as a read of the memory, and the writes `HEX`, `INT`, `FLOAT`, `BOOL @address = value` with an address as a number or
  `ZenDef(g1, g1a, g2, g2a)`. Only the data goes into the program in the memory of the DLL plugins, before the plugins start. A patch that changes
  code (a write into a section of code of the program, `#assembler`, `CALL(...)`) is not written: OpenGothic does not run the old engine, and the
  mod answers the functions of the engine from their first bytes, so a jump of a patch there broke the plugins (`Union.patch` and `CreateNpc` of
  `UNION_ABI`, 0.9.8). `lib/patchinfo.js` tells what the known patches do; the ones that change the rules of the game are made by
  `lib/patchrules.js` in `combat:attributes` (`DAM_DEX_OwnerGuild` and `STR_CROSSBOW` of New Balance).

The engine gives the scripts of a DAT while it is loaded, before its machine is made: the event `parser` `{name, file, engine, mod, vdfs}`
(`name` GAME, SFX, PFX, VFX, CAMERA, MUSIC, FIGHT; MENU.DAT is loaded before the mods start, its scripts are the menus of `lib/menus.js`) and the object
`parser` (`common/scripting/game/game_parser.cpp`) for the handler of it: `symbols()` → `[[name, type, flags, count, parent, address, rtype], ...]`,
`table()` → `{names, data}` (the same in an `Int32Array` of 6 numbers for each symbol, since 0.9.8), `value(index, at)`, `code()` → an `ArrayBuffer`,
`apply({base, renames, symbols, values, addresses, parents, code})`. Without a mod with a handler the DAT is loaded as before. A handler may take 20 s
instead of 400 ms, and the mods may have 384 MB more memory while it runs (since 0.9.8; after it the memory that is let go is collected and the limit is
192 MB again).

The compiler keeps the symbols of the DAT in a table and makes an object only of the ones it takes or makes (`Script` in `lib/compiler.js`). The code of the DAT is gone through once, after all the scripts (`relink`), not for each of them. The 270 000
symbols of New Balance took 219 MB of the memory of the mods in 0.9.7, more than the limit; now they take 83 MB with `symbols()` (the APK of 0.9.7) and
28 MB with `table()`. The scripts are compiled at every new game and every load of a savegame;
the row **Scripts** in the tab Union tells what has been compiled, skipped (why) and what has failed (the file and the line), and turns it all off.

Not done yet: the new functions of the engine that zParserExtender gives the scripts (a script that calls one is not compiled: the name is not known),
`Ninja_<PATCH>_Menu`, `NINJA_SYMBOLS_START*`, the output units and the animations of Ninja, Ikarus and LeGo of Ninja (a patch that wants them is
compiled only when the scripts of the modification have them), the `Parser = Menu` of zParserExtender, `CompileDat` (no `.dat` is written).
The menus of the plugins (`lib/menus.js`) read the blocks `namespace NAME { ... }` (zUnionMenu.d of Union) since 0.9.8, and leave alone the scripts
that are not for the menu (zUnionTrigger.d and zUnionVob.d have no META, so they are for the game).

The functions of a plugin that change the objects of the world by their names are answered by the world of OpenGothic (`lib/worldvobs.js`, since
0.9.103, with `world.vob`): the ore of a vein (`RX_InteractMobOre`, it is kept in the name of the vein as the plugin does it), the locks
(`RX_LockChest`, `RX_LockDoor`, `Mob_SetLockedByName`, `RX_SetDoorKeyByCoords`, `Mob_RemoveAllItems`, `Mob_ScrambleContainers`), `RX_EnableTrigger`, `RX_ToggleVobVisible`, `RX_VobExists`; and
`RX_SetDialogNpc`, `RX_IsWaiting`, `RX_IsCastingSpell`; since 0.9.148 `RX_InsertVobTree`, `RX_InsertVobTreeParent` (the parent is not used), `RX_RemoveVobTree`,
`RX_CheckNpcStandsOnVob`, `RX_MoverIsActive`, `RX_SetMaterialCollision` (materials `NB_MAT*`) and `Vob_GetDistToVob`. A name that the world does not have is asked in the plugin. The answers that a plugin puts
into a dialog come with `oCInfoManager::GetInformation(int)` (G2 `0x702910`, G1 `0x664A00`), `oCInfo::AddChoice` (`0x703B20`, `0x665A50`) and
`oCInfo::RemoveAllChoices` (`0x703D70`, `0x665CC0`), see `lib/dialogs.js` and `scripts.info`.

The plugins see the world of OpenGothic: `oCWorld::SearchVobByName` (`lib/worldsearch.js`, since 0.9.8) answers with a vob at a point of the world
(a waypoint, a freepoint, a start point) of that name. `UNION_ABI` of New Balance looks for `FP_SWEEP_MANSION_005` and `FP_NW_NEWFORT_004` in
Khorinis and tells the scripts (`RX_CheckNwVobs`) that the file of the world is wrong when there are none: the red text "the file with the location
Khorinis does not fit the modification" of 0.9.7. Since 0.11.10 `MOB_EVT_TRAILER_17` too, an object of the mine of the orcs: the plugin (`0x100C0EA0`)
writes "the objects of the mine are damaged" when it is not at its place. Other objects have no answer: what a plugin writes into a copy would be lost.

`node --test tests/js/*.test.js` tests the compiler, the loader and the `.patch` files with a small machine of Daedalus (`tests/js/daedalus_machine.js`).

## What works

| Plugin | State |
|---|---|
| `ImproveWeaponDamageAssignment` | works in Gothic 1 and 2: a hit is stronger by the attribute that the weapon needs |
| `zNoFriendlyFire` | the hits work in Gothic 1 and 2: the hero and the members of his party do not hurt each other. Its part for the focus is not used |
| `Union_Wisp_h` (`Union_Ognik`) | works in Gothic 1 and 2, made by the mod itself (`lib/wisp.js`), so it needs neither the exe nor `Shw32.dll`. Shift+F5, *Ustawienia → Pluginy → Płomyk* or `ognik [on\|off]` in the console calls it and sends it away. It takes the things and the bodies in 20 m, as the settings of the plugin say. It is particles and a light, not a character: nobody attacks it and it is not in the savegame. After another world or a savegame it comes again |
| `zUtilities` | works in Gothic 1 and 2, made by the mod itself (`lib/tools.js`) with the pictures and the menu of the plugin: the colors of the names, of the chests, of the things and of the bookstands, the numbers and the icons of the damage, the numbers of the bars, the bar over the name, the protections, the labels of the inventory, the preview of the healing, the journal, the time, the arrows, the reminder to save, locks, dialogs, meatbugs, quick saves (the button of the phone; `F12` loads, `F10` stays the window of the mods), the speed of the time (the button of the speed). `QuickLoadAfterGameStart`, `SelectedDialogueColor`, the places of the bars and the console commands are not there |
| `Union_Adv_Inventory` | works in Gothic 1 and 2, made by the mod itself (`lib/inventory.js`) in the inventory of OpenGothic, with the pictures and the menu of the plugin: 20 categories, favourites, the latest items, marks of the new ones, a category chosen by the player, the search, the comparison of weapons, the history of what came and went, the looks of the slots. The mouse, the size and the place of the lists, the turning of the item and the items that must not be sold are not there |
| `Union_XP_Bar` | works in Gothic 1 and 2, drawn by the mod itself (`lib/xpbar.js`) with the pictures and the settings of the plugin: the bar of the experience, the level and the points for learning. On a phone it is between the bars of the life and of the mana. `Shift+H` hides it, when `enableHideMode` allows it |
| `SplashDamage` (`Union_AoEWeaponDamage`) | made by the mod (`lib/addons/rules.js`): a blow with a weapon hits the other enemies in reach too, for a part of the damage; the place `oCAniCtrl_Human::CreateHit` says when, `strike` of the character does it. Everyone may parry. Only enemies: the companions and the neutral ones are left alone, in the plugin they are hit |
| `FreeAim` | made by the mod: the bow, the crossbow and the spells that fly go where the camera looks, with the crosshair of the plugin. While a target is locked it is as always |
| `SoundDialogFocus` | made by the mod: the sounds around are quiet in a talk |
| `UnionPlugin_AcrobaticSwitch` | made by the mod: the other jump, with the animations of the plugin. A button on the phone, Shift+J on a keyboard (the plugin: Caps Lock) |
| `HackChest` | made by the mod (`lib/addons/hackchest.js`): a lock opens with strength, dexterity or magic. Three buttons while the player looks at it, the keys Y, Shift+Y, T. The animations are simpler |
| `Union_QuickLoot` | made by the mod (`lib/addons/quickloot.js`): takes at once what the player looks at, with a list of it. A button, the key V. The plugin goes on in every frame while its key is down, so one tap of the button gathers all in the range (`Range`, an option of this mod: before the hero as on the PC, 3 m or 5 m around). What belongs to somebody, chests and the unconscious only when the player looks at them. A chest with a trap or a script is opened as always |
| `zMarkItems` | made by the mod (`lib/addons/markitems.js`): pictures for unread documents, new things and more of the same |
| `zMiscUtils` | the most of it, made by the mod (`lib/addons/miscutils.js`): the number and the description in the names, used keys, the journal, the length of an hour, side steps, the skip of a talk, the sprint over the other animations. `FastFood`, `PrintZenFocus`, `CorrectModelFocusNamePos` and `PostLoadDelay` are not there |
| `zTorchControl` | made by the mod (`lib/addons/torch.js`): a button for the torch (G), a torch back after a teleport, far torches go out. The burning torch is in the savegames of OpenGothic already |
| `MSAPISynthDialogs` | made by the mod (`lib/addons/speech.js`) with the synthesizer of the phone (`tts`). The language and the volume are in the settings of the phone |
| `BassMusicController` (New Balance) | made by the mod (`lib/addons/bassmusic.js`): the MP3 files of its scripts (`BASSMUSICCONTROLLER*.D`, Parser = Music) play in the zones of the music, by day, by night and in a fight, with its settings: the music goes on after a fight, no music of a fight, more files of a zone, quiet in a talk. The game reads the files with `music` (an APK from 0.9.123). Not here: the reverberation, `SYS_MENU` (a WAV file) and `Ext_Bass_PlayMusicOnce` |
| `Fast Forward` (a mod of Quple, not a plugin) | a part of the mod: the button that makes the game faster. It is in the list with the plugins, its switch works at once |
| `Union_TimedOverlays`, `Union_Hotbar`, `zFastSaveLoadGame`, `FixSoundManager`, `DMusic8`, `GothicRichPresence`, `zParserExtender`, `zViewExtender` | not needed: OpenGothic does it itself, or it is only a library or a thing of a computer; the scripts of zParserExtender are compiled by the mod, see [the scripts of the plugins](#the-scripts-of-the-plugins-zparserextender-ninja-and-patch) |
| `EngineFixes`, `zBugFixes`, `Gothic1_Fix`, `UnfuckedFlyingCreatures` | not loaded: they repair errors in the code of the original program, which does not run here. An error like that in OpenGothic is to be repaired in OpenGothic |
| `zBinkFix` | not needed: OpenGothic plays the videos itself |
| `zCredits`, `zVideoSubtitles`, `zLocalizedLogEntries` (The Chronicles of Myrtana) | not needed: their places are in functions of the original program that do not run here |
| `zUnionUtils` | not needed: it repairs the window of the original program |

A modification with LeGo in its scripts (`LeGo_Version`, `lib/lego.js`) keeps the camera, the loops of the characters, the armor rule, the lists of
the journal and the pointers of Ikarus as they are without Union: OpenGothic answers LeGo itself. The hooks of the plugins work there as everywhere.

In The Chronicles of Myrtana (`GothicJS.modification`, `RULED` in `index.js`) the program itself does what their scripts need (`common/game/compatibility`).
The rules of this module for the game stay out there, or both would do the same: `movers`, `engineways`, `guides`, `hitrules`, `sight`, `fightreach`,
`waypoints`, `fightmoves`, `mobstates`, `mobtries`, `moverparts` and `doors`. The plugins with their hooks, the wheel, the bars and the settings are there.

To make the next one work: its missing hooks are in the tab Union and in the command `union` of the console, with the names of the
functions of the engine. A function that OpenGothic does too gets its place in `lib/hooks.js` (above): then it works for every plugin
that hooks it. A `CALL` in the middle of a function needs the piece of the engine in `engines.js`, as the damage of `OnDamage_Hit`.

`tests/mods/union_run.cpp` runs real plugins one by one in a pretended world and tells where each of them stops: the next thing to write.
It also lets the original code read the objects and compares. The files of the game are not in the repository, give it your own:
`union_run . Gothic2.exe plugin.dll...`

Test: `tests/mods/union_test.cpp`, see `tests/mods/README.md`.
