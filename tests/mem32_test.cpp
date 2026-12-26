// The pretended memory of Ikarus (common/game/compatibility/mem32.h): the blocks without an address stay out of the image of
// Gothic2.exe, where the layer pins the addresses of the engine one by one.
//   c++ -std=c++20 -DZK_STATIC -I common -I common/game/compatibility -I lib/Tempest/Engine/include -I lib/ZenKit/include
//     tests/mem32_test.cpp common/game/compatibility/mem32.cpp common/game/compatibility/gaplog.cpp common/union/sharedmemory.cpp
//     lib/Tempest/Engine/utility/log.cpp && ./a.out
#include "mem32.h"

#include <cstdio>
#include <cstdlib>

#define CHECK(cond) do { if(!(cond)) { std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); std::abort(); } } while(false)

using ptr32_t = Mem32::ptr32_t;

static bool outsideImage(ptr32_t a, uint32_t size) {
  return uint64_t(a)+size<=Mem32::imageBegin || a>=Mem32::imageEnd;
  }

/// the setup of DirectMemory: the pins of the globals, the blocks of the variables and the symbols of the scripts, the handles,
/// then the bytes of .text that the scripts of CoM patch
static void setupOf(uint32_t symbols) {
  Mem32 m;
  static char buf[0x4000];
  const uint32_t pins[][2] = {{4198400,4},{11208836,4},{9185624,4},{10073044,64},{9276912,4},{11221460,4},{9973512,4},
                              {11208440,24},{0xAB6468,4},{8980576,64},{9153744,16}};
  for(auto& p:pins)
    m.pin(buf,p[0],p[1],"pin");
  m.pin(11223232,0x2000,Mem32::Type::zCParser);
  for(auto a:{9231568u,8596020u,9079488u,0xAB0FD4u,11208840u})
    CHECK(m.alloc(a,8,"fixed")==a);

  const ptr32_t vars = m.alloc(symbols*20,Mem32::Type::zCParser_variables);
  const ptr32_t syms = m.alloc(symbols*60,Mem32::Type::zCPar_Symbol);
  const ptr32_t hnd  = m.alloc(8192*2576,Mem32::Type::instanceHandle);
  CHECK(vars!=0 && syms!=0 && hnd!=0);
  CHECK(outsideImage(vars,symbols*20) && outsideImage(syms,symbols*60) && outsideImage(hnd,8192*2576));

  // 55 thousand symbols: the block of the symbols lay at 0x401004..0x726AA4 and this threw std::bad_alloc
  const uint32_t text[][2] = {{7626662,18},{7556941,48},{0x7096E9,5},{0x70970C,5},{0x70AF4C,8},{0x70B6BC,8},{0x70AF44,8},
                              {0x70B6B5,5},{0x70B9BD,5},{0x70F25D,4},{0x70F251,8},{0x69D415,8},{0x722C00,4},{0x722D40,4}};
  for(auto& t:text)
    CHECK(m.alloc(t[0],t[1],".text")==t[0]);
  // what is pinned later in the game: zinput*, zoptions*, the name of the picture of the loading
  for(auto a:{9246288u,9230728u,9118980u})
    CHECK(m.alloc(a,4,"later")==a);
  }

int main() {
  for(uint32_t n:{20000u,52000u,55000u,60000u,73000u,75000u,150000u,270000u})
    setupOf(n);

  // the small blocks are aligned, also after a pin of an odd size
  {
    Mem32 m;
    static char buf[16];
    m.pin(buf,0x1000003,5,"odd");
    for(int i=0; i<1000; ++i) {
      const ptr32_t a = m.alloc(uint32_t(1+i%37));
      CHECK(a!=0 && a%Mem32::memAlign==0 && outsideImage(a,1+i%37));
      }
  }

  // the blocks are only at the addresses of Ikarus: the rest is the memory of the plugins of Union (SharedMemory)
  {
    Mem32 m;
    for(uint32_t size:{16u,4096u,1u<<20,64u<<20,150u<<20}) {
      const ptr32_t a = m.alloc(size,Mem32::Type::instanceHandle);   // a typed block: its memory is taken when it is read
      CHECK(a!=0 && outsideImage(a,size));
      CHECK(SharedMemory::ownerOf(a)==SharedMemory::Owner::Ikarus && SharedMemory::ownerOf(a+size-1)==SharedMemory::Owner::Ikarus);
      }
    // 224 MB below the memory of the plugins are taken: the next big block is above it
    const ptr32_t big = m.alloc(512u<<20,Mem32::Type::instanceHandle);
    CHECK(big>=SharedMemory::IkarusHigh && big+(512u<<20)<=SharedMemory::IkarusHighEnd);
  }

  // a block that grows moves when the next one is taken
  {
    Mem32 m;
    const ptr32_t a = m.alloc(64);
    const ptr32_t b = m.alloc(64);
    m.writeInt(a,42);
    const ptr32_t c = m.realloc(a,4096);
    CHECK(c!=0 && c!=a && c!=b && m.readInt(c)==42);
  }

  std::puts("mem32_test: ok");
  return 0;
  }
