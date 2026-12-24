#pragma once

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <map>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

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

    GuestMem():dir(1024) {}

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
        }
      }

    bool isMapped(ptr32_t address) const { return find(address)!=nullptr; }

    bool isMapped(ptr32_t address, uint32_t size) const {
      if(size==0)
        return true;
      if(uint64_t(address)+size>(uint64_t(1)<<32))
        return false;
      for(uint32_t p=address>>PageBits; p<=(address+size-1)>>PageBits; ++p)
        if(find(p<<PageBits)==nullptr)
          return false;
      return true;
      }

    template<class T>
    T read(ptr32_t a) const {
      T v;
      const uint32_t off = a&(PageSize-1);
      if(off+sizeof(T)<=PageSize) {
        const uint8_t* p = find(a);
        if(p==nullptr)
          fail("read",a);
        std::memcpy(&v,p+off,sizeof(T));
        return v;
        }
      copyOut(&v,a,sizeof(T));
      return v;
      }

    template<class T>
    void write(ptr32_t a, const T& v) {
      const uint32_t off = a&(PageSize-1);
      if(off+sizeof(T)<=PageSize) {
        uint8_t* p = find(a);
        if(p==nullptr)
          fail("write",a);
        std::memcpy(p+off,&v,sizeof(T));
        return;
        }
      copyIn(a,&v,sizeof(T));
      }

    void copyOut(void* dst, ptr32_t a, uint32_t size) const {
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
    struct Table { std::unique_ptr<uint8_t[]> page[1024]; };

    uint8_t* find(ptr32_t a) const {
      auto& t = dir[a>>22];
      return t==nullptr ? nullptr : t->page[(a>>PageBits)&1023].get();
      }

    [[noreturn]] static void fail(const char* what, ptr32_t a) {
      throw Fault(std::string("wrong ")+what+" at "+hex(a));
      }

    std::vector<std::unique_ptr<Table>> dir;
  };

/// malloc of the plugins
class GuestHeap final {
  public:
    GuestHeap(GuestMem& mem, ptr32_t begin, uint32_t size):mem(mem), limit(begin+size) { unused[begin] = size; }

    ptr32_t alloc(uint32_t size, uint32_t align=16) {
      if(size>limit)
        return 0;
      size = (std::max<uint32_t>(size,1)+15u)&~15u;
      align = std::max<uint32_t>(align,16);
      for(auto it=unused.begin(); it!=unused.end(); ++it) {
        const ptr32_t  b = it->first, e = b+it->second;
        const ptr32_t  a = (b+align-1)&~(align-1);
        if(a<b || a>e || e-a<size)
          continue;
        unused.erase(it);
        if(a>b)
          unused[b] = a-b;
        if(e>a+size)
          unused[a+size] = e-a-size;
        used[a] = size;
        mem.map(a,size);
        for(uint32_t i=0; i<size; i+=8)
          mem.write<uint64_t>(a+i,0);
        return a;
        }
      return 0;
      }

    void free(ptr32_t a) {
      auto it = used.find(a);
      if(it==used.end())
        return;
      ptr32_t  b = it->first;
      uint32_t s = it->second;
      used.erase(it);
      auto next = unused.lower_bound(b);
      if(next!=unused.end() && b+s==next->first) {
        s   += next->second;
        next = unused.erase(next);
        }
      if(next!=unused.begin()) {
        auto prev = std::prev(next);
        if(prev->first+prev->second==b) {
          prev->second += s;
          return;
          }
        }
      unused[b] = s;
      }

    uint32_t sizeOf(ptr32_t a) const {
      auto it = used.find(a);
      return it==used.end() ? 0 : it->second;
      }

  private:
    GuestMem&                  mem;
    ptr32_t                    limit;
    std::map<ptr32_t,uint32_t> unused, used;
  };

}
