#pragma once

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <set>
#include <iterator>
#include <unordered_map>
#include <utility>
#include <memory>
#include <new>

#include "sharedmemory.h"
#include <stdexcept>
#include <string>
#include <vector>

// the quick path of the processor is one function: without this a compiler makes calls of its small parts
#if defined(__GNUC__) || defined(__clang__)
#define UNION_INLINE   inline __attribute__((always_inline))
#define UNION_INLINE_L __attribute__((always_inline))
#define UNION_NOINLINE __attribute__((noinline))
#else
#define UNION_INLINE   inline
#define UNION_INLINE_L
#define UNION_NOINLINE
#endif

/// The plugins of Union are programs of x86 for Windows. They run here in an address space of their own: they can reach
/// only the memory that was given to them, a wrong address is a Fault of the plugin and not of the game.
namespace Union {

using ptr32_t = uint32_t;

struct Fault : std::runtime_error {
  using std::runtime_error::runtime_error;
  };

inline std::string hex(uint32_t v) {
  char b[16];
  std::snprintf(b,sizeof(b),"0x%X",v);
  return b;
  }

class GuestMem final {
  public:
    static constexpr uint32_t PageBits = 12;
    static constexpr uint32_t PageSize = 1u<<PageBits;

    GuestMem():dir(1024), flat(static_cast<uint8_t**>(std::calloc(size_t(1)<<20,sizeof(uint8_t*)))) {
      if(flat==nullptr)
        throw std::bad_alloc();
      }

    /// The memory of the game's process: an address of Ikarus that is not here goes to the memory of Ikarus (SharedMemory). Only
    /// the process that union.open() has made, the others (the tests, the tools) have their memory alone.
    bool shared = false;

    /// zeroed pages for the range
    void map(ptr32_t address, uint32_t size) {
      if(size==0)
        return;
      const uint32_t last = uint32_t((uint64_t(address)+size-1)>>PageBits);
      for(uint32_t p=address>>PageBits; p<=last && p<(1u<<20); ++p) {
        auto& t = dir[p>>10];
        if(t==nullptr)
          t = std::make_unique<Table>();
        auto& pg = t->page[p&1023];
        if(pg==nullptr)
          pg = std::make_unique<uint8_t[]>(PageSize);
        flat.get()[p] = pg.get();
        }
      }

    bool isMapped(ptr32_t address) const { return find(address)!=nullptr || (shared && ownedByIkarus(address) && SharedMemory::ikarusHas(address,1)); }
    bool isMappedHere(ptr32_t address) const { return find(address)!=nullptr; }

    /// the page of an address or nullptr, it stays there as long as the memory
    const uint8_t* page(ptr32_t address) const { return find(address); }

    bool isMapped(ptr32_t address, uint32_t size) const {
      if(size==0)
        return true;
      if(uint64_t(address)+size>(uint64_t(1)<<32))
        return false;
      for(uint32_t p=address>>PageBits; p<=(address+size-1)>>PageBits; ++p)
        if(find(p<<PageBits)==nullptr && !(shared && ownedByIkarus(p<<PageBits) && SharedMemory::ikarusHas(p<<PageBits,1)))
          return false;
      return true;
      }

    /// only what is here, without the memory of Ikarus
    bool isMappedHere(ptr32_t address, uint32_t size) const {
      if(size==0)
        return true;
      if(uint64_t(address)+size>(uint64_t(1)<<32))
        return false;
      for(uint32_t p=address>>PageBits; p<=(address+size-1)>>PageBits; ++p)
        if(find(p<<PageBits)==nullptr)
          return false;
      return true;
      }

    /// nearly every access is inside of one page of the plugins: this part is small enough to stand where it is used
    template<class T>
    UNION_INLINE T read(ptr32_t a) const {
      const uint8_t* p   = find(a);
      const uint32_t off = a&(PageSize-1);
      if(p==nullptr || off+sizeof(T)>PageSize) [[unlikely]]
        return readFar<T>(a);
      T v;
      std::memcpy(&v,p+off,sizeof(T));
      return v;
      }

    /// only what is here: the code of the plugins (the code of Ikarus is not run by the plugins)
    template<class T>
    T readHere(ptr32_t a) const {
      T v;
      copyOutHere(&v,a,sizeof(T));
      return v;
      }

    template<class T>
    UNION_INLINE void write(ptr32_t a, const T& v) {
      uint8_t*       p   = find(a);
      const uint32_t off = a&(PageSize-1);
      if(p==nullptr || off+sizeof(T)>PageSize) [[unlikely]] {
        writeFar<T>(a,v);
        return;
        }
      std::memcpy(p+off,&v,sizeof(T));
      }

    void copyOut(void* dst, ptr32_t a, uint32_t size) const {
      auto* d = static_cast<uint8_t*>(dst);
      while(size>0) {
        const uint32_t off = a&(PageSize-1);
        const uint32_t n   = size<PageSize-off ? size : PageSize-off;
        const uint8_t* p   = find(a);
        if(p!=nullptr)
          std::memcpy(d,p+off,n);
        else if(!(shared && ownedByIkarus(a) && SharedMemory::ikarusRead(a,d,n)))
          fail("read",a);
        d += n; a += n; size -= n;
        }
      }

    void copyOutHere(void* dst, ptr32_t a, uint32_t size) const {
      auto* d = static_cast<uint8_t*>(dst);
      while(size>0) {
        const uint32_t off = a&(PageSize-1);
        const uint32_t n   = size<PageSize-off ? size : PageSize-off;
        const uint8_t* p   = find(a);
        if(p==nullptr)
          fail("read",a);
        std::memcpy(d,p+off,n);
        d += n; a += n; size -= n;
        }
      }

    void copyIn(ptr32_t a, const void* src, uint32_t size) {
      auto* s = static_cast<const uint8_t*>(src);
      while(size>0) {
        const uint32_t off = a&(PageSize-1);
        const uint32_t n   = size<PageSize-off ? size : PageSize-off;
        uint8_t*       p   = find(a);
        if(p!=nullptr)
          std::memcpy(p+off,s,n);
        else if(!(shared && ownedByIkarus(a) && SharedMemory::ikarusWrite(a,s,n)))
          fail("write",a);
        s += n; a += n; size -= n;
        }
      }

    void copyInHere(ptr32_t a, const void* src, uint32_t size) {
      auto* s = static_cast<const uint8_t*>(src);
      while(size>0) {
        const uint32_t off = a&(PageSize-1);
        const uint32_t n   = size<PageSize-off ? size : PageSize-off;
        uint8_t*       p   = find(a);
        if(p==nullptr)
          fail("write",a);
        std::memcpy(p+off,s,n);
        s += n; a += n; size -= n;
        }
      }

    std::string cstr(ptr32_t a, uint32_t limit=65536) const {
      std::string s;
      for(; s.size()<limit; ++a) {
        const char c = read<char>(a);
        if(c==0)
          break;
        s += c;
        }
      return s;
      }

  private:
    static bool ownedByIkarus(ptr32_t a) { return SharedMemory::ownerOf(a)==SharedMemory::Owner::Ikarus; }

    /// over the end of a page, of Ikarus, or wrong
    template<class T>
    UNION_NOINLINE T readFar(ptr32_t a) const {
      T v;
      copyOut(&v,a,sizeof(T));
      return v;
      }
    template<class T>
    UNION_NOINLINE void writeFar(ptr32_t a, const T& v) { copyIn(a,&v,sizeof(T)); }

    struct Table { std::unique_ptr<uint8_t[]> page[1024]; };

    uint8_t* find(ptr32_t a) const { return flat.get()[a>>PageBits]; }

    [[noreturn]] static void fail(const char* what, ptr32_t a) {
      throw Fault(std::string("wrong ")+what+" at "+hex(a));
      }

    struct Free { void operator()(uint8_t** p) const { std::free(p); } };

    std::vector<std::unique_ptr<Table>> dir;
    /// the same pages in one list: every access of a plugin looks here. Only the parts of it that are used take memory (calloc)
    std::unique_ptr<uint8_t*,Free>      flat;
  };

/// malloc of the plugins
class GuestHeap final {
  public:
    GuestHeap(GuestMem& mem, ptr32_t begin, uint32_t size):mem(mem), limit(begin+size) { add(begin,size); }

    ptr32_t alloc(uint32_t size, uint32_t align=16) {
      if(size>limit)
        return 0;
      size = (std::max<uint32_t>(size,1)+15u)&~15u;
      align = std::max<uint32_t>(align,16);
      // C++ makes and drops small things all the time: a piece of the same size waits for the next one
      if(size<=SmallSize && align==16) {
        auto& bin = small[size/16];
        if(!bin.empty()) {
          const ptr32_t a = bin.back();
          bin.pop_back();
          used[a] = size;
          clear(a,size);
          return a;
          }
        }
      const ptr32_t a = allocNew(size,align);
      if(a!=0)
        return a;
      for(size_t i=0; i<std::size(small); ++i) {
        for(auto b:small[i])
          giveBack(b,uint32_t(i*16));
        small[i].clear();
        }
      return allocNew(size,align);
      }

    void free(ptr32_t a) {
      auto it = used.find(a);
      if(it==used.end())
        return;
      const uint32_t s = it->second;
      used.erase(it);
      if(s<=SmallSize)
        small[s/16].push_back(a);
      else
        giveBack(a,s);
      }

    uint32_t sizeOf(ptr32_t a) const {
      auto it = used.find(a);
      return it==used.end() ? 0 : it->second;
      }

  private:
    static constexpr uint32_t SmallSize = 1024;

    void clear(ptr32_t a, uint32_t size) {
      static constexpr uint8_t zero[256] = {};
      for(uint32_t n=0; size>0; a+=n, size-=n) {
        n = std::min<uint32_t>(size,sizeof(zero));
        mem.copyIn(a,zero,n);
        }
      }

    ptr32_t allocNew(uint32_t size, uint32_t align) {
      // the smallest piece that is big enough
      for(auto it=bySize.lower_bound({size,0}); it!=bySize.end(); ++it) {
        const ptr32_t  b = it->second, e = b+it->first;
        const ptr32_t  a = (b+align-1)&~(align-1);
        if(a<b || a>e || e-a<size)
          continue;
        bySize.erase(it);
        unused.erase(b);
        if(a>b)
          add(b,a-b);
        if(e>a+size)
          add(a+size,e-a-size);
        used[a] = size;
        mem.map(a,size);
        clear(a,size);
        return a;
        }
      return 0;
      }

    void giveBack(ptr32_t b, uint32_t s) {
      auto next = unused.lower_bound(b);
      if(next!=unused.end() && b+s==next->first) {
        s   += next->second;
        next = take(next);
        }
      if(next!=unused.begin()) {
        auto prev = std::prev(next);
        if(prev->first+prev->second==b) {
          b  = prev->first;
          s += prev->second;
          take(prev);
          }
        }
      add(b,s);
      }

    void add(ptr32_t a, uint32_t size) {
      unused[a] = size;
      bySize.emplace(size,a);
      }
    std::map<ptr32_t,uint32_t>::iterator take(std::map<ptr32_t,uint32_t>::iterator it) {
      bySize.erase({it->second,it->first});
      return unused.erase(it);
      }

    GuestMem&                            mem;
    ptr32_t                              limit;
    std::map<ptr32_t,uint32_t>           unused;
    std::unordered_map<ptr32_t,uint32_t> used;
    std::vector<ptr32_t>                 small[SmallSize/16+1];   // freed pieces by their size
    std::set<std::pair<uint32_t,ptr32_t>> bySize;            // the same as unused
  };

}
