# Mods in JavaScript

OpenGothic runs mods written in JavaScript ([QuickJS-ng](https://github.com/quickjs-ng/quickjs), ES2023, modules and `async`/`await` work).
Every mod runs in a **context of its own**: it has its own global objects, so mods cannot see or break each other. A mod can be started, stopped and reset in the game without restarting it.

The API is made to be close to GothicJS, but it is a separate implementation.

## Installing

| Platform | Where |
|---|---|
| Desktop | a folder or a `.zip` file in `mods/` in the working directory of the game (it is created at the first start). All mods found there start with the game, unless they are switched off in the menu of the mods. |
| Android | *Mods* in the launcher: **Add a mod (.zip)**, a switch chooses the mods that start with the game. The files are in `Android/data/<app>/files/mods`. |

`F10` in the game opens the **menu of the mods** (Android: *settings → MODS*):

* **Mods**: *Start/Stop*, *Reset* (the context is created again, the files are read again), *Auto* (the mod starts with the game), *Rescan*.
* **Console**: the output of the mods and a line of commands. `help` lists the commands; `mods`, `start <id>`, `stop <id>`, `reset <id>`, `enable <id>`, `disable <id>`, `eval <id> <code>`, `clear` are built in, mods add their own. `mod.command` calls the command of one mod.

Keys: `Tab` changes the tab, `Up/Down` the mod, `Enter` starts or stops it, `R` resets it, `E` switches *Auto*, `Esc` closes the menu.

## A mod

A mod is a folder, or a zip file with the same content (`manifest.json` may be in the root of the archive or in its only folder):

```
my-mod/
  manifest.json
  index.js
  lib/helpers.js
```

```json
{
  "id": "my-mod",
  "name": "My mod",
  "version": "1.0.0",
  "author": "Me",
  "description": "What it does",
  "main": "index.js",
  "type": "script",
  "apiVersion": 1,
  "game": ["G1", "G2"]
}
```

* `id` - letters, digits, `_`, `-`, `.`. Required, unique.
* `main` - the first file. `type` is `"script"` (default) or `"module"` (an ES module, `import "./file.mjs"` works).
* `game` - the mod starts only in these games. Without it the mod is for all of them.
* `apiVersion` - the mod is not started by an older host.

Files are loaded with `require("./lib/helpers.js")` (CommonJS, `.js`/`.json`, `index.js` of a folder) or with `import`. **Paths cannot leave the mod.**

A script that works for longer than 400 ms in one call (or 4 s at the start) is stopped, and the mod gets an error. The memory of all the mods is limited too.

## Globals

### `GothicJS`
`GothicJS.version`, `GothicJS.api`, `GothicJS.game` (`"G1"`/`"G2"`), `GothicJS.platform` (`"android"`, `"windows"`, `"linux"`, `"macos"`), `GothicJS.mod` (`id`, `name`, `version`, `author`). `GothicJS.restart()` starts the mod again in the next frame.

### `console`
`log`, `info`, `warn`, `error`, `debug` - print to the console of the game.
`console.registerCommand(name, handler, help)` - the handler gets `{args: string[], raw: string}`. `console.unregisterCommand(name)`.

### `events`
`events.on(name, fn)` → id, `events.once(name, fn)`, `events.off(name[, fn|id])`, `events.emit(name, data)` (for the events of the mod itself).

| Event | When | Argument |
|---|---|---|
| `ready` | the script has run | - |
| `shutdown` | the mod stops or is reset | - |
| `tick` | every frame | `{dt, time}` (ms) |
| `world:change` | another world | `{from, to}` |
| `player:damage` | the health of the player fell | `{damage, health, maxHealth}` |
| `player:death` | the player died | - |
| `key:down`, `key:up` | the keyboard | `{key}`, like `"A"`, `"F1"`, `"Space"`, `"Return"`, `"Up"` |
| `game:loading` | the loading screen opens: a new game, a savegame or another world. `gameStart` is `false` for all of them, as the original gives it (it is true there only at the start of the program). The handler may set `picture` to another one that the game has. `world` is the file of the world in capitals (`NEWWORLD.ZEN`) | `{world, gameStart, picture}` |
| `menu:open` | a menu of `MENU.DAT` is about to open: by a key or a button of the game (`MENU_MAIN`, `MENU_LOG`, `MENU_STATUS`), or from another menu. `open = false`: it does not open, the mod shows something of its own | `{name, open}` |
| `menu:paint` | a page of the options of a new game or of a mod is drawn (touch interface, not the panel of the settings), in every frame. A mod that sets `items` (as for `screen.draw`) and `control` draws the rows itself. A row is `{type, label, text, names, value, y, height, selected, enabled}`: `type` is `slider`, `choice`, `key` or `button`, `names` are all the values (`a\|b`). `texts` is what the page says beside its rows, `hint` the one of the chosen row. `control` is `{x, width, middle}`: where the sliders are, and the middle of the choices (a tap on the left of it takes the value before). All places are 0..8192 | `{name, title, hint, rows, texts}` |
| `combat:hit` | a hit (a weapon, an arrow, a spell that hurts) before it does anything. The handler may set `allowed` to `false`: then the hit does nothing. `type` is the mask of the damage | `{attacker, victim, type, allowed}` |
| `combat:damage` | a hit, just before the health falls. `value` is 0 when the protection has stopped it, `type` the mask of the damage, `x, y, z` the feet of the victim | `{attacker, victim, value, type, critical, height, x, y, z}` |
| `player:use` | the player has read a book or used a thing | `{function}`: the function of the scripts in upper case |
| `hud:focus` | every frame while something is in the focus. The handler may set `color` (of the name), `nameIcons` and `barIcons` (`[{image, color, text}]`, behind the name and at the bar of the health) and `barPart` (0 to 1: a thin second bar on it). The handler may also set `name`; a thing has `name`, `description`, `count` and `category`. | `{kind: "npc", npc}`, `{kind: "lock", lock: {locked, key, hasKey, pick, container, empty}}`, `{kind: "item", item: {dropped, mine, foreignRoom, watched}}` or `{kind: "mob", scheme, useFunction}` |
| `inventory:category` | the category of an item, asked once for an instance. The handler sets `id` | `{instance, name, category, flags, damageType, gold, id}` |
| `inventory:select` | another item is selected, `""`: none, or the inventory is closed | `{instance}` |
| `inventory:button` | a button of `inventory.configure` | `{button, instance, name}` |
| `inventory:tab` | a tab was tapped. `allowed = false`: the category does not change | `{category, instance, allowed}` |
| `inventory:change` | the player has got something, or something is gone (looked at four times a second) | `{items: [{instance, name, count, gold}]}`, `count` is negative for what is gone |
| `inventory:close` | the inventory, a trade or a chest is closed | `{}` |
| `touch:button` | a button of a mod on the screen of a phone was tapped, see `touch` | `{id}` |
| `touch:world` | a short tap on a free place of the game, not on a button and without a turn of the camera; the ray of the camera goes through it | `{x, y, fromX, fromY, fromZ, dirX, dirY, dirZ}` (0..8192, cm, a direction of the length 1) |
| `touch:pointer` | a finger while `touch.pointer(true)` | `{x, y, phase}` (0..8192, `"down"`, `"move"`, `"up"`) |
| `hud:label` | the label of an item in the inventory, asked once for an instance (`hud.refreshLabels()` asks again). The handler sets `image` and `color` | `{instance, category, flags, damageType, condition, magicCircle, wear, material, hp, gold, useFunction}` |
| `combat:attributes` | a hit with a weapon: what the attributes of the attacker add to the damage. The handler may set `bonus`. A shot of a bow or a crossbow comes with `ranged: true` and no victim (the dexterity in Gothic 2) | `{attacker, victim, type, strength, dexterity, weaponMode, ranged, weapon: {instance, condAtr, condValue, ownerGuild, flags, crossbow} or null, bonus}` |
| `dialog:line` | a line of a dialogue starts | `{text, speaker, voice, player, recorded}`: the text (UTF-8), the name of the speaker, the voice number of the character, whether the player speaks, whether the line has a recording |
| `parser` | a DAT of the scripts is loaded, before its machine is made (a new game, a savegame). The handler may put new symbols and code into it with the object `parser`, only during the event; it has 20 s. For the scripts of the plugins of Union, see [UNION.md](UNION.md#the-scripts-of-the-plugins-zparserextender-ninja-and-patch) | `{name, file, engine, mod, vdfs}`: `GAME`, `SFX`, `PFX`, `VFX`, `CAMERA`, `MUSIC` or `FIGHT`, the file, `G1`/`G2`/`G2A`, the name of the ini of the modification, its volumes |

### Timers
`setTimeout(fn, ms, ...args)`, `setInterval(fn, ms, ...args)`, `clearTimeout(id)`, `clearInterval(id)`. Promises and `async` functions work.

### `storage`
Values of a mod that stay between the games (JSON, saved when the mod stops, every 30 s and with `save()`).
`storage.get(key, default)`, `set(key, value)`, `has(key)`, `remove(key)`, `keys()`, `clear()`, `save()`.

### `player` and characters
`player` is a character that always follows the player. `npcs.find()` and `npcs.nearby()` return objects of the same kind. A character object keeps only the number of the character, so it can be stored; `valid` tells whether it is still there.

Properties: `valid`, `id`, `name`, `instance`, `instanceId` (the number of the instance), `level`, `health`, `maxHealth`, `mana`, `maxMana`, `strength`, `dexterity`, `experience`, `experienceNext` (for the next level), `learningPoints`, `guild`, `dead`, `isPlayer`, `x`, `y`, `z`, `position` (`{x, y, z}`), `rotation` (degrees), `puppet`, `weaponState` (0 none, 1 fists, 2 one-handed, 3 two-handed, 4 bow, 5 crossbow, 6 magic), `weaponItem` (the instance of the melee weapon, `""` if none), `handItem` (the instance of the weapon, the rune or the scroll that it has drawn, `""` if none), `rangedItem` (the instance of the ranged weapon), `overlays` (names of the mds files of the animations that the character has), `armor` (the instance of the armor, `""` if none), `unconscious`, `talking` (in a talk with a player), `target` (the character that it fights or looks at, or `null`), `npcType`, `state` (the function of its state, `ZS_ATTACK`), `protection` (8 numbers in the order of the bits of the damage, negative: immune), `damageType` (of the weapon or the spell in the hands), `bodyEmpty`, `ammo` (`{instance, count, crossbow}` of the ranged weapon or `null`), `torch` (a burning torch in the hand), `waiting` (`AI_Wait` runs), `casting` (a spell is being cast), `body` (`{visual, scale, box, bounds, fightRange, weaponRange}`: the name of the model, its scale `[x, y, z]`, the box of the collision and of the whole model `[minX, minY, minZ, maxX, maxY, maxZ]` without the scale, `[FIGHT_RANGE_BASE, FIGHT_RANGE_FIST, FIGHT_RANGE_G]` of its guild, the range of the melee weapon in the hand or 0).

Methods: `setHealth(n)`, `heal(n)` (negative hurts), `setMana(n)`, `setAttribute(index, value)` (0..7, `ATR_*` of the scripts, without the scripts and the hooks), `setProtection(index, value)` (`PROT_*`), `setModelSpeed(speed)` (all animations of the character, 1 is normal, 0.1..5, not saved), `aiVars()` (all AIVAR at once), `serial` (a number that no other character has, in no world), `kill(killer)` (with a killer as by his hand: the experience, the scripts), `attitude(other)`, `permAttitude(other)`, `guildAttitude(other)` (0 hostile, 1 angry, 2 neutral, 3 friendly), `canPickpocket(thief)`, `addOverlay(mds, ms = 0)`, `removeOverlay(mds)`, `play(animation)` (once, `false` when it cannot), `talent(n)`, `setTalent(n, value)` (the skill in `NPC_TALENT_*`), `setTorch(on)`, `useItem(instance)`, `setPosition(x, y, z)`, `setRotation(degrees)`, `teleport(waypoint)`, `addItem(instance, count)`, `removeItem(instance, count)`, `itemCount(instance)`, `hasItem(instance)`, `aiVar(index)`, `setAiVar(index, value)` (the AIVAR of the scripts), `flags()`, `setFlags(value)` (NPC_FLAG_* of the scripts), `openTrade(trader)` (the player only: the trade window with a character, no dialog is needed), `remove()` (takes the character out of the world, not the player), `animation()` (what the character plays: `[[sequence, ms since it has started, comb, body state], ...]`). The names of instances are the names of the scripts of the game (`ITFO_APPLE` in Gothic 2, `ITFOAPPLE` in Gothic 1). `stopAnimation(name)` ends one animation (a loop of the legs that plays over another one), `setMoveScale(k)` is how far the animations move the character (0.1 to 3, 1 is normal).

`id` is the number of the character in the world. It is the same in every game that has loaded the same world, it does not change when other characters are removed, and the characters that mods add (`npcs.spawn`) have numbers of their own, so they do not shift the others. A mod can send it to another game. In another world the number is another character, so forget the characters on `world:change`.

`setPosition(x, y, z)` and `teleport(waypoint)` return `true` when the position is set, including when the character is already there. `teleport` returns `false` for an unknown waypoint.

`rangedShots` is a read-only diagnostic count of bow/crossbow projectiles created by this character. It does not count hits, is not saved, and starts at zero when the character is loaded. Reading it does not consume the shared shot records used by co-op.

For manual scene preparation, `debug.placeOnGround(npc, waypoint, dx, dz)` finds terrain and free space near a waypoint offset (centimetres), places the character, clears queued actions and fall velocity, and resets the player's camera when appropriate. It returns the landing `{x, y, z}`, or `null` if no suitable place was found without moving the character. It may select a nearby position within two metres of the requested offset.

**Puppets.** `setPuppet(true)` gives the character to the mod: its script, its AI and its physics stop, the mod moves it with `setPosition` and `setRotation`, and the animation of walking follows the movement. It is what the co-op uses for the characters of the other players and for the characters of the host. A puppet does not lose health when somebody hits it: `takeDamage()` returns the damage since the last call, so the mod can tell the one who decides. `setHealth(n)` and `kill()` do change the health of a puppet. `setPuppet(false)` gives the character back to the game.

A puppet can play what the owner of the character plays: `setAnimation(layers)` takes what `animation()` has returned in the other game, starts the same sequences at the same point of them (the layers that play already are left alone if their time is near) and returns how many of the sequences this character knows; an empty array gives the animation back to the walking by the movement. `setWeapon(weaponState, weaponItem)` puts the weapon in the hand of the puppet, `setOverlays(names)` gives it the overlays (the others are taken off), `setArmor(instance)` dresses it, `setEquipment(melee, ranged)` gives it the weapons that its owner carries (also the ones that are not drawn), `setUnconscious(on)` makes it unconscious or not.

**Talks and finishing.** A talk needs the script and the AI of the character, so when a player starts to talk to a puppet, `takeInteraction()` returns `true` once: the mod should give the character back (`setPuppet(false)`) and leave it to the game until the talk is over (`talking`). When a player finishes off an unconscious puppet, `takeFinish()` returns `true` once, and the owner of the character does it with `finish()`.

### `npcs`
`npcs.find(instance)` → a character or `null`, `npcs.nearby(radius = 2000)` → an array, the nearest first, `npcs.count()`, `npcs.byId(id)` → a character or `null`, `npcs.spawn(instance, x, y, z, rotation, options)` → a new character or `null` (`options.puppet`: a puppet from the start, its script of insert and its AI never run; `options.id`: the number of the character, to make the one that exists in another game, `null` if the number is in the world already), `npcs.snapshot(radius, centers)` → the state of the characters near the centers (an array of `{x, y, z}`, the player by default): `[id, instanceId, x, y, z, rotation, health, maxHealth, animation, weaponState, weaponItem, overlays, armor, unconscious, rangedItem]` for each, without the player and the puppets.

### `net`
Connections with the games of other players (TCP). Nothing blocks, the answers come as events. A message is a text: a string is sent as it is, other values as JSON. Messages are whole (a big one, up to 4 MB, is not cut in pieces) and keep their order. Every mod has connections of its own, they are closed when the mod stops. On Android the game needs the network, the permission is in the manifest.

`net.listen(port)` → the port (0 takes any free one), throws if the port is busy. `net.connect(host, port)` → the number of the peer, the answer is `net:connect` or `net:error`. `net.send(peer, data)` → `false` if there is no such peer, `net.broadcast(data, exceptPeer)`, `net.disconnect(peer)`, `net.close()`, `net.address(peer)`. `net.listening`, `net.port`, `net.peers` (numbers of the connected peers), `net.localAddresses()` (the addresses of this computer in its networks, the first is the one that reaches the others: what another player types to join a game made here). `net.listen` waits on all the addresses (0.0.0.0), so another device in the same network can join.

| Event | Argument |
|---|---|
| `net:connect` | `{peer, address, incoming}` (`incoming` is true for a peer that has connected to this game) |
| `net:message` | `{peer, data}` |
| `net:disconnect` | `{peer, reason}` |
| `net:error` | `{peer, error}`, the connection could not be made |

A mod can talk to anybody that it connects to, so it should not take the commands of a stranger without checking them, see `mods/coop/lib/protocol.js`.

### `menu`
Pages in the options of the game (on a phone: *Ustawienia*, under the categories of the game). The mod says what is on the page, the game draws it in the look of its options.

```js
let on = true, mode = 0;
menu.page("hello", "Hello", {
    view: language => ({ title: "Hello", rows: [
        { id: "on",   type: "switch", label: "Enabled", hint: "a small text under the label", value: on, items: ["no", "yes"] },
        { id: "mode", type: "choice", label: "Mode", value: mode, items: ["None", "One", "Two"] }] }),
    change: (id, value) => { if (id === "on") on = value; if (id === "mode") mode = value; }
});
```

`view(language)` (`"pl"`, `"en"`, `"de"`, ...) is asked when the page is opened and after every change, so the mod keeps the state itself. A row is `{id, type, label, hint, value, items}`, the types are `switch` (`value` is `true` or `false`), `choice` (the number of the item), `slider` (0 to 1), `button` (it has no value) and `text`. `value: null` is a value that is not known, it is shown as `-`. `change(id, value)` is called when the player changes a row or presses a button. A page inside of the page: another answer of `view` with `back: true`, then the button *back* calls `change("back")`. `menu.refresh()` when something has changed without the player, `menu.removePage(id)`. `replaces: "MENU_OPT_X"` beside `view` and `change` (optional): the page opens in place of this menu of the game (its name in MENU.DAT), when the options have a category for it; without one it is a category of its own. The original menu of a computer does not show the pages yet.

### `union`
The plugins (DLL) of Union, see [UNION.md](UNION.md).

### `effects`
Particles and lights in the world. They belong to the mod: they are gone when it stops and with the world, and they are not in the savegames. `effects.add(particles, x, y, z, {loop: true, light: 0, color: "#ffffff"})` → the number of the effect or `0` (there are no such particles, `light` is the radius of a light in cm, with `loop: false` it plays once and goes away), `effects.move(id, x, y, z)` → `false` when the effect is gone, so make it again, `effects.remove(id)`, `effects.mesh(visual, matrix)` → the number of a mesh of the game (`"STONE.3DS"`) that is only seen, it stops nobody (`matrix`: 16 numbers in rows, `[rx, ux, fx, x, ry, uy, fy, y, rz, uz, fz, z, 0, 0, 0, 1]`), `effects.place(id, matrix)` moves and turns it (`false` when it is gone), `effects.remove` takes it away, `effects.sound(name, x, y, z)`. `effects.particles(name, fields)` makes particles of an own name: the fields of `C_PARTICLEFX` in lower case, `{ppsvalue: 200, visname_s: "AURA.TGA", ...}`. `effects.visual(name)` → is there an effect of this name in the game (`VisualFx.d`); `effects.visual(name, x, y, z)` plays it once at a place. `effects.info(name)` → what such an effect is when it is cast, for a mod that moves it itself: `{particles, speed, light, sound, hit, hitNpc}` (`hit`, `hitNpc`: the effects where it meets the world or a character) or `null`. `effects.sound(name)` without a place → how long the sound is in ms, `0` when there is none. `effects.play(name)` plays a sound that is heard everywhere, `effects.silence()` ends all the sounds, `effects.music(false)` lets the music of the zones rest and `effects.music(true)` gives it back (when the player has the music on).

### `items`
What lies on the ground. `items.nearby(radius, options)` → `[{index, instance, instanceId, name, description, count, x, y, z, distance, gold, mission, owned, flags, category, visible}, ...]`, the nearest first, around the player (15 m at most). `index` is good only in the same call of the script. The options: `x, y, z` (around another place, 60 m at most), `category` (the bits of `ITEM_KAT_*`), `visible: true` (nothing of the level is between), `focus: true` (without the things that cannot be aimed at), `rooms: false` (without the rooms of a guild), `limit`. `items.pickup(index, animate = true)`: the player takes it, as with the action key. `items.pickup(index, {fetched: true})`: a companion brings it, 60 m at most, whatever the player does. `items.corpses(radius, unconscious = false, {x, y, z})` → the bodies with `loot`, `items.lootCorpse(id, instanceId, {fetched})`, `items.count()`, `items.removeTorches(range)` (the burning torches on the ground that are farther from the player are gone).

### `world`
`world.name()`, `world.isPaused()`, `world.changeLevel(zen, waypoint)` (the player goes to another world), `world.time()` → `{day, hour, minute}`, `world.setTime(hour, minute)`, `world.waypoint(name)` → `{x, y, z}` or `null`. `world.vob(who, changes)`: an object of the world → `{kind, count, x, y, z, ...}` or `null`, `kind` is `"mob"` (with `name`, `scheme`, `function`, `key`, `container`, `door`, `locked`), `"trigger"` (with `enabled`) or `"vob"`. `who` is its name (all that have it are changed), a character (what he uses now) or `{x, y, z, radius}` (the nearest door). `changes`: `shown` (with its children, the collision stays), `locked`, `key`, `name`, `enabled`. The savegame keeps all but `shown` of a plain object. `world.symbol(name)` → `{index, value}` of a symbol of the scripts of the game or `null` (`value` is a number, `null` for the other types). `world.takeShots()` → the arrows and bolts that were shot since the last call (the first call starts to watch): `[[item, x, y, z, vx, vy, vz, shooter], ...]`, where `shooter` is the number of the character, `0xFFFFFFFE` for the player. `world.shoot(item, x, y, z, vx, vy, vz)` makes an arrow or a bolt fly as it was shot in another game: it makes no damage here, the one who has shot it takes care of that (spells are not shot this way). `world.ray(x, y, z, x, y, z)` → what is first between two places, the ground or a thing: `{x, y, z, nx, ny, nz}` (the place and the normal) or `null`. `world.setLoopTime(ms)`: how often the loop of the state (`ZS_..._Loop`) of a character near the player runs while the character has nothing else to do; the original engine runs it in every frame, the game without a mod at the time of its perceptions (a second and more), `0` gives that back. Returns the time that is used now (nothing in the APK of 0.9.67 to 0.9.69, where `AI_StartState` waits behind every loop of the routine: leave it at `0` there). The module Union sets 100 with the plugins. `world.setFarTicks(range, step)`: the characters farther than `range` cm from the player go on every `step` ms, with all the time that has gone by, a part of them in every frame (the partner of a talk and the targets of the player always in every frame); `world.setFarTicks(0, 0)` gives every frame back. It is the same for every mod and stays until it is changed: the module Union turns it on with the plugins and in a modification with LeGo (4500 cm, 250 ms, not while the camera is far from the hero), as the original engine takes the far characters out of the world.

### camera

What the camera of the game does, and a mod may put it itself. `camera.state()` → `{mode, cutscene, free, x, y, z, pitch, yaw, target, talk, scene}` or `null`: `mode` is `"Normal"`, `"Dialog"`, `"Cutscene"`... (where the camera stands, its angles, what it looks at); `talk` is `{player, partner, playerSpeaks}` (the points of the two, `{x, y, z}`) while the game gives a dialog its camera, otherwise `null`; `scene` is `{name, targets, way}` while the camera of a cutscene runs: `way` the keys of its way `[[x, y, z, dx, dy, dz], ...]` (where it stands and where it looks there), `targets` the number of the keys of its target. `camera.look(x, y, z, tx, ty, tz)`: the camera stands at x, y, z and looks at tx, ty, tz in this frame and the next one, so a mod that keeps the camera calls it in every frame; `camera.look(null)` gives it back at once. `camera.lookAt(tx, ty, tz)`: the camera stays where the game puts it and only looks there. `camera.space(x, y, z, tx, ty, tz)` → the part of the way (0..1) without a wall of the world. `camera.point(npc)` → where the camera looks at a character (its head).

### `ui`
Tabs in the menu of the mods (F10, on a phone the Mods button of the settings), drawn with Dear ImGui. `ui.tab(title, fn)` makes a tab, the same title replaces it (`ui.removeTab(title)`). `fn` is called every frame while the tab is open, and the widgets that it calls are drawn at once: they are functions, a button returns `true` in the frame in which it is pressed and a field returns what is in it, so **the mod keeps the state itself**:

```js
let address = "";
ui.tab("Hello", () => {
    ui.text("Hello");
    address = ui.inputText("Address", address);
    if (ui.button("Join", -1, ui.fontSize() * 2.3)) join(address);
});
```

Text: `text(...)`, `textWrapped`, `textDisabled`, `textColored(color, ...)`, `bullet`. Widgets: `button(label, width, height)` (a negative width goes to the right edge), `checkbox(label, value)` → the new value, `inputText(label, value, flags)` → the text (flags: `"decimal"`, `"password"`, `"enter"`, `"readonly"`), `sliderInt(label, value, min, max)`, `sliderFloat(...)`, `combo(label, index, items)` → the index, `selectable(label, selected)`. Layout: `sameLine`, `separator`, `spacing`, `indent`, `unindent`, `setNextWidth(width)` (negative: from the right edge), `fontSize()`, `width()`, `textWidth(text)`, `anyActive()` (a field has the focus). Groups with a function, so they always end: `child(id, width, height, fn)` (scrolls), `withId(id, fn)`, `withColor(color, fn)`, `withScale(factor, fn)`. `clipped(count, fn)` calls `fn(i)` only for the rows in view (rows of the same height), so a list of thousands of lines is cheap; `autoScroll()` at the end of a `child` makes it follow the end, unless the player has scrolled up (a log). Colors are `[r, g, b, a]` of 0 to 1 or `"#rrggbb"`. A label that begins with `##` is not shown, and two widgets with the same label need `withId`. The keyboard of the screen is shown by itself on a phone when a field has the focus. Outside of a tab the widgets do nothing; a tab that throws is not drawn again until the mod is reset.

### `debug`
For testing the game and the mods (`mods/devtools` is made of it). The log: `debug.log(after, max)` → `{serial, lines: [[level, text], ...]}`, the lines of `log.txt` that came after the serial (level 0 info, 1 error, 2 debug). The scripts of the game (Daedalus): `debug.functions(filter, max)` and `debug.symbols(filter, max)` → names, `debug.signature(name)` → `"func int NAME(int a, string b)"`, `debug.call(name, args, {self, other})` → `{ok, result, error}` (the arguments in the order of the declaration, a character for a parameter of a class), `debug.symbol(name)` → `{type, const, value}`, `debug.setSymbol(name, value)`. The world: `debug.triggers(filter, max)` → `[[name, "mover" | "trigger", state], ...]`, `debug.trigger(name, untrigger)`, `debug.points(filter, max)`, `debug.rain(mode)`  the weather (1 the rain is on, 0 the rain is off, -1 the weather of the day), returns whether it is raining. `debug.ikarus()` is the report of the layer for Ikarus and LeGo (see IKARUS.md), `debug.god(on)` and `debug.marvin(on)` the immortality and the keys of the developer of the game.

### Mods that come with the program
`mods/coop` and `mods/devtools` are a part of the program (`cmake/embedmods.cmake` puts the files of the folders that it is told about into the program): they are found on every platform, also on a phone, where there is no folder to put them in. A mod of the same id in the folder of the mods or in a zip file replaces it, so a newer version can be tried without building the program. One with an older `version` is not used (an old zip that is still there after an update).

`devtools` is the tab *Debug* of the menu of the mods: the log of the game with a filter (words, `-word` to leave out), the functions and the variables of the scripts with a button that calls them, teleports to the way points, the time, triggers and movers, characters and items that appear, health, and the report for Ikarus.

### `tts`
The speech synthesizer of the phone (does nothing outside Android). `tts.start()` starts it (it is not started with the game), `tts.isReady()`, `tts.speak(text, {voice, female, speed})` → `true` when the text is being read (`voice`: the same number gives the same pitch, `speed` in percent, 50 to 200; a reading in progress is cut), `tts.stop()`, `tts.speaking()`. A mod that calls `tts.speak` while it handles `dialog:line` takes the line: its recording is muted and the subtitle stays until the reading ends. The dialogue reader mod (`TTSDialogues.zip`, installed like any other mod) is made of it.

### `quests`
The journal. `quests.create(id, title, section)` (section 0 mission, 1 note), `quests.addEntry(id, text)`, `quests.setStatus(id, status)` with `quests.status.RUNNING | SUCCESS | FAILED | OBSOLETE`.

### `screen`
`screen.print(text)` - a message on the screen.

`screen.draw(items)` - a picture of the mod for this frame: call it in every `tick`, it is gone half a second after the last call. An item is `{image, x, y, width, height, color, add}` (a texture of the game or of a volume), `{fill: true, x, y, width, height, color}` (a plate of one color) or `{text, font, x, y, color, scale}`, or a thing as the bag shows it: `{model, category, flags, material, rotX, rotY, rotZ, x, y, width, height}` (`VISUAL`, `MAINFLAG`, `FLAGS`, `MATERIAL` and `INV_ROT*` of its instance; drawn over the pictures and the texts; only when `screen.models` is `true`). With `world: {x, y, z, side}` it is drawn where this place of the world is seen, `x` and `y` are added to it (`side`: cm to the right of the camera). `screen.hasImage(name)`; `screen.preload(names)` reads textures in the background, before they are drawn for the first time. The whole screen is 0..8192 in both directions, as for the scripts of the game, and `color` is `0xAARRGGBB`. `screen.textSize(text, font)` → `{width, height}` in the same units, `screen.size()` → `{width, height, gap}`: the pixels, and the free place between the bars of the touch interface (`{x, y, width, height}`, `null` without it). The picture is hidden with the bars of the game: in the inventory, in a talk, in a menu; an item with `talk: true` is seen in a talk and in a cutscene too.

### `hud`
`hud.configure(options)` changes the screen of the game while the mod runs, the first mod that calls it counts: `barValues` (numbers of the bars: 0 off, 1 over them, 2 beside them, 3 in them), `barNames` (`["Health", "Mana", "Air"]`), `focusBar` (the health over the name), `focusValues` (the number of the bar of the one in the focus: as `barValues`, -1: like the bars of the hero), `hideBars` (no bars of the hero), `recovery` (the bars show what the selected item gives back), `usedAmmo`, `largeItem`, `labels`, `labelScale`, `labelBehind`, `keepLock` (a mistake does not reset the code of a lock), `wideDialog`, `logColors` (new and changed topics of the journal), `quickSave` (1, or 2: older ones stay longer), `saveText`, `loadText`, `active`. The colors, the icons and the labels are asked with `hud:focus` and `hud:label`.

### `inventory`
The inventory of the game with the categories of a mod, the first mod that calls `inventory.configure(options)` counts. `categories`: at most 24 of `{id, name, image, selected, all}` (the textures of the tab, `all`: every item is in it); `buttons`: at most 4 of `{id, image, selected}` next to the actions of the item; `tabs` (`false`: no tabs), `side` (they stand at the side of the list, else in a row under it), `sync` (both lists of a trade show the same category), `cycle`, `compare` (the numbers of a weapon next to the ones of the weapon that is worn), `tips` and `tipsColor` (the name at the selected slot), `slot`, `slotSelected`, `slotEquipped`, `slotEquippedSelected` (textures), `newText`, `compareText`, `searchText`.

`inventory.layout({columns: 3, rows: 6, slot: 1, info: 1, infoHeight: 1, text: 1})`: the size of the windows of the inventory on a touch screen, also without `inventory.configure`: 3 to 6 columns and 3 to 8 rows, the slots, the width and the height of the description and the texts compared to the ones of the game. What does not fit is made smaller, so everything stays on the screen. `inventory.layout(null)`: as the game has it. `false`: a program without the touch controls.

`list(id, instances)` - what is in a category that has a list of its own, `marks(instances)` - the items with `newText`, `button(id, on)`, `message(text)` - instead of the name of the category, `panel([[{text, color}, ...], ...])` - columns of text instead of the description (`null`: the description), `search()` - the player types a part of a name (again: all items), `refresh()` - the categories are asked again.

`icons([{image, instances, box, alpha, own, behind}])` - pictures in the slots of these instances, at most 8 kinds (`box`: `[left, top, right, bottom]` in a slot of 8192 x 8192, `own`: only in the bag of the player, `behind`: under the item). It works without `configure` too.

### `rules`
`rules.configure(options)` changes the rules of the game while the mod runs, what is not given stays as it was; the first mod that calls it counts. `splashTargets` (a blow of the hero with a weapon hits so many more enemies in reach, -1: all) and `splashDamage` (a part of the blow for them, before the armor), `freeAim` (the bow and the spells that fly go where the camera looks, unless a target is locked) and `aimImage` (the texture in the middle of the screen), `aimSize` (its side, 1: a 20th of the height of the screen, 0.25 to 5), `turnFree` (the weapons with which the game does not turn the hero to the one in the focus, the sum of 1: in the hand, 2: bow and crossbow, 4: magic), `stepsFree` (side steps and the jump back do not turn the hero to the enemy), `talkVolume` (0 to 1, the sounds around in a talk), `hourSeconds` (the length of an hour of the game, 0: as always), `newTopicFirst` (a new entry moves its topic to the top of the journal), `skipTalk` (Shift, or a finger held on the screen, skips the talk up to the next choice), `lastOverlays` (names of mds files whose animations win over the others), `journalLists` (`{name of a list in MENU.DAT: "CURRENTMISSIONS" | "OLDMISSIONS" | "FAILEDMISSIONS" | "LOG"}`: what the lists of the journal show, a list that is not there shows what its `USERSTRING` says), `active`.

### `scripts`
The scripts of the game (Daedalus). `scripts.define(name, fn)`: the mod answers for a function that the scripts call and the game does not have; the arguments are numbers, texts, a character, an item (`{instance, instanceId, name, count}`) or `null`, `undefined` as the answer means that the mod cannot do it. `scripts.define(name, null)` takes it away. It is called while a world is loaded too: then `world.name()` is `""` and only the characters that are given to the function are there. A function that throws three times is not asked any more. `scripts.symbol(name or index)` → `{index, name, type, count, flags, address, offset, result}` or `null`, `scripts.text(name, at[, text])`, `scripts.instance(name[, character])` (who is `self` or `other`), `scripts.call(name, ...arguments)`. `scripts.info(name or index, {npc, clear, choice})`: an information of the dialogs (C_INFO) → `{npc, choices}` or `null`; with `npc` it belongs to this character from now on, `clear: true` takes the answers of the hero away, `choice: [text, function]` is one more. `scripts.watch(name, fn)`: the mod sees a function of the scripts that the game answers itself (`Npc_GetAttitude`), after it has run: `fn(args, result)` gets the arguments (as for `define`) and the result, and may give back another one; `undefined` keeps it, a character or `null` for a function that gives a character. `scripts.watch(name, null)` takes it away. Without a mod that watches it the function costs nothing more. The module Union uses it for the hooks of the plugins in the functions of the engine behind these functions.

`places`: the places of the game that do what a function of the original engine does (`common/scripting/engineplace.h`). `places.list()` → `[{name, args}]`: `oCNpc::FindNextFightAction` (the next move in a fight: args `[target]`, the result is the number of the move), `oCNpc::FightAttackMelee` (its blows: args `[target, move]`, the result is 0 or up to 6 steps of `FightAlgo::Action`, 4 bits each, the first one in the lowest bits), `oCNpc::Fighting` (a character with an enemy before its next move: args `[target]`, 0: the mod has begun an animation, the fight waits for its end), `zCModel::DoAniEvents` (args `[name]`: an `*eventTag` of an animation with a name that the game does not know), `oCNpc_States::DoAIState` (the function of a state: args `[phase, time, function]`, phase -1 the begin, 0 the loop; the result of the loop is 0 to go on, 1 the end; without `original()` it does not run now), `oCNpc::Interrupt` (a hit stops the character; without `original()` it goes on), `oCAIHuman::GetEnemyThreat` (the music: args `[threat, room]`, 0 none, 1 threat, 2 fight), `oCSpawnManager::CheckInsertNpc` (a dead body when the world is set up again: 0 keeps it), `oCSpawnManager::UseDeadNpcRoutinePos` (0: it stays where it lies), `oCNpc::EquipItem` (an item is put on), `oCNpc::CanUse` (the conditions of an item when it is put on), `oCNpc::AssessEnemy_S`, `oCNpc::AssessPlayer_S`, `oCNpc::AssessBody_S` (a character notices its enemy, the player, a body), `oCNpc::IsInFightFocus` (`npc`: a blow lands, is the target in front of the character), `oCAIArrow::SetupAIVob` (`item, npc, float, float, float, int`: the shooter's arrow, its target, its velocity in cm/s, 1 when it falls), `oCAIArrow::CanThisCollideWith` (`text, npc, npc`: the arrow, the one that it meets, its target; 0: it flies on), `oCAIArrow::ReportCollisionToAI` (`text, float, float, float, npc, npc`: the arrow, the place, the one that is hit, its target; 0: it stops there and does nothing), `oCVisualFX::SetCollisionEnabled` (`text, int, int`: the effect, 1, the spell; the result is how far (cm) its particles hit everyone whom they reach, 0: only what it touches itself), `oCVisualFX::CanThisCollideWith` (`text, npc, int, int`: the effect, the one that it meets, the spell, 1 when only the particles of a blast have reached it, 2 when the spell itself has hit it before, otherwise 0), `oCSpawnManager::SummonNpc` (`int, float, float, float, float, npc`: the instance, the place, the range, the creature, which is there after the original), `oCNpc::GetNextEnemy` (the result is the `id` of a character, -2 for the hero, 0 for nobody), `oCAniCtrl_Human::CanParade` (`npc`: a blow of the other one is stopped by a parade or a jump back), `oCAniCtrl_Human::StartParadeEffects` (`npc`: the character has struck, the other one has parried it: the sparks and the sound), `oCNpc::GetFightRange` (`npc,int,int`: the target, the reach that the game takes, `FIGHT_RANGE_G` in it or 0; gives the reach in cm between the middles of both, kept for 100 ms), `oCNpc::DoDropVob` (a character drops an item), `oCNpc::CanBeTalkedTo` and `oCNpc::OpenDeadNpc` (the player talks to a character, opens a dead one), `oCNpc::BeamTo` (a teleport, the name of the point), `oCNpc::EquipBestWeapon` (the best weapon, 2 melee, 4 a bow), `oCNpc::RemoveOverlay` (the name of an overlay), `oCNpc::IsHuman`, `oCGame::Pause`, `oCGame::Unpause`, `oCGame::CloseLoadscreen` (without a character), `oCMobInter::CanInteractWith`, `StartInteraction`, `StopInteraction`, `CallOnStateFunc` (+ the state), `CanChangeState` (+ from, to), `HasUseWithItem`, `oCMobLockable::PickLock` (+ the key), `oCMobLockable::Interact` (the action key at a locked chest or door in the focus of the player, before the game does anything; 1: a mod has done it), `oCGame::CallScriptStartup` (without a character), `oCMobInter::InterruptInteraction`, `oCNpc::EV_InsertInteractItem`, `EV_ExchangeInteractItem`, `EV_DestroyInteractItem` (+ the slot, the sixth argument), `oCNpc::EV_EquipItem`, `oCSpawnManager::DeleteNpc` (without a character, + the character), `oCMobContainer::Open` (a character uses a mob: the first 12 arguments are the mob, `[name, scheme, state, states, the function of the states, the condition, the item to use, the target, the focus name, the key, the code of the lock, the class]`), `oCNpc::Equip` (the player puts an item on or off in the inventory), `oCNpc::EquipArmor`, `oCNpc::EquipWeapon`, `oCNpc::EquipFarWeapon` (the armor, a weapon, a bow is put on), `oCNpc::UnequipItem` (an item is taken off), `oCNpc::AddItemEffects`, `oCNpc::RemoveItemEffects` (what an item gives and takes away: the protection, the damage, `on_equip`, `on_unequip`), `oCNpc::ChangeAttribute` (`int,int`: an attribute changes by a value; not the changes of the mods themselves), `oCNpc::IsHostile`, `oCNpc::CanSense`, `oCNpc::FreeLineOfSight` (`npc`: is the other one an enemy, what is sensed of it (1 seen, 2 heard, 4 smelled), is it seen without a wall), `oCNpc::IsMonster`, `oCNpc::CanDrawWeapon` (no arguments), `oCNpc::DoDie` (`npc`: the killer, or null), `oCNpc::DoTakeVob` (`item`: picked up from the ground). The messages of the AI `oCNpc::EV_DrawWeapon`, `EV_RemoveWeapon`, `EV_AttackForward`, `EV_AttackLeft`, `EV_AttackRight`, `EV_AttackRun`, `EV_Parade`, `EV_ShootAt`, `EV_CastSpell`, `EV_PlayAni`, `EV_StandUp`, `EV_GotoVob`, `EV_UseItemToState` (`int,npc,text,int,int`: the subtype of the message, the target, the text, two numbers; 1: done), what holds a character `oCAniCtrl_Human::TurnDegrees` (args `[degrees, 0]`), `oCNpc::EV_RobustTrace`, `oCNpc::RbtGotoFollowPosition` (no args; the result 0: it does not turn or walk now), `oCNpc::PutInInv` (args `[item, npc]`, the hero has taken it from that character), `oCSpell::EndTimedEffect` (a transformation ends), a whole hit `oCNpc::OnDamage` and its parts `oCNpc::OnDamage_Script`, `OnDamage_Hit`, `OnDamage_Anim`, `OnDamage_Events` (the attacker, 8 damages, the spell, do not kill, the kinds, the instance of the arrow of a shot or an empty text, the attribute that is in every damage of a shot, the name of the effect of a spell or an empty text, how far the spell was charged; the numbers given to `original` go to the game; a shot that misses is not told), `oCNpc::DropUnconscious` (`float,npc`), `oCNpc::CreateFallDamage` (`float`), `oCSpell::Invest`, `oCSpell::Cast` (`int,npc,int,int`: the spell, the target, the level, the mana), and the places of the game without a character (`self` is null): `oCGame::LoadGame` (`int,text`), `oCGame::LoadSavegame` (`int,int`), `CGameManager::Write_Savegame` (`int`), `oCSavegameManager::SetAndWriteSavegame` (`int,text`), `oCGame::CallScriptInit`, `zCViewDialogChoice::AddChoice` (`text,int`: the text given to `original` is shown), `oCInformationManager::OnChoice` (`text,int`), `oCInformationManager::OnTradeBegin`; `oCInformationManager::CollectChoices` (`int,int,int,int,text`: the nr, important, permanent, trade and the description of the info, `self` the other one) and `oCTriggerChangeLevel::TriggerTarget` (`text,text`: the world and its place, `self` the player). The texts and the numbers with a fraction may be given to `original([...])` too. `places.wrap(name, fn)`: the mod is asked around the place, `fn(self, args, original)` gets the character, the arguments (an item as `{instance, instanceId, name, description, count, category, flags, value, equipped, condAtr, condValue, magCircle}`, a character) and `original()`, which does the work of the game once and gives its result (a number; later calls give the same, after the call of the mod nothing). `original([numbers])` gives other numbers to the next mods and the game in the places of the numbers among the arguments (the value of `ChangeAttribute`); the characters and the items stay. The mod gives a number or a boolean as the result; when it has not called `original()`, the game does not do the work. `undefined`: the game does it as without the mod. Several mods: each one around the next. `places.wrap(name, null)` takes it away; a function that throws three times is not asked any more. Without a mod the place costs a read of a flag. The module Union calls the hooks of the plugins in these functions there. `oCAIHuman::BowMode` (every frame in which the hero aims with the free aim: args `[way, shoots]`, the way of the held controls is `"F"`, `"B"`, `"L"`, `"R"`, `"LF"`, `"RF"`, `"LB"`, `"RB"` or `""`; the original shoots), `oCAIHuman::PC_Strafe` (every frame of a side step of the hero: args `[-1 left, 1 right]`, 0: he stands), `oCNpc::FocusCheck` (args `[npc]`, 0: it does not come into the focus of the hero), `oCVisualFX::ProcessCollision` (a spell of the character hits another one: args `[effect, npc, spell]`, the result is the mask of `C_CanNpcCollideWithSpell`, 0: nothing).

### `focus`
What the player looks at. `focus.get()` → `null` or `{kind, name, ...}`: `"npc"` (`npc`, `down`, `empty`), `"item"` (`instance`, `count`, `owned`), `"mob"` (`container`, `door`, `locked`, `lock`: the length of the code, `key`, `hasKey`, `empty`, `scheme`, `plain`: nothing happens in the world when it is opened). `focus.loot({items, npcs, containers})` takes it at once → `[{instance, name, count}, ...]` or `null` when it cannot be taken this way (with `functions: true` also from a chest with a function of the scripts, which runs then as when it is opened; never from one that triggers something), `focus.unlock()` opens the lock, `focus.locks(on)`: a locked chest or door that can be opened without its key is in the focus also while the hero has a weapon or a spell in his hands, when no character is, `focus.items(own)` → what is in the chest, on the body or with the trader (`true`: in the bag of the player): `[{instance, name, description, count, category, flags, useFunction, gold, equipped}, ...]`, `focus.keyUsed(instance)` → whether something in this world is still locked with this key.

### `touch`
`touch.buttons([{id, text, image, on, color}, null, ...])` - up to `touch.places` buttons (7, in an older program 6 or 5, or it is not there and there are 4) on the screen of a phone, `color` (`"#3CB44B"`, optional) paints the button, `null` keeps a place free, so the others do not move. The player can move them in the editor of the buttons. While the game stands still the list is what the editor shows, so give every button then. `touch.pointer(on)`: the mod shows a window that is used with a finger. The controls of the game are gone, every touch is the event `touch:pointer`, and the button "back" is `key:down` with `"Escape"`. `touch.fastForward(on)` shows the button of the speed, `touch.speed()`, `touch.toggleSpeed()`.

### `savegame`
What belongs to the game that runs: `savegame.get(key, default)`, `savegame.set(key, value)` (anything that is JSON, 256 KB of a mod). It is empty in a new game and comes back with the savegame. `savegame.age()` → ms since the game was saved or loaded, `savegame.game()` → `{number, loaded}`: the number is another one for every game that is begun or loaded, `loaded` is false in a new one, `savegame.quickLoad()`.

### `input`
`input.isDown(key)`. `input.hold(control, on)`: the mod holds a control of the game down until it lets it go, as the key of the player does: `"forward"`, `"back"`, `"stepLeft"`, `"stepRight"`, `"turnLeft"`, `"turnRight"`, `"jump"`, `"action"`, `"hitLeft"`, `"hitRight"`, `"block"` (`false`: there is no such control). While a menu, a dialog or the inventory is open and after the mod has stopped nothing is held. To press a control hold it for about 100 ms.

## Writing a mod

1. Copy `mods/example` and change `manifest.json`.
2. Press `F10`, tab *Mods*, *Reset* after every change of the files. The errors are in the *Console* tab.
3. To test the mods without the game, see `tests/mods/README.md`.

The files of the system are split by what they do:

| File | |
|---|---|
| `common/scripting/modhost.*` | the list of the mods, start, stop, reset, events and timers |
| `common/scripting/modsource.cpp` | folders and zip files, `manifest.json` |
| `common/scripting/modconsole.cpp` | the commands of the console |
| `common/scripting/api/api_*.cpp` | one file for every object that every mod has: `GothicJS`, `console`, `events`, timers, `storage`, `require` |
| `common/scripting/game/game_*.cpp` | one file for every object of the game: characters, `player`, `npcs`, `world`, `quests`, `screen`, `input`, the events of the game, the setup |
| `common/ui/modmenu.*` | the menu of F10 |
| `android/java/.../Mod*.java` | the mods in the launcher |

A new object of the game is a new `game_*.cpp` with an `installXxx(JSContext*)` function, added to `game_setup.cpp`.
