#pragma once

#include <functional>
#include <set>
#include <string>
#include <vector>

#include "guestmem.h"
#include "x86cpu.h"

namespace Union {

/// The process that a plugin of Union sees: the image of Gothic.exe of the player at its address, the plugins (DLL) and
/// a small part of Windows. The code of the engine does not run in it, unless it is allowed: the functions of the engine
/// are answered by the host (define), the places that OpenGothic knows are run piece by piece (run), so what a plugin has
/// changed in the image (a hook at the begin of a function, a CALL in the middle, other bytes) works as in the original.
class Vm final {
  public:
    static constexpr ptr32_t ExeBase   = 0x00400000;
    static constexpr ptr32_t StackTop  = 0x0F100000;
    static constexpr ptr32_t StackSize = 0x00100000;
    static constexpr ptr32_t DllBegin  = 0x10000000;
    static constexpr ptr32_t DllEnd    = 0x20000000;
    static constexpr ptr32_t HeapBegin = 0x20000000;
    static constexpr ptr32_t HeapSize  = 0x10000000;
    static constexpr ptr32_t ThunkBase = 0x70000000;
    static constexpr ptr32_t ReturnPad = 0x6FFF0000;
    static constexpr ptr32_t Teb       = 0x7EFD0000;
    static constexpr ptr32_t KernelHandle = 0x7DD60000;    // what GetModuleHandle("kernel32") gives, there is nothing

    struct Patch { ptr32_t address = 0; uint32_t size = 0; };

    struct Plugin {
      std::string        name;
      ptr32_t            base  = 0;
      ptr32_t            entry = 0;
      uint32_t           size  = 0;
      std::vector<Patch> patches;       // what it has changed in the code of the exe
      };

    /// The functions that a plugin of Union 1.0 gives to the core, in its order (CApplication::CreateRefApplication)
    enum Event : uint32_t {
      Game_Entry, Game_Init, Game_Exit, Game_Loop, Game_SaveBegin, Game_SaveEnd, Game_LoadBegin_NewGame, Game_LoadEnd_NewGame,
      Game_LoadBegin_SaveGame, Game_LoadEnd_SaveGame, Game_LoadBegin_ChangeLevel, Game_LoadEnd_ChangeLevel, Game_LoadBegin_Trigger,
      Game_LoadEnd_Trigger, Game_Pause, Game_Unpause, Game_DefineExternals, Game_PreLoop, Game_PostLoop, Game_MenuLoop, Game_ApplyOptions,
      EventCount
      };

    /// the calls of the host to functions of the plugins are limited, a DllMain may look through the whole exe
    static constexpr uint64_t CallBudget = 20'000'000;
    static constexpr uint64_t LoadBudget = 1'500'000'000;

    Vm();

    GuestMem  mem;
    X86Cpu    cpu;
    GuestHeap heap;
    /// what the core of Union calls the engine: 1 Gothic 1, 2 Gothic Sequel, 3 Gothic 2, 4 Night of the Raven
    uint32_t  engine = 4;
    /// the time in milliseconds, for tests; empty: the clock of the computer
    std::function<uint64_t()> clock;
    /// the mouse in pixels (GetCursorPos): the last touch on a window of a plugin
    uint32_t cursorX = 0, cursorY = 0;
    /// the count of ShowCursor: the mouse of Windows is shown from 0 (a window of a plugin wants a mouse)
    int32_t  cursorCount = -1;
    /// the window of the game (GetForegroundWindow): always in the front
    static constexpr uint32_t GameWindow = 0x00010010;
    /// messages: what the plugins do not have here
    std::function<void(const std::string&)> log;
    /// the file of a DLL that a plugin needs (SHW32.DLL, the core of Union 1.0, or another plugin), false: there is none
    std::function<bool(const std::string& name, std::string& file)> library;
    /// a file of the folder of the game, only for reading ("System\\SystemPack.ini"), false: there is none
    std::function<bool(const std::string& path, std::string& file)> readFile;

    /// what is there in the folder of the game: 0 nothing, 1 a file, 2 a folder. The parts of the path, none of them is ".."
    std::function<int(const std::vector<std::string>& path)> exists;
    /// is there a file of this name in the archives of the game?
    std::function<bool(const std::string& name)> resource;

    /// The image of the program of the game. Throws a Fault if it is not a program of 32 bits at 0x400000.
    void          loadExe(const std::string& file);
    bool          hasExe() const { return textSize!=0; }
    /// the piece is in a section of the program that the program itself writes (.data, .bss): Ikarus may write there too, the
    /// code and the constants stay as the program and the plugins have them
    bool          isExeData(ptr32_t address, uint32_t size) const;

    /// Loads a DLL and calls its DllMain. Throws a Fault, the image of the exe is then as it was before.
    const Plugin& load(const std::string& name, const std::string& file);
    const std::vector<Plugin>& plugins() const { return list; }
    /// the address of an export of a loaded DLL, 0: there is none
    ptr32_t       exportOf(const std::string& module, const std::string& name) const;
    /// Calls the function of the plugin for the event, false: it has none. What it changes in the exe is added to its patches.
    /// A plugin does its work in many functions that it calls one after another. One that fails is given up and the others go on, see runParts.
    bool          event(const std::string& plugin, uint32_t event);

    /// a function of a plugin that has failed inside of an event; it is not called any more after MostFailures times
    struct Failure {
      std::string plugin;
      std::string place;            // the function
      std::string why;              // of the last time
      uint32_t    count = 0;
      };
    static constexpr uint32_t MostFailures = 3;
    const std::vector<Failure>& failures() const { return failed; }

    /// The host answers for the function of the engine; `bytes` is what it takes from the stack (the arguments of
    /// thiscall and stdcall, 0 for cdecl). A plugin may hook it: the function begins with a NOP of 5 bytes.
    void          define(ptr32_t address, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn);
    /// the original code of the exe is used for this function
    void          allow(ptr32_t address) { allowed[address] = true; }
    /// the same for everything in [begin, end): the C library of the exe
    void          allow(ptr32_t begin, ptr32_t end) { ranges.emplace_back(begin,end); }

    /// a call from the host, with the hooks of the plugins
    uint32_t      call(ptr32_t address, uint32_t ecx, uint32_t edx, const std::vector<uint32_t>& args, uint64_t budget = CallBudget);
    /// Runs a piece of code from `start` to `stop` (which is not run). `regs` are taken and given back; esp 0: a new frame.
    void          run(ptr32_t start, ptr32_t stop, uint32_t (&regs)[8]);

    bool          isPatched(ptr32_t address, uint32_t size) const;

  private:
    struct Image;
    /// a DLL that is in the memory: a plugin or the core of Union
    struct Module {
      std::string                              name;       // upper case
      ptr32_t                                  base = 0;
      std::unordered_map<std::string,ptr32_t>  exports;    // by the name and by "#ordinal"
      };
    ptr32_t       loadModule(const std::string& name, const std::string& file, Plugin& p);
    const Module* findModule(const std::string& name) const;
    const Module* needModule(const std::string& name);
    void          readExports(const Image& pe, Module& m);
    ptr32_t       mapImage(const Image& pe, ptr32_t base);
    void          relocate(const Image& pe, ptr32_t base);
    void          bindImports(const Image& pe, ptr32_t base);
    ptr32_t       importOf(const std::string& dll, const std::string& name, bool fromExe = false);
    void          setupWindows();
    void          setupWindows2();
    void          setupWindows3();
    int32_t       scan(const std::string& text, const std::string& format, ptr32_t args);
    void          setupStreams();
    void          searchInHost(ptr32_t core, uint32_t size, ptr32_t compareText);
    void          addTo(ptr32_t array, const std::vector<uint32_t>& values);
    void          bind(const char* name, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn);
    std::vector<Patch> changes(const std::vector<uint8_t>& before) const;
    std::vector<uint8_t> textNow() const;
    std::string   format(ptr32_t fmt, ptr32_t args, bool wide = false) const;
    std::string   wstr(ptr32_t a, uint32_t limit = 65536) const;
    void          writeWide(ptr32_t dst, const std::string& s);
    std::string   place(ptr32_t a) const;
    std::string   callers() const;
    void          runParts(ptr32_t function, uint64_t budget);
    uint32_t      argumentsOf(ptr32_t function) const;
    std::vector<Failure>                    failed;
    std::unordered_map<ptr32_t,size_t>      failedAt;       // the place of the call -> its number in `failed`
    const Plugin*                           running = nullptr;

    static constexpr int Callers = 4;
    ptr32_t       dynamicCast(ptr32_t object, int32_t delta, ptr32_t target) const;
    int           kindOf(const std::string& path) const;
    uint32_t      openFile(const std::string& path, bool write);

    /// an open file of a plugin: its text is in the memory, what is written goes nowhere
    struct File { std::string data; size_t pos = 0; bool sink = false; bool eof = false; };

    struct Import { uint32_t bytes = 0; std::function<uint32_t(X86Cpu&)> fn; };
    std::unordered_map<std::string,Import>  windows;
    std::unordered_map<uint32_t,File>       files;
    uint32_t                                nextFile  = 0x5000;
    std::set<std::string>                   notGiven;          ///< files that a plugin has asked for and does not get, for the log
    uint32_t                                nextHandle= 0x100;
    uint32_t                                lastError = 0;
    uint32_t                                tlsNext   = 0;
    std::vector<uint32_t>                   tls;
    std::unordered_map<std::string,ptr32_t> thunks;
    ptr32_t                                 nextThunk = ThunkBase;
    ptr32_t                                 nextDll   = DllBegin;

    std::unordered_map<ptr32_t,bool>        allowed;
    std::vector<std::pair<ptr32_t,ptr32_t>> ranges;
    std::vector<Plugin>                     list;
    std::vector<std::unique_ptr<Module>>    modules;
    std::vector<std::string>                loading;       // DLLs that need each other in a circle are an error
    uint32_t                                tlsSlots = 0;
    ptr32_t                                 textBase = 0;
    uint32_t                                textSize = 0;
    std::vector<std::pair<ptr32_t,ptr32_t>> exeData;       // [begin, end) of the sections that the program writes
    uint32_t                                watchSize = 0; // the code and the constants: where the changes are looked for
    std::vector<uint8_t>                    original;    // the code of the exe with the answers of the host in it
  };

}
