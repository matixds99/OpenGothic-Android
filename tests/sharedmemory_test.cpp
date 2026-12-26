// One memory for the scripts of Ikarus (Mem32) and the plugins of Union (GuestMem), see common/union/sharedmemory.h:
// a pointer of one side is read and written by the other one, and a character has one pointer for both.
//   c++ -std=c++20 -DZK_STATIC -I common -I common/game/compatibility -I lib/Tempest/Engine/include -I lib/ZenKit/include
//     tests/sharedmemory_test.cpp common/game/compatibility/mem32.cpp common/game/compatibility/gaplog.cpp
//     common/union/sharedmemory.cpp lib/Tempest/Engine/utility/log.cpp && ./a.out
#include "mem32.h"
#include "union/guestmem.h"
#include "union/sharedmemory.h"

#include <cstdio>
#include <cstdlib>
#include <thread>

#define CHECK(cond) do { if(!(cond)) { std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); std::abort(); } } while(false)

using ptr32_t = Mem32::ptr32_t;

/// what DirectMemory gives (the memory of Ikarus) and api_union.cpp (the memory of the plugins, only .data of the program is written)
struct IkarusSide final : SharedMemory::Side {
  Mem32&          m;
  std::thread::id thread = std::this_thread::get_id();
  explicit IkarusSide(Mem32& m):m(m) {}
  bool read (uint32_t a, void* d, uint32_t n) override       { return thread==std::this_thread::get_id() && m.readHere(a,d,n); }
  bool write(uint32_t a, const void* s, uint32_t n) override { return thread==std::this_thread::get_id() && m.writeHere(a,s,n); }
  bool has  (uint32_t a, uint32_t n) override                { return thread==std::this_thread::get_id() && m.hasHere(a,n); }
  };

struct PluginsSide final : SharedMemory::Side {
  Union::GuestMem& g;
  ptr32_t          dataBegin = 0, dataEnd = 0;
  explicit PluginsSide(Union::GuestMem& g):g(g) {}
  bool read(uint32_t a, void* d, uint32_t n) override {
    if(!g.isMappedHere(a,n))
      return false;
    g.copyOutHere(d,a,n);
    return true;
    }
  bool write(uint32_t a, const void* s, uint32_t n) override {
    if(!g.isMappedHere(a,n))
      return false;
    if(SharedMemory::ownerOf(a)==SharedMemory::Owner::Image && !(dataBegin<=a && a+n<=dataEnd))
      return false;
    g.copyInHere(a,s,n);
    return true;
    }
  bool has(uint32_t a, uint32_t n) override { return g.isMappedHere(a,n); }
  };

struct Instance { int value = 0; };

int main() {
  Mem32           m;
  Union::GuestMem g;
  g.shared = true;

  // the plugins: the program (code 0x401000, data 0x800000), a DLL and their heap
  g.map(0x400000,0x700000);
  g.write<uint32_t>(0x401000,0x90909090u);                 // code
  g.write<float>(0x8399F8,2.5f);                           // what a .patch has written (oCGame_Render_Precaching_Time)
  g.map(0x10000000,0x1000);
  g.map(0x20000000,0x10000);
  g.write<uint32_t>(0x20000010,0x83D724u);                 // an object of the plugins: the table of oCNpc

  // Ikarus: a pin of the engine in the program, a block of the scripts
  static int32_t pin = 77;
  m.pin(&pin,0xAB0884,4,"oGame*");
  const ptr32_t block = m.alloc(64);
  CHECK(block!=0 && SharedMemory::ownerOf(block)==SharedMemory::Owner::Ikarus);
  m.writeInt(block,1234);

  IkarusSide  ik(m);
  PluginsSide pl(g);
  pl.dataBegin = 0x800000; pl.dataEnd = 0x900000;

  // nothing is linked: each side has its own memory only
  CHECK(m.readInt(0x8399F8)==0);
  CHECK(!g.isMapped(block));

  SharedMemory::setIkarus(&ik);
  SharedMemory::setPlugins(&pl);

  // Ikarus reads the program of the player, with the patch, and the objects of the plugins
  {
    int32_t bits = m.readInt(0x8399F8);
    float   f    = 0;
    std::memcpy(&f,&bits,4);
    CHECK(f==2.5f);
    CHECK(uint32_t(m.readInt(0x401000))==0x90909090u);
    CHECK(uint32_t(m.readInt(0x20000010))==0x83D724u);
    CHECK(m.readByte(0x20000011)==0xD7);
    auto* p = m.deref<const uint32_t>(0x20000010);
    CHECK(p!=nullptr && *p==0x83D724u);
    // the pin of Ikarus is its own: the program of the plugins has 0 there
    CHECK(m.readInt(0xAB0884)==77 && g.read<uint32_t>(0xAB0884)==0);
  }

  // Ikarus writes the data of the program and the heap of the plugins, not the code
  {
    m.writeInt(0x800100,55);
    CHECK(g.read<uint32_t>(0x800100)==55);
    m.writeInt(0x20000020,66);
    CHECK(g.read<uint32_t>(0x20000020)==66);
    m.writeInt(0x401000,0);
    CHECK(g.read<uint32_t>(0x401000)==0x90909090u);
    // a copy across the two memories
    m.copyBytes(block,0x20000030,4);
    CHECK(g.read<uint32_t>(0x20000030)==1234);
    m.copyBytes(0x20000010,block+8,4);
    CHECK(uint32_t(m.readInt(block+8))==0x83D724u);
  }

  // a plugin reads and writes the memory of Ikarus
  {
    CHECK(g.isMapped(block,4));
    CHECK(g.read<int32_t>(block)==1234);
    g.write<int32_t>(block+4,99);
    CHECK(m.readInt(block+4)==99);
    char text[6] = {};
    m.writeInt(block+16,0x6C6C6548); m.writeByte(block+20,'o'); m.writeByte(block+21,0);
    CHECK(g.cstr(block+16)=="Hello");
    g.copyOut(text,block+16,5);
    CHECK(std::string(text,5)=="Hello");
    // the code of Ikarus is not run by the plugins
    bool fault = false;
    try { (void)g.readHere<uint8_t>(block); } catch(const Union::Fault&) { fault = true; }
    CHECK(fault);
  }

  // another thread is not let into the memory of Ikarus (the world loads there, the scripts run there)
  {
    bool fault = false;
    std::thread([&] { try { (void)g.read<int32_t>(block); } catch(const Union::Fault&) { fault = true; } }).join();
    CHECK(fault);
  }

  // one object for both: the object of the plugins is the pointer of the character
  {
    auto npc  = std::make_shared<Instance>();
    auto key  = npc.get();
    SharedMemory::bind(key,std::weak_ptr<void>(npc),0x20000010);
    CHECK(SharedMemory::addressOf(key)==0x20000010);
    CHECK(SharedMemory::instanceAt(0x20000010).get()==key);
    // a new character gets the old object: the old one has none
    auto other = std::make_shared<Instance>();
    SharedMemory::bind(other.get(),std::weak_ptr<void>(other),0x20000010);
    CHECK(SharedMemory::addressOf(key)==0 && SharedMemory::instanceAt(0x20000010).get()==other.get());
    // a character that is gone has no object
    other.reset();
    CHECK(SharedMemory::instanceAt(0x20000010)==nullptr && SharedMemory::boundCount()==0);
    SharedMemory::bind(key,std::weak_ptr<void>(npc),0x20000040);
    SharedMemory::unbindAll();
    CHECK(SharedMemory::addressOf(key)==0);
  }

  // the sides are taken away: each has its own memory again
  SharedMemory::dropPlugins(&pl);
  SharedMemory::dropIkarus(&ik);
  CHECK(m.readInt(0x20000010)==0);
  {
    bool fault = false;
    try { (void)g.read<int32_t>(block); } catch(const Union::Fault&) { fault = true; }
    CHECK(fault);
  }

  std::puts("sharedmemory_test: ok");
  return 0;
  }
