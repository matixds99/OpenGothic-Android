#include "sharedmemory.h"

#include <mutex>
#include <unordered_map>

namespace SharedMemory {

namespace {

/// a side and the lock of its calls: one per side, so that a call into Ikarus from a plugin and a call into the plugins from Ikarus
/// do not wait for each other
struct Link {
  std::recursive_mutex lock;
  Side*                side = nullptr;
  };

// never destroyed: a side may be taken away at the end of the program, after the other statics are gone
Link& ikarus()  { static Link* l = new Link(); return *l; }
Link& plugins() { static Link* l = new Link(); return *l; }

void set(Link& l, Side* s) {
  std::lock_guard<std::recursive_mutex> g(l.lock);
  l.side = s;
  }

void drop(Link& l, Side* s) {
  std::lock_guard<std::recursive_mutex> g(l.lock);
  if(l.side==s)
    l.side = nullptr;
  }

template<class F>
bool call(Link& l, F f) {
  std::lock_guard<std::recursive_mutex> g(l.lock);
  return l.side!=nullptr && f(*l.side);
  }

struct Objects {
  struct Entry {
    std::weak_ptr<void> life;
    ptr32_t             address = 0;
    };
  std::mutex                                  lock;
  std::unordered_map<const void*,Entry>       byKey;
  std::unordered_map<ptr32_t,const void*>     byAddress;

  void erase(const void* key) {
    auto it = byKey.find(key);
    if(it==byKey.end())
      return;
    auto at = byAddress.find(it->second.address);
    if(at!=byAddress.end() && at->second==key)
      byAddress.erase(at);
    byKey.erase(it);
    }
  };

Objects& objects() { static Objects* o = new Objects(); return *o; }

}

void setIkarus  (Side* s) { set (ikarus(), s);  }
void dropIkarus (Side* s) { drop(ikarus(), s);  }
void setPlugins (Side* s) { set (plugins(),s);  }
void dropPlugins(Side* s) { drop(plugins(),s);  }

bool ikarusRead(ptr32_t a, void* dst, uint32_t n) {
  return call(ikarus(),[&](Side& s) { return s.read(a,dst,n); });
  }

bool ikarusWrite(ptr32_t a, const void* src, uint32_t n) {
  return call(ikarus(),[&](Side& s) { return s.write(a,src,n); });
  }

bool ikarusHas(ptr32_t a, uint32_t n) {
  return call(ikarus(),[&](Side& s) { return s.has(a,n); });
  }

bool pluginsRead(ptr32_t a, void* dst, uint32_t n) {
  return call(plugins(),[&](Side& s) { return s.read(a,dst,n); });
  }

bool pluginsWrite(ptr32_t a, const void* src, uint32_t n) {
  return call(plugins(),[&](Side& s) { return s.write(a,src,n); });
  }

bool pluginsHas(ptr32_t a, uint32_t n) {
  return call(plugins(),[&](Side& s) { return s.has(a,n); });
  }

void bind(const void* key, const std::weak_ptr<void>& life, ptr32_t address) {
  if(key==nullptr)
    return;
  auto& o = objects();
  std::lock_guard<std::mutex> g(o.lock);
  o.erase(key);
  if(address==0)
    return;
  // the address had another instance: an old object of the plugins was given to a new character
  if(auto at = o.byAddress.find(address); at!=o.byAddress.end())
    o.erase(at->second);
  o.byKey[key]       = Objects::Entry{life,address};
  o.byAddress[address] = key;
  }

ptr32_t addressOf(const void* key) {
  auto& o = objects();
  std::lock_guard<std::mutex> g(o.lock);
  auto it = o.byKey.find(key);
  if(it==o.byKey.end())
    return 0;
  if(it->second.life.expired()) {
    o.erase(key);
    return 0;
    }
  return it->second.address;
  }

std::shared_ptr<void> instanceAt(ptr32_t address) {
  auto& o = objects();
  std::lock_guard<std::mutex> g(o.lock);
  auto at = o.byAddress.find(address);
  if(at==o.byAddress.end())
    return nullptr;
  auto it = o.byKey.find(at->second);
  if(it==o.byKey.end())
    return nullptr;
  auto ret = it->second.life.lock();
  if(ret==nullptr)
    o.erase(at->second);
  return ret;
  }

void unbindAll() {
  auto& o = objects();
  std::lock_guard<std::mutex> g(o.lock);
  o.byKey.clear();
  o.byAddress.clear();
  }

size_t boundCount() {
  auto& o = objects();
  std::lock_guard<std::mutex> g(o.lock);
  return o.byKey.size();
  }

}
