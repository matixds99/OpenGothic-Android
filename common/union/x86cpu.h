#pragma once

#include <bit>
#include <functional>
#include <memory>
#include <type_traits>
#include <unordered_map>
#include <vector>

#include "guestmem.h"

namespace Union {

/// An interpreter of 32-bit x86: the integer instructions, x87 and the part of SSE/SSE2 that Visual C++ writes.
/// UD2 (0F 0B) is a trap: the function of the host that is registered for its address answers it.
class X86Cpu final {
  public:
    enum Reg : uint8_t { EAX, ECX, EDX, EBX, ESP, EBP, ESI, EDI };

    union Xmm {
      uint8_t  b[16];
      uint16_t w[8];
      uint32_t d[4];
      uint64_t q[2];
      float    f[4];
      double   g[2];
      };

    struct State {
      uint32_t r[8] = {};
      uint32_t eip  = 0;
      bool     cf = false, af = false, zf = false, sf = false, of = false, df = false;
      uint8_t  pb   = 1;            // the last byte with a parity: who asks for it counts its bits, hardly anybody does
      double   st[8] = {};
      uint8_t  top  = 0;
      uint8_t  tag  = 0;            // a bit for every register that is in use
      uint16_t cw   = 0x027F;
      uint16_t cc   = 0;            // C0..C3 of the status word
      Xmm      xmm[8] = {};
      uint32_t mxcsr = 0x1F80;

      bool     pf() const { return (std::popcount(pb)&1)==0; }
      };

    /// An answer of the host. A copy is the same answer: a run holds one, because the function may register others (also at its own
    /// place), and what it keeps (the state of rand, a buffer that is made once) stays for the next call.
    struct Trap final {
      Trap() = default;
      template<class F, class = std::enable_if_t<!std::is_same_v<std::decay_t<F>,Trap>>>
      Trap(F&& f):fn(std::make_shared<std::function<void(X86Cpu&)>>(std::forward<F>(f))) {}
      void operator()(X86Cpu& c) const { (*fn)(c); }

      std::shared_ptr<std::function<void(X86Cpu&)>> fn;
      };

    /// A call that can be given up: how the machine was before it (parts, see Vm::runParts)
    struct Part {
      ptr32_t  to   = 0;            // the function
      ptr32_t  back = 0;            // where it comes back
      uint32_t r[8] = {};
      uint8_t  top  = 0, tag = 0;
      };
    static constexpr size_t PartDepth = 2;

    explicit X86Cpu(GuestMem& mem):mem(mem) {}

    GuestMem&  mem;
    State      s;
    ptr32_t    fsBase = 0;
    std::unordered_map<ptr32_t,Trap>               traps;
    /// called for every CALL and for every jump through a pointer or between far places: may throw a Fault
    std::function<void(ptr32_t from, ptr32_t to, bool call)> onBranch;
    /// only the ways into this part of the memory are told
    ptr32_t    branchBase = 0;
    uint32_t   branchSize = 0xFFFFFFFFu;

    /// the calls of the first levels that run now, while `watched`. onPart is asked before each of them, true: it is not called, onPart has moved
    /// the machine behind it
    std::vector<Part>                parts;
    bool                             watched = false;
    std::function<bool(const Part&)> onPart;
    uint32_t                         partEnd = 0;  // the place of the return address of the last of `parts`

    /// runs until eip is `stop`; a Fault after `budget` instructions
    void     run(ptr32_t stop, uint64_t budget = 20'000'000);

    /// the instructions of all runs until now
    uint64_t worked = 0;

    void     push(uint32_t v) { s.r[ESP]-=4; mem.write<uint32_t>(s.r[ESP],v); }
    void     dropPart() { parts.pop_back(); partEnd = parts.empty() ? 0 : parts.back().r[ESP]-4; }
    uint32_t pop()            { const uint32_t v = mem.read<uint32_t>(s.r[ESP]); s.r[ESP]+=4; return v; }
    /// an argument of the function whose trap runs
    uint32_t arg(uint32_t i) const { return mem.read<uint32_t>(s.r[ESP]+4+i*4); }
    /// the end of a trap: the return to the caller, `bytes` of arguments are taken from the stack
    void     ret(uint32_t bytes) { if(s.r[ESP]==partEnd) dropPart(); s.eip = pop(); s.r[ESP]+=bytes; }

    double   fpop() { const double v = st(0); s.tag &= uint8_t(~(1u<<s.top)); s.top = (s.top+1)&7; return v; }
    void     fpush(double v) { s.top = (s.top+7)&7; s.tag |= uint8_t(1u<<s.top); s.st[s.top] = v; }

  private:
    struct Modrm { uint8_t mod, reg, rm; ptr32_t addr; };

    double&  st(uint32_t i) { return s.st[(s.top+i)&7]; }

    bool     quick(const uint8_t* p);
    void     step();
    void     step0F();
    void     fpu(uint8_t op);
    bool     sse(uint8_t op);

    // the code is read from the page of the last instruction; a page that is mapped stays where it is
    template<class T> T fetch() {
      const uint32_t off = s.eip&(GuestMem::PageSize-1);
      if((s.eip>>GuestMem::PageBits)!=codePage) {
        code     = mem.page(s.eip);
        codePage = code==nullptr ? uint32_t(-1) : s.eip>>GuestMem::PageBits;
        }
      T v;
      if(code!=nullptr && off+sizeof(T)<=GuestMem::PageSize)
        std::memcpy(&v,code+off,sizeof(T)); else
        v = mem.readHere<T>(s.eip);       // the code of Ikarus in the shared memory is not run here
      s.eip += uint32_t(sizeof(T));
      return v;
      }
    Modrm    modrm();
    template<class T> T    getReg(uint8_t i) const;
    template<class T> void setReg(uint8_t i, T v);
    template<class T> T    getRm(const Modrm& m) const { return m.mod==3 ? getReg<T>(m.rm) : mem.read<T>(m.addr); }
    template<class T> void setRm(const Modrm& m, T v)  { if(m.mod==3) setReg<T>(m.rm,v); else mem.write<T>(m.addr,v); }
    template<class T> void szp(T v);
    template<class T> T    alu(uint8_t op, T a, T b);
    template<class T> T    aluNow(uint8_t op, T a, T b);
    template<class T> T    shift(uint8_t op, T a, uint32_t n);
    template<class T> void aluBlock(uint8_t form, uint8_t op);
    template<class T> void group3(const Modrm& m);
    template<class T> void group5(const Modrm& m);
    template<class T> void strings(uint8_t op);
    template<class T> void step8or32(uint8_t op);
    bool     cond(uint8_t c) const;
    uint32_t eflags() const;
    void     setEflags(uint32_t f);
    void     branch(ptr32_t to, bool call);
    void     compareFloat(double a, double b);
    double   roundFpu(double v) const;
    double   readF80(ptr32_t a) const;
    void     writeF80(ptr32_t a, double v);
    Xmm      rmXmm(const Modrm& m, uint32_t size) const;
    [[noreturn]] void unknown(const char* what) const;

    const uint8_t* code     = nullptr;
    uint32_t       codePage = uint32_t(-1);
    uint32_t tsc     = 0;
    ptr32_t  begin   = 0;
    ptr32_t  segment = 0;
    bool     p66 = false, repz = false, repnz = false;
  };

}
