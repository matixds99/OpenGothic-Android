#pragma once

#include <functional>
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

    struct Patch { ptr32_t address = 0; uint32_t size = 0; };

    struct Plugin {
      std::string        name;
      ptr32_t            base  = 0;
      ptr32_t            entry = 0;
      uint32_t           size  = 0;
      std::vector<Patch> patches;       // what it has changed in the code of the exe
      };

    /// the calls of the host to functions of the plugins are limited, a DllMain may look through the whole exe
    static constexpr uint64_t CallBudget = 20'000'000;
    static constexpr uint64_t LoadBudget = 1'500'000'000;

    Vm();

    GuestMem  mem;
    X86Cpu    cpu;
    GuestHeap heap;
    /// messages: what the plugins do not have here
    std::function<void(const std::string&)> log;

    /// The image of the program of the game. Throws a Fault if it is not a program of 32 bits at 0x400000.
    void          loadExe(const std::string& file);
    bool          hasExe() const { return textSize!=0; }

    /// Loads a DLL and calls its DllMain. Throws a Fault, the image of the exe is then as it was before.
    const Plugin& load(const std::string& name, const std::string& file);
    const std::vector<Plugin>& plugins() const { return list; }

    /// The host answers for the function of the engine; `bytes` is what it takes from the stack (the arguments of
    /// thiscall and stdcall, 0 for cdecl). A plugin may hook it: the function begins with a NOP of 5 bytes.
    void          define(ptr32_t address, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn);
    /// the original code of the exe is used for this function
    void          allow(ptr32_t address) { allowed[address] = true; }

    /// a call from the host, with the hooks of the plugins
    uint32_t      call(ptr32_t address, uint32_t ecx, uint32_t edx, const std::vector<uint32_t>& args, uint64_t budget = CallBudget);
    /// Runs a piece of code from `start` to `stop` (which is not run). `regs` are taken and given back; esp 0: a new frame.
    void          run(ptr32_t start, ptr32_t stop, uint32_t (&regs)[8]);

    bool          isPatched(ptr32_t address, uint32_t size) const;

  private:
    struct Image;
    ptr32_t       mapImage(const Image& pe, ptr32_t base);
    void          relocate(const Image& pe, ptr32_t base);
    void          bindImports(const Image& pe, ptr32_t base);
    ptr32_t       importOf(const std::string& dll, const std::string& name);
    void          setupWindows();
    void          bind(const char* name, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn);
    std::vector<Patch> changes(const std::vector<uint8_t>& before) const;
    std::vector<uint8_t> textNow() const;
    std::string   format(ptr32_t fmt, ptr32_t args) const;

    struct Import { uint32_t bytes = 0; std::function<uint32_t(X86Cpu&)> fn; };
    std::unordered_map<std::string,Import>  windows;
    std::unordered_map<std::string,ptr32_t> thunks;
    ptr32_t                                 nextThunk = ThunkBase;
    ptr32_t                                 nextDll   = DllBegin;

    std::unordered_map<ptr32_t,bool>        allowed;
    std::vector<Plugin>                     list;
    ptr32_t                                 textBase = 0;
    uint32_t                                textSize = 0;
    std::vector<uint8_t>                    original;    // the code of the exe with the answers of the host in it
  };

}
