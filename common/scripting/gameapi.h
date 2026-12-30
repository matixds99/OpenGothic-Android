#pragma once

#include "modjs.h"
#include "game/modoverlay.h"

#include <Tempest/Rect>
#include <Tempest/Vec>

#include <functional>
#include <string>
#include <string_view>
#include <vector>

class Npc;
class World;
class Item;
class Focus;

namespace zenkit {
  class DaedalusVm;
  class DaedalusScript;
  class DaedalusSymbol;
  struct IItem;
  }

namespace Tempest {
  class KeyEvent;
  class Painter;
  }

/// The objects of the game that mods see. Every object has a file of its own in the game/ folder.
namespace Scripting::game {

/// Connects the mods with the game: folders of the mods, the objects of the game in the scripts
void setup();
/// The files of the plugins of Union for the scripts, see game_union.cpp
void setupUnion(ModHost& host);

// --- objects of the scripts
void installNpc   (JSContext* ctx);   // the prototype of the characters, see game_npc.cpp
void installPlayer(JSContext* ctx);   // player
void installNpcs  (JSContext* ctx);   // npcs
void installItems (JSContext* ctx);   // items, the things that lie on the ground, see game_items.cpp
void installWorld (JSContext* ctx);   // world
void installCamera(JSContext* ctx);   // camera, see game_camera.cpp
void installEffects(JSContext* ctx);  // effects, particles and lights in the world, see game_effects.cpp
void installMusic (JSContext* ctx);   // music, the MP3 files of a mod instead of a theme, see game_music.cpp
/// the mod has stopped: the music of the game again
void stopMusic(const std::string& mod);
void installQuests(JSContext* ctx);   // quests
void installScreen(JSContext* ctx);   // screen
void installInput (JSContext* ctx);   // input
void installTouch (JSContext* ctx);   // touch, the controls of the touch interface, see game_touch.cpp
void installHud   (JSContext* ctx);   // hud and savegame, see game_hud.cpp
void installInventory(JSContext* ctx);   // inventory, its categories and buttons, see game_inventory.cpp
void installCombat(JSContext* ctx);   // combat, numbers of damage and health in a fight, see game_combat.cpp
void installRules (JSContext* ctx);   // rules, changes of the rules of the game, see game_rules.cpp
void installScripts(JSContext* ctx);  // scripts, answers for functions that the scripts call, see game_scripts.cpp
void installPlaces(JSContext* ctx);   // places, the places of the original engine in the game (engineplace.h), see game_places.cpp
void installParser(JSContext* ctx);   // parser, a DAT while it is loaded (the scripts of the plugins of Union), see game_parser.cpp
/// A DAT is loaded (name: GAME, MENU, SFX, PFX, VFX, CAMERA, MUSIC, FIGHT), its machine is not made yet: a running mod with a handler
/// of the event "parser" may put new symbols and code into it. Without such a mod nothing happens.
void parserLoaded(zenkit::DaedalusScript& sc, std::string_view name, std::string_view file);
/// The symbols of the scripts that a savegame was written with, see game/savesymbols.h. A name is empty when it is not known.
struct SavedSymbols {
  enum Kind : uint8_t { Other = 0, Instance = 1, Variable = 2 };
  std::vector<std::string> names;
  std::vector<uint8_t>     kinds;
  bool                     exact = false;   // all the functions and the instances have their names
  };
/// how a savegame writes the symbol
SavedSymbols::Kind savedKind(const zenkit::DaedalusSymbol& s);
/// is there a mod with a handler of the event save:symbols
bool     knowsSavedSymbols();
/// The event save:symbols: the scripts are not the ones of the savegame, the mods give the new number of each symbol (uint32_t(-1): none).
/// false: no mod has done it
bool     savedSymbols(zenkit::DaedalusScript& sc, const SavedSymbols& old, std::vector<uint32_t>& map);
/// The event save:lost: a character or an item of the savegame without a symbol, a mod may know it by its look. A known `symbol` comes back
/// as it is. `field` gives the new number of a function or an instance in a field of the item
uint32_t savedNpc (zenkit::DaedalusScript& sc, uint32_t symbol, int32_t id, const std::string& name);
uint32_t savedItem(zenkit::DaedalusScript& sc, uint32_t symbol, zenkit::IItem& item, const std::function<int32_t(int32_t)>& field);
void installFocus (JSContext* ctx);   // focus, what the player looks at, see game_focus.cpp
void installUi    (JSContext* ctx);   // ui, the tabs of the menu of the mods, see game_ui.cpp
void installDebug (JSContext* ctx);   // debug, for the developers: the log, the scripts, the triggers, see game_debug.cpp
void installTts   (JSContext* ctx);   // tts, the speech synthesizer of the phone, see game_tts.cpp
/// The event game:loading, when the screen of the loading opens: the mods may give another picture. `gameStart` as the original gives
/// it: true only at the start of the program, false for a new game, a savegame and another world. See game_union.cpp
std::string loadingPicture(std::string_view world, bool gameStart, std::string picture);
/// the edge of the frame of the bar on this screen, 0..8192 of the frame, from the same event; 0: the one of the game
struct LoadingBar { float left = 0, top = 0; };
LoadingBar loadingBar();
/// The event document:open, when the scripts show a map (Doc_CreateMap) with the corners of its world (Doc_SetLevelCoords, all 0: none): a mod
/// may say where on the screen it is, 0..8192, and how high the arrow of the player is. No width: the place of the game. See game_screen.cpp
struct MapArea { float x = 0, y = 0, width = 0, height = 0, arrow = 0; };
MapArea     mapOpening(std::string_view image, int left, int top, int right, int bottom);
/// The event menu:open, before a menu of MENU.DAT opens (its name): false when a mod shows something of its own in its place
bool        menuOpening(std::string_view name);
/// The event menu:categories, when the options with their categories open (touch interface): the menus of the game that they open. A mod may
/// hide some of them, not all
struct MenuCategory { std::string name, label; bool hidden = false; };
void        menuCategories(std::vector<MenuCategory>& list);
/// A page of the menu with its rows, for the event menu:paint: a mod may draw the rows itself. The places are 0..8192 of the screen
struct MenuPicture {
  struct Row {
    std::string type, label, text, names;   // slider, choice, key or button; the value as a text; all the values, a|b
    float       value = 0, y = 0, height = 0;
    bool        selected = false, enabled = true;
    };
  Tempest::Painter&        painter;
  std::string              name, title, hint;
  std::vector<Row>         rows;
  std::vector<std::string> texts;           // what the page says beside the rows
  float                    x = 0, width = 0, middle = 0;   // the answer: where the sliders are, the middle of the choices
  };
bool        menuPaint(MenuPicture& m);

/// The world for a function of a mod: the one of the game, or the one that is set up just now in this thread (its scripts of the enter run
/// before the game has it). GameSession says which one it is
World*  world();
void    settingUp(World* world, bool on = true);

// --- characters
constexpr uint32_t PlayerId = 0xFFFFFFFEu;

/// A JS object for a character. The player is followed, whichever world it is in.
JSValue wrapNpc(JSContext* ctx, Npc& npc);
Npc*    resolveNpc(JSContext* ctx, JSValueConst obj);

/// While a function of a mod runs for the scripts of the game: the characters that are given to it (wrapNpc) are found again even when their
/// world is loaded just now and nobody else knows it yet
struct NpcScope final {
  NpcScope();
  ~NpcScope();
  size_t before = 0;
  };

/// Index of the character in the world, -1 if it is not there
int64_t npcIndex(World& world, const Npc& npc);

/// touch:button: a button of a mod was tapped
void        touchButton(size_t index);
/// a finger on the window of a mod (touch.pointer): 0..8192, phase 0 down, 1 move, 2 up
void        touchPointer(float x, float y, int phase);
/// touch:world: a tap on a free place of the game (0..8192), `from` and `dir` are the ray of the camera through it
void        touchWorld(float x, float y, const Tempest::Vec3& from, const Tempest::Vec3& dir);
/// What the player looks at in this frame, for the object `focus`
void        noteFocus(const Focus& f);
/// The player aims with the camera now (rules.configure: freeAim), for focus.aiming()
void        noteAiming(bool aims);

/// What a character plays: [[sequence, ms since it has started, comb, body state], ...]
JSValue animationOf(JSContext* ctx, Npc& npc);

/// Name of a script symbol of an instance, "" if there is no such
std::string instanceName(World& world, size_t symbol);
/// Finds an item or a character instance by its name
size_t      findInstance(World& world, std::string_view name);

// --- events of the game for the mods, called from the main window
void tick();
/// The hidden visuals (VisualFilter) are applied to this world, the frame does not need to do it again
void noteVisualFilter(const World* world);
void keyEvent(const Tempest::KeyEvent& e, bool down);
bool isKeyDown(std::string_view name);
std::string keyName(int key);
/// A line of a dialogue starts (dialog:line: text, speaker, voice, player, recorded). True when a mod reads it with tts.speak:
/// the line then lasts as long as it is read, and its recording is silent.
bool dialogLine(std::string_view text, int voice, std::string_view speaker, bool isPlayer, bool recorded);
/// combat:hit: false when a mod does not let the character hurt the other one (the plugins of Union against friendly fire)
bool canDamage(Npc& attacker, Npc& victim, int32_t damageType);

/// combat:damage: a hit has taken `value` of health
void onDamage(Npc& attacker, Npc& victim, int32_t value, int32_t damageType, bool critical);
/// player:use: the player has read a book or used a thing, the name of the function of the scripts
void onUseFunction(std::string_view name);

/// The scripts call a function that the game does not have: the arguments are taken from the stack and a value is put there, the one of a mod
/// (scripts.define) or 0. false: no mod has answered
bool scriptCall(zenkit::DaedalusVm& vm, zenkit::DaedalusSymbol& sym);
/// The 32 bits of a number of a variable of the scripts, read or written: the plugins of Union have the variables in their memory
bool scriptValue(uint32_t symbol, uint32_t at, uint32_t& bits, bool write);

// --- the screen, see hud.configure
struct HudIcon {
  std::string image;
  std::string text;               // in the code page of the game
  uint32_t    color = 0xFFFFFF;
  };
/// The items of screen.draw out of a list of a mod
std::vector<ModOverlay::Item> overlayItems(JSContext* ctx, JSValueConst list);
/// A bar of the game: its frame and the place inside of it that is full at the maximum, in pixels
struct HudBar {
  std::string   id;               // health, mana or breath
  Tempest::Rect rect, inner;
  int           value = 0, max = 0;
  };
struct FocusStyle {
  std::string          name;      // instead of the name of the thing, in the code page of the game
  bool                 hasColor = false;
  uint32_t             color    = 0xFFFFFF;
  Tempest::Point       at;        // the middle of the name and its base line
  int                  height   = 0;     // of the font of the name
  float                scale    = 1.f;   // of the font of the name
  bool                 hasBar   = false;
  HudBar               bar;       // the health of the character
  std::string          barBack, barFill;   // the pictures of the bar, empty: the ones of the game
  bool                 numbers  = false; // the mod has drawn the number of it
  std::vector<ModOverlay::Item> items;   // what the mod draws over all that
  };
/// hud:focus: how the thing in the focus looks, false when no mod asks for it
bool focusStyle(const Focus& focus, FocusStyle& out);
/// The bars of the hero that are on the screen, for the event hud:bars: a mod draws something at them
struct HudPicture {
  Tempest::Painter&          painter;
  std::string                layout;             // screen, touch (over the hotbar) or bag (the inventory of the touch interface)
  const std::vector<HudBar>& bars;
  const Item*                selected = nullptr; // in the open inventory
  bool                       freeGap  = true;    // nothing stands between the bars
  float                      scale    = 1.f;     // of the font of the interface
  };
/// {id, x, y, width, height, inner, value, max}, 0..8192 of the screen
JSValue wrapBar(JSContext* ctx, const HudBar& b);
/// true: the mod has drawn the numbers of the bars itself
bool barsPaint(HudPicture& pic);
/// save:quick, before a quick save: a mod may give another slot (1..SaveStore::QuickSlots), another name and a text for the player (in the code
/// page of the game). false when no mod asks for it
bool quickSaving(size_t& slot, std::string& name, std::string& text);
/// load:quick, before a quick save is loaded: the text for the player after it, "" without one
std::string quickLoading(size_t slot, const std::string& name);

/// hud:label: the label of an item in the inventory, nullptr without one. Asked once for an instance
const HudIcon* itemLabel(const Item& item);
void clearLabels();

// --- the inventory, see inventory.configure
/// The item is in the category of the mod (its index). `find`: it is one that the mod looks for (inventory:find, asked once for an instance)
bool inventoryMatches(const Item& item, int category, bool find);
/// The mod marks it as the things that are worn (inventory.used)
bool inventoryUsed(const Item& item);
/// inventory:key: a key while the mod wants the keys (inventory.typing): Escape, Return, Back, or a letter in UTF-8
void inventoryKey(std::string_view key, const std::string& text);
/// inventory:item: what a mod adds to the description of an item of the player's bag (`own`) or of the other list
struct ItemLook {
  struct Mark {
    std::string text;             // behind the number of the row
    uint32_t    color = 0xFFFFFF;
    };
  std::string note;               // a line under the title
  Mark        marks[6];           // of the rows
  };
ItemLook inventoryItem(const Item& item, Npc& player, bool own);
/// inventory:paint: a mod draws something in the inventory of the touch screen
struct InventoryPicture {
  Tempest::Painter& painter;
  bool              front    = false;   // over the things, else under them
  float             scale    = 1.f;     // of the font of the inventory
  Tempest::Rect     info;               // the place of the description, over the buttons; empty: there is none
  Tempest::Rect     slot;               // of the selected item, empty when it is not on the screen
  const Item*       selected = nullptr;
  };
/// true: the description of the item is not drawn, the mod has something else there
bool inventoryPaint(InventoryPicture& pic);
/// The pictures of a mod in the slot of the item, under it or over it (inventory.icons)
void inventoryIcons(const Item& item, bool own, bool behind, const std::function<void(const InventoryOptions::Icon&)>& f);
/// The item has the mark of a new one
bool inventoryMarked(const Item& item);
/// inventory:tab: false when the mod has taken the tap for itself
bool inventoryTab(int category, const Item* selected);
/// inventory:button, inventory:select
void inventoryButton(size_t index, const Item* selected);
void inventorySelect(const Item* selected);
void inventoryTick(uint64_t dt);
/// What is known of the items is asked again
void clearInventory();
/// inventory:close: the player has looked at his things
void inventoryClosed();

/// combat:attributes: what the attributes of the attacker add to a hit with a weapon, the plugins of Union may change it
int32_t attributeBonus(Npc& attacker, Npc& victim, int32_t damageType, int32_t bonus);
/// combat:attributes of a shot (`ranged`, no victim yet): what the attributes add to an arrow or a bolt (the dexterity in Gothic 2)
int32_t rangedAttributeBonus(Npc& attacker, int32_t damageType, int32_t bonus);

}
