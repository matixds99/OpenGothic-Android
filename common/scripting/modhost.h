#pragma once

#include <array>
#include <cstdint>
#include <deque>
#include <filesystem>
#include <functional>
#include <map>
#include <thread>
#include <mutex>
#include <memory>
#include <set>
#include <string>
#include <string_view>
#include <vector>

#include <quickjs.h>

#include "scripting/combatoptions.h"
#include "scripting/gamerules.h"
#include "scripting/hudoptions.h"
#include "scripting/inventoryoptions.h"

/// JavaScript mods. The host knows nothing about the game, it is told about it by a binder (see ModHost::binder).
/// The objects of the scripts are in the files of the api/ folder, one file for one object.
namespace Scripting {

constexpr const char* HostVersion = "1.0.0";
constexpr int         ApiVersion  = 1;

/// A file of a mod that is a part of the program (see cmake/embedmods.cmake)
struct BuiltinFile {
  const char*          path;
  const unsigned char* data;
  size_t               size;
  };

/// Files of a mod: a folder or a zip file
class ModSource {
  public:
    virtual ~ModSource() = default;

    virtual bool        read  (std::string_view path, std::string& out) const = 0;
    virtual bool        exists(std::string_view path) const = 0;

    /// Opens a folder or a zip file with a mod. Returns null if there is no mod.
    static std::shared_ptr<ModSource> open(const std::filesystem::path& path);
    /// A mod that is in the memory
    static std::shared_ptr<ModSource> memory(const BuiltinFile* files, size_t count);
  };

struct Manifest {
  std::string              id;
  std::string              name;
  std::string              version = "1.0.0";
  std::string              author;
  std::string              description;
  std::string              main    = "index.js";
  bool                     module  = false;     // "type": "module"
  std::vector<std::string> game;                // empty: any
  int                      apiVersion = ApiVersion;

  static bool parse(std::string_view json, Manifest& out, std::string& error);
  };

/// A row of a page of the options that a mod makes
struct MenuRow {
  enum Type : uint8_t { Text, Button, Switch, Choice, Slider };
  Type                     type = Text;
  std::string              id, label, hint;
  std::vector<std::string> items;
  double                   value = -1;     // -1: not known
  };

struct MenuPage {
  std::string              title;
  bool                     back = false;   // a page inside of the page: the button "back" goes to the one before
  std::vector<MenuRow>     rows;
  };

struct MenuPageRef {
  std::string              mod, id, label;
  std::string              replaces;       // the page comes instead of this menu of the game (its name in MENU.DAT)
  std::vector<std::string> into;           // or its rows come under the ones of the first of these menus that there is
  };

class Mod final {
  public:
    enum class State : uint8_t {
      Stopped,
      Running,
      Failed
      };

    Manifest                     manifest;
    std::filesystem::path        path;
    std::shared_ptr<ModSource>   source;
    State                        state   = State::Stopped;
    bool                         enabled = false;   // started with the game
    std::string                  error;
    uint64_t                     startedAt = 0;
    size_t                       errors    = 0;

    bool isRunning() const { return state==State::Running; }

    // What the scripts of the mod have left in the context. Owned by the host and the objects of api/.
    struct Handler {
      uint32_t id   = 0;
      JSValue  fn   = JS_UNDEFINED;
      bool     once = false;
      };
    struct Timer {
      uint32_t             id       = 0;
      uint64_t             due      = 0;
      uint64_t             interval = 0;
      JSValue              fn       = JS_UNDEFINED;
      std::vector<JSValue> args;
      };
    struct Command {
      JSValue     fn = JS_UNDEFINED;
      std::string help;
      };
    /// A tab of the menu of the mods, which the mod draws: see ui.tab and ModHost::drawTab
    struct Tab {
      std::string title;
      JSValue     fn     = JS_UNDEFINED;
      bool        failed = false;   // it has thrown: it is not drawn again until the mod is reset
      };

    /// A page in the options of the game: see menu.page and ModHost::viewMenu
    struct Page {
      std::string id, label, replaces;
      std::vector<std::string> into;
      JSValue     view   = JS_UNDEFINED;
      JSValue     change = JS_UNDEFINED;
      };

    JSContext*                                 ctx = nullptr;
    std::map<std::string,std::vector<Handler>> events;
    std::vector<Timer>                         timers;
    std::map<std::string,Command>              commands;
    std::vector<Tab>                           tabs;
    std::vector<Page>                          pages;
    bool                                       restart = false;   // GothicJS.restart(): in the next frame
    std::map<std::string,JSValue>              modules;     // files loaded with require
    JSValue                                    storage      = JS_UNDEFINED;
    bool                                       storageDirty = false;
    uint64_t                                   storageSaved = 0;
    uint32_t                                   nextId       = 1;
    std::shared_ptr<void>                      netState;    // connections of the mod, see api/api_net.cpp
    std::shared_ptr<void>                      unionState;  // the process of the plugins of Union, see api/api_union.cpp
    bool                                       fastForward  = false;   // touch.fastForward(true)
    bool                                       pointer      = false;   // touch.pointer(true)
    uint32_t                                   held         = 0;       // input.hold(...): a bit for every action, KeyCodec::Action
    bool                                       locksInFocus = false;   // focus.locks(true)
    CombatOptions                              combat;                 // combat.configure(...)
    HudOptions                                 hud;                    // hud.configure(...)
    InventoryOptions                           inventory;              // inventory.configure(...)
    InventorySize                              inventorySize;          // inventory.layout(...)
    GameRules                                  rules;                  // rules.configure(...)
    std::map<std::string,JSValue>              externals;              // scripts.define(...), the names in lower case
    std::map<std::string,int>                  externalErrors;
    std::map<std::string,JSValue>              watches;                // scripts.watch(...), the names in lower case
    std::vector<TouchButton>                   buttons;                // touch.buttons(...)
    std::vector<std::string>                   hideVisuals;            // world.setHiddenVisuals(...)
  };

class ModHost;

/// Mods that come with the program, the code is generated by cmake/embedmods.cmake
void registerBuiltinMods(ModHost& host);

class ModHost final {
  public:
    struct LogLine {
      enum Level : uint8_t { Info, Warn, Error, Debug };

      uint64_t    serial = 0;
      Level       level  = Info;
      std::string source;
      std::string text;
      };

    static ModHost& inst();

    /// The scripts of the game call the mods while a world is loaded, in a thread of its own, and the window goes on in the other one: only
    /// one of them is in the runtime of JavaScript at a time. Everything that touches a JSValue needs the lock; the same thread may take it again.
    class Lock final {
      public:
        explicit Lock(ModHost& host);
        /// does not wait: check it with `if(lock)`
        Lock(ModHost& host, std::try_to_lock_t);
        explicit operator bool() const { return guard.owns_lock(); }

      private:
        std::unique_lock<std::recursive_mutex> guard;
      };

    /// Folders with mods: every folder with manifest.json or zip file is a mod
    void addRoot(const std::filesystem::path& dir);
    const std::vector<std::filesystem::path>& roots() const { return rootDirs; }

    /// Where mods keep their data and where the list of enabled mods is stored
    void setDataDir(const std::filesystem::path& dir);
    const std::filesystem::path& dataDir() const { return data; }

    /// Mods that are not mentioned in the list of enabled mods are started when it is set
    void setEnabledByDefault(bool on) { enabledByDefault = on; }

    /// Name of the game: G1, G2. Mods can be made for one of them.
    void setGame(std::string_view g) { game = g; }
    const std::string& gameName() const { return game; }

    void setPlatform(std::string_view p) { platform = p; }
    const std::string& platformName() const { return platform; }

    /// Adds objects of the game to the context of a mod
    std::function<void(JSContext*, Mod&)> binder;

    /// Everything that is written by mods and by the host goes here too
    std::function<void(const LogLine&)>   logSink;

    // --- the plugins of Union (the object `union` of the scripts), the files are found by the game
    struct UnionFile {
      std::string                           name;    // ZNOFRIENDLYFIRE.DLL
      std::string                           where;   // the volume or the folder
      std::string                           path;    // SYSTEM/AUTORUN/X.D, NINJA/PATCH, SYSTEM/UNION.PATCH: for unionText
      };
    std::function<bool(std::string& file)>                          unionExe;
    std::function<std::vector<UnionFile>()>                         unionPlugins;
    std::function<bool(const std::string& name, std::string& file)> unionRead;
    std::function<bool(const std::string& path, std::string& file)> unionFile;
    /// what is there in the folder of the game: 0 nothing, 1 a file, 2 a folder
    std::function<int(const std::vector<std::string>& path)>        unionExists;
    /// is there a file of this name in the archives of the game?
    std::function<bool(const std::string& name)>                    unionResource;
    /// a setting of the game (Gothic.ini), false: there is none. unionKeep saves {section, name, value}
    std::function<bool(const std::string& section, const std::string& name, std::string& value)> unionSetting;
    std::function<void(const std::vector<std::array<std::string,3>>& values)> unionKeep;
    /// the clock of the plugins in milliseconds, only tests have one
    std::function<uint64_t()>                                       unionClock;
    /// a number of a variable of the scripts of the game (its 32 bits), read or written. false: there is none
    std::function<bool(uint32_t symbol, uint32_t at, uint32_t& bits, bool write)> unionValue;
    /// the variables of a character of the scripts (AIVAR) and how many there are, nullptr: it is not there
    std::function<int32_t*(JSContext* ctx, JSValueConst npc, size_t& count)> unionVars;
    std::function<std::vector<UnionFile>()>                        unionScripts;   // the .D and .SRC files of System/Autorun, unionRead reads the .D too
    std::function<std::vector<UnionFile>()>                        unionNinja;     // the patches of Ninja (Ninja/<NAME> in a volume)
    std::function<std::vector<UnionFile>()>                        unionPatches;   // the .patch files of Union
    /// a text of the plugins by its path in the game (SYSTEM/AUTORUN/..., NINJA/..., SYSTEM/X.PATCH): the folder first, then the volumes
    std::function<bool(const std::string& path, std::string& file)> unionText;
    /// what the scripts of the plugins are compiled for: the engine as zParserExtender names it (G1, G2 without the addon, G2A), the name of
    /// the ini of the modification (GOTHICGAME without one, as Ninja has it) and its volumes ([FILES] VDF), for META Engine and Mod
    struct UnionGame {
      std::string              engine = "G2A";
      std::string              mod    = "GOTHICGAME";
      std::vector<std::string> vdfs;
      };
    std::function<UnionGame()>                                      unionGame;

    // --- mods
    /// A mod that comes with the program. It is found by scan() unless a folder or a zip file has a mod of the same id:
    /// so a mod of the program can be replaced by a newer one in the folder of the mods.
    void addBuiltin(std::string_view id, const BuiltinFile* files, size_t count);
    void scan();
    const std::vector<std::unique_ptr<Mod>>& mods() const { return list; }
    Mod* find(std::string_view id);

    bool start(Mod& mod);
    void stop (Mod& mod);
    bool reset(Mod& mod);
    void setEnabled(Mod& mod, bool on);

    void startEnabled();
    void stopAll();
    size_t runningCount() const;
    /// A running mod has asked for the fast forward (touch.fastForward(true)): only then the touch interface shows
    /// the button on the HUD and the setting of the speed. Without such a mod the game is vanilla.
    bool   fastForwardWanted() const;
    /// a mod shows a window of its own that is used with a finger: the controls make place for it
    bool   pointerWanted() const;
    /// Options of the first running mod that has switched the combat display on (active==false when there is none)
    CombatOptions combatOptions() const;
    /// What the first running mod with hud.configure wants, the vanilla screen without such a mod
    const HudOptions& hudOptions() const;
    /// The categories of the inventory of the first running mod with inventory.configure
    const InventoryOptions& inventoryOptions() const;
    /// The size of its windows of the first running mod with inventory.layout
    const InventorySize&    inventorySize() const;
    /// The rules of the first running mod with rules.configure, the vanilla ones without such a mod
    const GameRules& gameRules() const;
    /// The running mod that answers for this function of the scripts of the game, nullptr without one
    Mod* externalOf(std::string_view name) const;
    /// The running mods that watch this function of the scripts (scripts.watch), in their order
    std::vector<Mod*> watchersOf(std::string_view name) const;
    /// The buttons of all running mods on the screen of a phone, at most MaxTouchButtons
    std::vector<TouchButton> touchButtons() const;
    static constexpr size_t  MaxTouchButtons = 7;
    /// The actions of the game that the running mods hold down (input.hold): a bit for every KeyCodec::Action
    uint32_t heldActions() const;
    /// a mod wants the locked chests and doors in the focus also while the hero has a weapon or a spell in his hands (focus.locks)
    bool     locksInFocus() const;
    /// The speed of the game now (1: the normal one), and the wish of a mod to switch it: see touch.toggleSpeed
    float  speedNow     = 1.f;
    bool   speedToggled = false;
    bool   quickLoadAsked = false;   // savegame.quickLoad(), after the frame of the mods
    bool   menuCloseAsked = false;   // menu.close(), after the frame of the mods: the page that has asked is still drawn
    /// Gives `visualSink` the words of the visuals that the running mods want hidden (world.setHiddenVisuals). Nothing
    /// is hidden without such a mod.
    void   refreshVisualFilter();
    /// The game takes the words here (VisualFilter)
    std::function<void(std::vector<std::string>)> visualSink;
    /// A mod has stopped (its id): the game takes away what it has put in the world
    std::function<void(const std::string&)> stopSink;

    // --- frame
    void tick(uint64_t nowMs);
    uint64_t nowMs() const { return now; }

    /// Calls handlers of the event in all running mods. arg creates the argument in the context of a mod.
    using ArgBuilder = std::function<JSValue(JSContext*)>;
    void emit(std::string_view event, const ArgBuilder& arg = {});
    /// As emit, but the handlers may change the argument (the fields of the object): `read` sees it after each mod
    void filter(std::string_view event, const ArgBuilder& arg, const std::function<void(JSContext*,JSValueConst)>& read);
    bool hasHandlers(std::string_view event) const;
    /// Calls handlers of one mod
    void emitTo(Mod& mod, const std::string& event, JSValueConst arg, bool hasArg);

    /// Calls a function of a mod, the time of it is limited (callLimitMs)
    uint64_t callLimitMs = 400;
    /// The memory of all the mods together. A handler that needs more for a while (the event "parser") raises it, and sets
    /// MemoryLimit again when it ends: the memory that is not used any more is collected first
    static constexpr size_t MemoryLimit = size_t(192)*1024*1024;
    void     memoryLimit(size_t bytes);
    JSValue invoke(Mod& mod, JSValueConst fn, JSValueConst self, int argc, JSValueConst* argv, std::string_view what);
    /// the mod and the function of the scripts that runs now ("union: B_REFRESHATINSERT"), empty: none. For crash.log
    static const char* currentCall();
    void    report(Mod& mod, std::string_view what);

    void saveStorage(Mod& mod);

    /// Draws a tab of a mod: its function is called in the frame of the menu, and the widgets that it calls (ui)
    /// are drawn at once. Only here the widgets work.
    void drawTab(Mod& mod, size_t index);
    bool isDrawing() const { return drawing; }

    // --- the pages of the mods in the options of the game, see api/api_menu.cpp. The texts are UTF-8.
    std::vector<MenuPageRef> menuPages() const;
    bool     viewMenu  (const MenuPageRef& page, std::string_view language, MenuPage& out);
    /// the player has changed a row; the value is the one of the type: 0 or 1, the number of the item, 0..1
    void     changeMenu(const MenuPageRef& page, const std::string& id, MenuRow::Type type, double value);
    void     refreshMenu() { ++menuSerial; }
    /// another number: the pages have to be asked again
    uint64_t menuRevision() const { return menuSerial; }

    /// The code of a plugin of Union works: it is not the time of the script, the clock of it stands (and of the answers in
    /// JavaScript, they get a limit of their own). 0: it stands already.
    uint64_t pauseClock();
    void     continueClock(uint64_t left);

    // --- console
    void execute(std::string_view line);
    std::string evaluate(Mod& mod, std::string_view code, bool& ok);
    std::vector<std::string> commandNames() const;

    void log(LogLine::Level level, std::string_view source, std::string_view text);
    const std::deque<LogLine>& lines() const { return history; }
    uint64_t serial() const { return nextSerial; }
    void clearLog() { history.clear(); }

  private:
    /// the limit of the stack is the one of the thread that works now
    void   enterThread();

    std::recursive_mutex               mutex;
    std::thread::id                    creator, worker;
    uint64_t                           menuSerial = 0;

    ModHost();
    ~ModHost();
    ModHost(const ModHost&) = delete;

    void   loadEnabled();
    void   saveEnabled() const;
    void   loadStorage(Mod& mod);
    void   release(Mod& mod);
    void   pumpJobs();
    bool   loadMain(Mod& mod);
    void   runTimers(Mod& mod);

    static int          interrupt(JSRuntime*, void* self);
    static char*        normalizeModule(JSContext* ctx, const char* base, const char* name, void* self);
    static JSModuleDef* loadModule(JSContext* ctx, const char* name, void* self);

    JSRuntime*                         rt = nullptr;
    std::vector<std::unique_ptr<Mod>>  list;
    std::vector<std::filesystem::path> rootDirs;
    std::filesystem::path              data;
    std::map<std::string,bool>         enabledState;
    bool                               enabledByDefault = true;
    std::string                        game     = "G2";
    std::string                        platform = "desktop";

    struct Builtin {
      std::string                id;
      std::shared_ptr<ModSource> source;
      };
    std::vector<Builtin>               builtins;
    std::set<std::filesystem::path>    skipped;    // old copies of the mods of the program, told once
    std::string                        builtinVersion(const std::string& id) const;

    std::deque<LogLine>                history;
    uint64_t                           nextSerial = 1;

    bool                               drawing  = false;
    Mod*                               running  = nullptr;
    uint64_t                           deadline = 0;
    bool                               clockStands = false;
    uint64_t                           now      = 0;
  };

}
