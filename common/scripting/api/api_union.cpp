#include "scripting/modjs.h"
#include "scripting/modutil.h"

#include <algorithm>
#include <array>
#include <cctype>
#include <chrono>
#include <cstring>
#include <map>
#include <memory>

#include "union/sharedmemory.h"
#include "union/unionvm.h"

using namespace Scripting;

/// union: the plugins (DLL) of Union in the scripts. The script decides which plugins are loaded, answers for the
/// functions of the engine that they call and runs the places of the engine that they change. See docs/UNION.md.
namespace {

using Cpu = Union::X86Cpu;

/// The memory of the plugins as the scripts of Ikarus see it (SharedMemory): the process that union.open() has made last. The
/// plugins run under the lock of the mods, so Ikarus takes it too. Ikarus writes into the program only where the program writes
/// itself (.data, .bss): the code and the constants stay as the program and the plugins have them.
struct PluginsMemory final : SharedMemory::Side {
  Union::Vm* vm = nullptr;

  static PluginsMemory& inst() {
    static PluginsMemory* m = new PluginsMemory();    // never destroyed: the mods are stopped at the end of the program
    return *m;
    }

  void open(Union::Vm* v) {
    ModHost::Lock lock(ModHost::inst());
    if(vm!=nullptr)
      vm->mem.shared = false;
    SharedMemory::unbindAll();         // the objects of the old process are gone
    vm = v;
    if(vm!=nullptr) {
      vm->mem.shared = true;
      SharedMemory::setPlugins(this);
      } else {
      SharedMemory::dropPlugins(this);
      }
    }

  void close(Union::Vm* v) {
    if(vm==v && v!=nullptr)
      open(nullptr);
    }

  bool read(uint32_t a, void* dst, uint32_t n) override {
    ModHost::Lock lock(ModHost::inst());
    if(vm==nullptr || !vm->mem.isMappedHere(a,n))
      return false;
    vm->mem.copyOutHere(dst,a,n);
    return true;
    }

  bool write(uint32_t a, const void* src, uint32_t n) override {
    ModHost::Lock lock(ModHost::inst());
    if(vm==nullptr || !vm->mem.isMappedHere(a,n))
      return false;
    if(SharedMemory::ownerOf(a)==SharedMemory::Owner::Image && !vm->isExeData(a,n))
      return false;
    vm->mem.copyInHere(a,src,n);
    return true;
    }

  bool has(uint32_t a, uint32_t n) override {
    ModHost::Lock lock(ModHost::inst());
    return vm!=nullptr && vm->mem.isMappedHere(a,n);
    }
  };

struct State {
  ~State() { PluginsMemory::inst().close(vm.get()); }

  std::unique_ptr<Union::Vm> vm;
  std::vector<JSValue>       answers;          // the functions of union.define
  int                        depth = 0;
  std::map<std::string,std::string> files;     // union.file, by the name in upper case
  /// a variable of the scripts of the game that is in the memory of the plugins too
  struct Watch {
    uint32_t              symbol  = 0;
    uint32_t              address = 0;
    std::vector<uint32_t> last;                 // what was there after the last exchange
    };
  std::vector<Watch>         watches;
  std::map<uint32_t,std::vector<int32_t>> followed;        // union.follow: what was there after the last exchange, by the address
  /// union.measure: what the plugins do and what the answers of the mod cost
  struct Cost {
    uint32_t count = 0;
    double   ms    = 0;
    };
  bool                       measured = false;
  uint32_t                   nested   = 0;      // an answer may call a plugin that asks again: its time is counted once
  uint64_t                   worked   = 0;      // the instructions before it was turned on
  Cost                       all;
  std::map<uint32_t,Cost>    costs;             // by the address
  };

/// the time of one answer, only while it is measured
struct Stopwatch final {
  Stopwatch(State& s, uint32_t address):s(s), address(address), on(s.measured) {
    if(!on)
      return;
    ++s.nested;
    begin = std::chrono::steady_clock::now();
    }
  ~Stopwatch() {
    if(!on)
      return;
    const double ms = std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-begin).count();
    auto& c = s.costs[address];
    ++c.count;
    c.ms += ms;
    ++s.all.count;
    if(--s.nested==0)
      s.all.ms += ms;
    }

  State&   s;
  uint32_t address;
  bool     on;
  std::chrono::steady_clock::time_point begin;
  };

std::string upperName(std::string path) {
  const auto at = path.find_last_of("/\\");
  if(at!=std::string::npos)
    path.erase(0,at+1);
  for(auto& c:path)
    c = char(std::toupper(uint8_t(c)));
  return path;
  }

State& state(JSContext* ctx) {
  auto& s = js::mod(ctx).unionState;
  if(s==nullptr)
    s = std::make_shared<State>();
  return *static_cast<State*>(s.get());
  }

Union::Vm& process(JSContext* ctx) {
  auto& s = state(ctx);
  if(s.vm==nullptr)
    throw Union::Fault("call union.open() first");
  return *s.vm;
  }

/// A Fault of the plugin is an Error of the script
template<class F>
JSValue guarded(JSContext* ctx, F f) {
  // the time of the plugin is limited by the number of its instructions, it does not count for the script
  struct Clock {
    uint64_t left = ModHost::inst().pauseClock();
    ~Clock() { ModHost::inst().continueClock(left); }
    } clock;
  try {
    return f();
    }
  catch(const std::exception& e) {
    return JS_ThrowInternalError(ctx,"union: %s",e.what());
    }
  }

uint32_t number(JSContext* ctx, JSValueConst v) {
  if(JS_IsBool(v))
    return JS_ToBool(ctx,v) ? 1 : 0;
  if(!JS_IsNumber(v))
    return 0;
  uint32_t r = 0;
  JS_ToUint32(ctx,&r,v);
  return r;
  }

uint32_t argument(JSContext* ctx, int argc, JSValueConst* argv, int i) {
  return i<argc ? number(ctx,argv[i]) : 0;
  }

/// union.open(): a new process with the program of the game. false when the player has no Gothic.exe in his folder.
JSValue open(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return guarded(ctx,[&] {
    auto& s = state(ctx);
    if(s.depth>0)
      throw Union::Fault("a plugin works now");
    std::string exe;
    auto& host = ModHost::inst();
    if(!host.unionExe || !host.unionExe(exe))
      return JS_FALSE;
    auto vm = std::make_unique<Union::Vm>();
    // 1 and 4 are Gothic 1 and Night of the Raven for the core of Union
    vm->engine   = host.gameName()=="G1" ? 1 : 4;
    vm->log      = [](const std::string& t) { ModHost::inst().log(ModHost::LogLine::Debug,"union",t); };
    vm->library  = [](const std::string& n, std::string& f) { auto& h = ModHost::inst(); return h.unionRead && h.unionRead(n,f); };
    vm->readFile = [st = &s](const std::string& n, std::string& f) {
      if(auto i = st->files.find(upperName(n)); i!=st->files.end()) {
        f = i->second;
        return true;
        }
      auto& h = ModHost::inst(); return h.unionFile && h.unionFile(n,f);
      };
    vm->exists = [st = &s](const std::vector<std::string>& p) {
      // a file of union.file is there for a plugin that looks first (_access)
      std::string n;
      for(auto& i:p)
        n += (n.empty() ? "" : "\\")+upperName(i);
      if(st->files.find(n)!=st->files.end())
        return 1;
      auto& h = ModHost::inst(); return h.unionExists ? h.unionExists(p) : 0;
      };
    vm->resource = [](const std::string& n) { auto& h = ModHost::inst(); return h.unionResource && h.unionResource(n); };
    vm->clock = ModHost::inst().unionClock;
    vm->loadExe(exe);
    for(auto& f:s.answers)
      JS_FreeValue(ctx,f);
    s.answers.clear();
    s.followed.clear();
    s.watches.clear();
    PluginsMemory::inst().close(s.vm.get());
    s.vm = std::move(vm);
    // one memory with the scripts of Ikarus, as in the process of the game
    PluginsMemory::inst().open(s.vm.get());
    return JS_TRUE;
    });
  }

/// union.list(): the plugins that the game has found: [{name, where}]
JSValue fileList(JSContext* ctx, const std::function<std::vector<ModHost::UnionFile>()>& files) {
  JSValue  a = JS_NewArray(ctx);
  uint32_t n = 0;
  if(files) {
    for(auto& p:files()) {
      JSValue o = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,o,"name", JS_NewString(ctx,p.name.c_str()));
      JS_SetPropertyStr(ctx,o,"where",JS_NewString(ctx,p.where.c_str()));
      JS_SetPropertyStr(ctx,o,"path", JS_NewString(ctx,p.path.c_str()));
      JS_SetPropertyUint32(ctx,a,n++,o);
      }
    }
  return a;
  }

JSValue list(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return fileList(ctx,ModHost::inst().unionPlugins);
  }

/// union.scripts(): [{name, where}], the scripts (.D) that come with the plugins
JSValue scripts(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return fileList(ctx,ModHost::inst().unionScripts);
  }

/// union.ninja(), union.patches(): the patches of Ninja and the .patch files, [{name, where, path}]
JSValue ninja(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return fileList(ctx,ModHost::inst().unionNinja);
  }

JSValue patches(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return fileList(ctx,ModHost::inst().unionPatches);
  }

/// union.text(path): a text of the plugins by its path (SYSTEM/AUTORUN/A/B.D, NINJA/PATCH/CONTENT_G2.SRC, SYSTEM/UNION.PATCH), null: none
JSValue scriptText(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&       host = ModHost::inst();
  std::string file;
  if(argc<1 || !host.unionText || !host.unionText(js::str(ctx,argv[0]),file))
    return JS_NULL;
  if(file.starts_with("\xEF\xBB\xBF"))
    file.erase(0,3);
  const auto t = gameToUtf8(file);
  return JS_NewStringLen(ctx,t.data(),t.size());
  }

/// union.source(name): the text of a script, null: there is none
JSValue source(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&       host = ModHost::inst();
  const auto  name = argc<1 ? std::string() : js::str(ctx,argv[0]);
  std::string file;
  if(!upperName(name).ends_with(".D") || !host.unionRead || !host.unionRead(name,file))
    return JS_NULL;
  if(file.starts_with("\xEF\xBB\xBF"))
    file.erase(0,3);
  const auto t = gameToUtf8(file);
  return JS_NewStringLen(ctx,t.data(),t.size());
  }

JSValue patchList(JSContext* ctx, const std::vector<Union::Vm::Patch>& patches, size_t from) {
  JSValue a = JS_NewArray(ctx);
  for(size_t i=from; i<patches.size(); ++i) {
    JSValue e = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx,e,0,JS_NewUint32(ctx,patches[i].address));
    JS_SetPropertyUint32(ctx,e,1,JS_NewUint32(ctx,patches[i].size));
    JS_SetPropertyUint32(ctx,a,uint32_t(i-from),e);
    }
  return a;
  }

/// union.load(name): {name, base, size, patches: [[address, size], ...]}, throws when the plugin does not work here
JSValue load(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<1)
    return JS_ThrowTypeError(ctx,"union.load(name)");
  const std::string name = js::str(ctx,argv[0]);
  return guarded(ctx,[&] {
    auto&       vm = process(ctx);
    std::string file;
    auto&       host = ModHost::inst();
    if(!host.unionRead || !host.unionRead(name,file))
      throw Union::Fault("no plugin "+name);
    auto& s = state(ctx);
    ++s.depth;
    const Union::Vm::Plugin* p = nullptr;
    try { p = &vm.load(name,file); } catch(...) { --s.depth; throw; }
    --s.depth;
    JSValue o = JS_NewObject(ctx), a = patchList(ctx,p->patches,0);
    JS_SetPropertyStr(ctx,o,"name",   JS_NewString(ctx,p->name.c_str()));
    JS_SetPropertyStr(ctx,o,"base",   JS_NewUint32(ctx,p->base));
    JS_SetPropertyStr(ctx,o,"size",   JS_NewUint32(ctx,p->size));
    JS_SetPropertyStr(ctx,o,"patches",a);
    return o;
    });
  }

/// union.define(address, {args, cdecl, fastcall, float}, fn): fn answers for a function of the engine. A thiscall (default) gives
/// (this, ...args), cdecl only the arguments, fastcall (this, EDX, ...args): `args` are the ones on the stack then.
/// `float`: the result is a number of the floating point.
JSValue define(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<3 || !JS_IsFunction(ctx,argv[2]))
    return JS_ThrowTypeError(ctx,"union.define(address, options, function)");
  const uint32_t address = number(ctx,argv[0]);
  int  args = 0;
  bool cdeclCall = false, fastCall = false, isFloat = false;
  if(JS_IsObject(argv[1])) {
    js::getInt (ctx,argv[1],"args", args);
    js::getBool(ctx,argv[1],"cdecl",cdeclCall);
    js::getBool(ctx,argv[1],"fastcall",fastCall);
    js::getBool(ctx,argv[1],"float",isFloat);
    }
  if(args<0 || args>16)
    return JS_ThrowRangeError(ctx,"union.define: 0..16 arguments");

  return guarded(ctx,[&] {
    auto& vm = process(ctx);
    auto& s  = state(ctx);
    const size_t index = s.answers.size();
    vm.define(address,cdeclCall ? 0 : uint32_t(args)*4,[ctx,st = &s,index,address,args,cdeclCall,fastCall,isFloat](Cpu& cpu) -> uint32_t {
      // thousands in a frame: no memory is asked for
      const Stopwatch watch(*st,address);
      JSValue a[18];
      int     n = 0;
      if(!cdeclCall)
        a[n++] = JS_NewUint32(ctx,cpu.s.r[Cpu::ECX]);
      if(fastCall && !cdeclCall)
        a[n++] = JS_NewUint32(ctx,cpu.s.r[Cpu::EDX]);
      for(int i=0; i<args; ++i)
        a[n++] = JS_NewUint32(ctx,cpu.arg(uint32_t(i)));
      JSValue r = JS_Call(ctx,st->answers[index],JS_UNDEFINED,n,a);
      if(JS_IsException(r))
        throw Union::Fault(js::exception(ctx));
      if(isFloat) {
        double d = 0;
        JS_ToFloat64(ctx,&d,r);
        cpu.fpush(d);
        }
      const uint32_t v = number(ctx,r);
      JS_FreeValue(ctx,r);
      return v;
      });
    s.answers.push_back(JS_DupValue(ctx,argv[2]));
    return JS_UNDEFINED;
    });
  }

/// union.follow(address, npc, count, back): the variables of a character (AIVAR) that stand at the address. What the game has changed since the
/// last time goes there, with `back` what a plugin has changed there goes to the game. How many, null: the character is not there.
/// union.follow(address): not followed any more
JSValue follow(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto&          mem     = process(ctx).mem;
    auto&          s       = state(ctx);
    const uint32_t address = argument(ctx,argc,argv,0);
    if(argc<2) {
      s.followed.erase(address);
      return JS_UNDEFINED;
      }
    const auto& vars = ModHost::inst().unionVars;
    size_t      have = 0;
    int32_t*    game = vars ? vars(ctx,argv[1],have) : nullptr;
    if(game==nullptr)
      return JS_NULL;
    const bool   back  = argc>3 && JS_ToBool(ctx,argv[3])==1;
    const size_t count = std::min<size_t>({argument(ctx,argc,argv,2),have,1024});
    auto&        last  = s.followed[address];
    const bool   fresh = last.size()!=count;
    uint32_t     n     = 0;
    if(fresh && back)
      return JS_NewUint32(ctx,0);
    if(back) {
      int32_t now[1024];
      mem.copyOut(now,address,uint32_t(count*4));
      for(size_t i=0; i<count; ++i)
        if(now[i]!=last[i]) {
          last[i] = game[i] = now[i];
          ++n;
          }
      return JS_NewUint32(ctx,n);
      }
    last.resize(count);
    for(size_t i=0; i<count; ++i)
      if(fresh || game[i]!=last[i]) {
        last[i] = game[i];
        mem.write<int32_t>(address+uint32_t(i*4),game[i]);
        ++n;
        }
    return JS_NewUint32(ctx,n);
    });
  }

/// union.measure(on): begins to measure, or ends it. Gives what was measured since it was turned on, null when it was off:
/// {instructions, answers, ms, by: [[address, count, ms], ...]}, the answers that took most first. `ms` has no time twice, an answer that lets
/// a plugin work has the time of the plugin in it
JSValue measure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto&   vm  = process(ctx);
    auto&   s   = state(ctx);
    JSValue ret = JS_NULL;
    if(s.measured) {
      std::vector<std::pair<uint32_t,State::Cost>> by(s.costs.begin(),s.costs.end());
      std::sort(by.begin(),by.end(),[](const auto& a, const auto& b) { return a.second.ms>b.second.ms; });
      if(by.size()>20)
        by.resize(20);
      JSValue list = JS_NewArray(ctx);
      for(uint32_t i=0; i<by.size(); ++i) {
        JSValue one = JS_NewArray(ctx);
        JS_SetPropertyUint32(ctx,one,0,JS_NewUint32 (ctx,by[i].first));
        JS_SetPropertyUint32(ctx,one,1,JS_NewUint32 (ctx,by[i].second.count));
        JS_SetPropertyUint32(ctx,one,2,JS_NewFloat64(ctx,by[i].second.ms));
        JS_SetPropertyUint32(ctx,list,i,one);
        }
      ret = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,ret,"instructions",JS_NewFloat64(ctx,double(vm.cpu.worked-s.worked)));
      JS_SetPropertyStr(ctx,ret,"answers",     JS_NewUint32 (ctx,s.all.count));
      JS_SetPropertyStr(ctx,ret,"ms",          JS_NewFloat64(ctx,s.all.ms));
      JS_SetPropertyStr(ctx,ret,"by",          list);
      }
    s.measured = argc>0 && JS_ToBool(ctx,argv[0])==1;
    s.worked   = vm.cpu.worked;
    s.all      = State::Cost();
    s.costs.clear();
    return ret;
    });
  }

/// union.allow(address[, end]): the original code of the player's program works for this function, or for all in [address, end)
JSValue allow(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    if(argc>1)
      process(ctx).allow(argument(ctx,argc,argv,0),argument(ctx,argc,argv,1));
    else
      process(ctx).allow(argument(ctx,argc,argv,0));
    return JS_UNDEFINED;
    });
  }

/// union.event(plugin, number): calls the function that the plugin has given to the core of Union for the event (0 Game_Entry,
/// 1 Game_Init, 3 Game_Loop, ...). null: it has none, else the changes in the exe that it has made in 0 and 1.
JSValue event(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<2)
    return JS_ThrowTypeError(ctx,"union.event(plugin, number)");
  const std::string name = js::str(ctx,argv[0]);
  return guarded(ctx,[&] {
    auto& vm = process(ctx);
    auto& s  = state(ctx);
    if(s.depth>=16)
      throw Union::Fault("too many calls inside of calls");
    const auto find = [&]() -> const Union::Vm::Plugin* {
      for(auto& p:vm.plugins())
        if(p.name==name)
          return &p;
      return nullptr;
      };
    const auto*  p    = find();
    const size_t from = p==nullptr ? 0 : p->patches.size();
    bool         has  = false;
    ++s.depth;
    try { has = vm.event(name,argument(ctx,argc,argv,1)); } catch(...) { --s.depth; throw; }
    --s.depth;
    p = find();
    return !has || p==nullptr ? JS_NULL : patchList(ctx,p->patches,from);
    });
  }

/// union.failures(from): the functions of the plugins that have failed inside of an event, from this number on: [{plugin, place, why, count}]
JSValue failures(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    const auto& all = process(ctx).failures();
    JSValue     a   = JS_NewArray(ctx);
    uint32_t    n   = 0;
    for(size_t i=argument(ctx,argc,argv,0); i<all.size(); ++i) {
      JSValue o = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,o,"plugin",JS_NewString(ctx,all[i].plugin.c_str()));
      JS_SetPropertyStr(ctx,o,"place", JS_NewString(ctx,all[i].place.c_str()));
      JS_SetPropertyStr(ctx,o,"why",   JS_NewString(ctx,all[i].why.c_str()));
      JS_SetPropertyStr(ctx,o,"count", JS_NewUint32(ctx,all[i].count));
      JS_SetPropertyUint32(ctx,a,n++,o);
      }
    return a;
    });
  }

/// union.cursor(x, y): where the plugins find the mouse, in pixels
JSValue cursor(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&    p = process(ctx);
  uint32_t x = 0, y = 0;
  if(argc<2 || JS_ToUint32(ctx,&x,argv[0])<0 || JS_ToUint32(ctx,&y,argv[1])<0)
    return JS_EXCEPTION;
  p.cursorX = x;
  p.cursorY = y;
  return JS_UNDEFINED;
  }

/// union.cursorShown(): a plugin shows the mouse of Windows (ShowCursor), its window wants clicks
JSValue cursorShown(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewBool(ctx,process(ctx).cursorCount>=0);
  }

/// union.setting(section, name): the text of it in Gothic.ini, null without one
JSValue setting(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&       host = ModHost::inst();
  std::string value;
  if(argc<2 || !host.unionSetting || !host.unionSetting(js::str(ctx,argv[0]),js::str(ctx,argv[1]),value))
    return JS_NULL;
  return JS_NewString(ctx,gameToUtf8(value).c_str());
  }

/// union.keepSettings([[section, name, value], ...]): saves them in Gothic.ini
JSValue keepSettings(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  std::vector<std::array<std::string,3>> all;
  for(uint32_t i=0; argc>0 && i<4096; ++i) {
    JSValue line = JS_GetPropertyUint32(ctx,argv[0],i);
    if(!JS_IsObject(line)) {
      JS_FreeValue(ctx,line);
      break;
      }
    std::array<std::string,3> v;
    for(uint32_t r=0; r<3; ++r) {
      JSValue t = JS_GetPropertyUint32(ctx,line,r);
      v[r] = utf8ToGame(js::str(ctx,t));
      JS_FreeValue(ctx,t);
      }
    JS_FreeValue(ctx,line);
    // a line of the file is one line
    if(std::none_of(v.begin(),v.end(),[](const std::string& t) { return t.find_first_of("\r\n")!=std::string::npos; }))
      all.push_back(std::move(v));
    }
  auto& host = ModHost::inst();
  if(!all.empty() && host.unionKeep)
    host.unionKeep(all);
  return JS_UNDEFINED;
  }

/// union.call(address, ecx, ...args); fast: union.callFast(address, ecx, edx, ...args), a __fastcall of the engine
JSValue callWith(JSContext* ctx, int argc, JSValueConst* argv, bool fast) {
  return guarded(ctx,[&] {
    auto& vm = process(ctx);
    auto& s  = state(ctx);
    if(s.depth>=16)
      throw Union::Fault("too many calls inside of calls");
    std::vector<uint32_t> args;
    for(int i=fast ? 3 : 2; i<argc; ++i)
      args.push_back(number(ctx,argv[i]));
    const uint32_t edx = fast ? argument(ctx,argc,argv,2) : 0;
    uint32_t r = 0;
    ++s.depth;
    try { r = vm.call(argument(ctx,argc,argv,0),argument(ctx,argc,argv,1),edx,args); } catch(...) { --s.depth; throw; }
    --s.depth;
    return JS_NewUint32(ctx,r);
    });
  }

JSValue call(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return callWith(ctx,argc,argv,false);
  }

JSValue callFast(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return callWith(ctx,argc,argv,true);
  }

constexpr const char* regNames[8] = {"eax","ecx","edx","ebx","esp","ebp","esi","edi"};

/// union.run(start, stop, regs): runs the code of the engine from `start` until `stop`, gives the registers back
JSValue run(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto&    vm = process(ctx);
    auto&    s  = state(ctx);
    uint32_t r[8] = {};
    if(s.depth>=16)
      throw Union::Fault("too many calls inside of calls");
    if(argc>2 && JS_IsObject(argv[2])) {
      for(int i=0; i<8; ++i) {
        JSValue v = JS_GetPropertyStr(ctx,argv[2],regNames[i]);
        r[i] = number(ctx,v);
        JS_FreeValue(ctx,v);
        }
      }
    ++s.depth;
    try { vm.run(argument(ctx,argc,argv,0),argument(ctx,argc,argv,1),r); } catch(...) { --s.depth; throw; }
    --s.depth;
    JSValue o = JS_NewObject(ctx);
    for(int i=0; i<8; ++i)
      JS_SetPropertyStr(ctx,o,regNames[i],JS_NewUint32(ctx,r[i]));
    return o;
    });
  }

/// union.file(name, content): a file that a plugin finds in any folder, without it on the disk. No content: it is gone
JSValue file(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<1)
    return JS_ThrowTypeError(ctx,"union.file(name, content)");
  const auto name = upperName(js::str(ctx,argv[0]));
  if(argc<2 || JS_IsNull(argv[1]) || JS_IsUndefined(argv[1]))
    state(ctx).files.erase(name);
  else
    state(ctx).files[name] = js::str(ctx,argv[1]);
  return JS_UNDEFINED;
  }

/// union.isPatched(address, size): a plugin has changed the code there
JSValue isPatched(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    const uint32_t size = argc>1 ? argument(ctx,argc,argv,1) : 5;
    return JS_NewBool(ctx,process(ctx).isPatched(argument(ctx,argc,argv,0),std::min<uint32_t>(size,65536)));
    });
  }

/// union.watch(symbol, address, count): the numbers of a variable of the scripts of the game are at the address too
JSValue watch(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto& mem = process(ctx).mem;
    State::Watch w;
    w.symbol  = argument(ctx,argc,argv,0);
    w.address = argument(ctx,argc,argv,1);
    w.last.resize(std::min<uint32_t>(argument(ctx,argc,argv,2),4096));
    if(!mem.isMapped(w.address,uint32_t(w.last.size())*4))
      throw Union::Fault("a wrong address");
    const auto& value = ModHost::inst().unionValue;
    for(uint32_t i=0; i<w.last.size(); ++i) {
      if(value)
        value(w.symbol,i,w.last[i],false);
      mem.write<uint32_t>(w.address+i*4,w.last[i]);
      }
    state(ctx).watches.push_back(std::move(w));
    return JS_UNDEFINED;
    });
  }

enum Direction { Pull, Push, Restore };

/// union.pull(): what the scripts have changed goes to the memory of the plugins; union.push(): the other way. The count of the changes.
/// union.restore(): a plugin has failed on its way, what it has written does not count
JSValue exchange(JSContext* ctx, JSValueConst, int, JSValueConst*, int way) {
  return guarded(ctx,[&] {
    auto&       mem   = process(ctx).mem;
    const auto& value = ModHost::inst().unionValue;
    uint32_t    n     = 0;
    if(value) {
      for(auto& w:state(ctx).watches) {
        for(uint32_t i=0; i<w.last.size(); ++i) {
          uint32_t v = w.last[i];
          if(way==Push)
            v = mem.read<uint32_t>(w.address+i*4);
          else if(!value(w.symbol,i,v,false))
            break;
          if(v==w.last[i] && way!=Restore)
            continue;
          w.last[i] = v;
          ++n;
          if(way==Push)
            value(w.symbol,i,v,true);
          else
            mem.write<uint32_t>(w.address+i*4,v);
          }
        }
      }
    return JS_NewUint32(ctx,n);
    });
  }

enum Access { U8, U16, U32, I32, F32 };

/// union.u8 / u16 / u32 / i32 / f32 (address[, value]): the memory of the process
JSValue access(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv, int type) {
  return guarded(ctx,[&] {
    auto&          mem = process(ctx).mem;
    const uint32_t a   = argument(ctx,argc,argv,0);
    if(argc>1) {
      const uint32_t v = number(ctx,argv[1]);
      switch(type) {
        case U8:  mem.write<uint8_t> (a,uint8_t(v));  break;
        case U16: mem.write<uint16_t>(a,uint16_t(v)); break;
        case F32: { double d = 0; JS_ToFloat64(ctx,&d,argv[1]); mem.write<float>(a,float(d)); break; }
        default:  mem.write<uint32_t>(a,v); break;
        }
      return JS_UNDEFINED;
      }
    switch(type) {
      case U8:  return JS_NewUint32(ctx,mem.read<uint8_t>(a));
      case U16: return JS_NewUint32(ctx,mem.read<uint16_t>(a));
      case I32: return JS_NewInt32(ctx,mem.read<int32_t>(a));
      case F32: return JS_NewFloat64(ctx,double(mem.read<float>(a)));
      default:  return JS_NewUint32(ctx,mem.read<uint32_t>(a));
      }
    });
  }

/// union.ints(address, count): many numbers with a sign at once
JSValue ints(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    std::vector<int32_t> v(std::min<uint32_t>(argument(ctx,argc,argv,1),4096));
    process(ctx).mem.copyOut(v.data(),argument(ctx,argc,argv,0),uint32_t(v.size()*4));
    JSValue a = JS_NewArray(ctx);
    for(uint32_t i=0; i<v.size(); ++i)
      JS_SetPropertyUint32(ctx,a,i,JS_NewInt32(ctx,v[i]));
    return a;
    });
  }

/// union.alloc(size) / union.free(address): zeroed memory of the process
JSValue alloc(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    const uint32_t a = process(ctx).heap.alloc(argument(ctx,argc,argv,0));
    if(a==0)
      throw Union::Fault("no memory for the plugins");
    return JS_NewUint32(ctx,a);
    });
  }

JSValue release(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    process(ctx).heap.free(argument(ctx,argc,argv,0));
    return JS_UNDEFINED;
    });
  }

/// union.str(address[, text]): a text that ends with zero
JSValue text(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto&          mem = process(ctx).mem;
    const uint32_t a   = argument(ctx,argc,argv,0);
    if(argc>1) {
      const auto s = js::str(ctx,argv[1]);
      const auto g = utf8ToGame(s);                         // the texts of the game have one byte for a letter
      mem.copyIn(a,g.c_str(),uint32_t(g.size()+1));
      return JS_UNDEFINED;
      }
    const auto s = gameToUtf8(mem.cstr(a));
    return JS_NewStringLen(ctx,s.data(),s.size());
    });
  }

}

void api::installUnion(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue o      = JS_NewObject(ctx);
  // 2: the streams of the C++ library and texts without the core. 3: the variables of the scripts (watch), and the object `scripts`.
  // 4: the scripts may call a mod from the thread that loads a world
  // 5: union.define with fastcall. 6: union.callFast. 7: union.measure. 8: union.follow
  JS_SetPropertyStr(ctx,o,"version",JS_NewInt32(ctx,8));
  js::fn(ctx,o,"open",     open,     0);
  js::fn(ctx,o,"list",     list,     0);
  js::fn(ctx,o,"load",     load,     1);
  js::fn(ctx,o,"define",   define,   3);
  js::fn(ctx,o,"allow",    allow,    1);
  js::fn(ctx,o,"measure",  measure,  1);
  js::fn(ctx,o,"follow",   follow,   4);
  js::fn(ctx,o,"event",    event,    2);
  js::fn(ctx,o,"failures", failures, 1);
  js::fn(ctx,o,"cursor",   cursor,   2);
  js::fn(ctx,o,"cursorShown",cursorShown,0);
  js::fn(ctx,o,"setting",  setting,  2);
  js::fn(ctx,o,"keepSettings",keepSettings,1);
  js::fn(ctx,o,"call",     call,     2);
  js::fn(ctx,o,"callFast", callFast, 3);
  js::fn(ctx,o,"run",      run,      3);
  js::fn(ctx,o,"isPatched",isPatched,2);
  js::fn(ctx,o,"scripts",  scripts,  0);
  js::fn(ctx,o,"source",   source,   1);
  js::fn(ctx,o,"ninja",    ninja,    0);
  js::fn(ctx,o,"patches",  patches,  0);
  js::fn(ctx,o,"text",     scriptText,1);
  js::fn(ctx,o,"file",     file,     2);
  js::fn(ctx,o,"alloc",    alloc,    1);
  js::fn(ctx,o,"free",     release,  1);
  js::fn(ctx,o,"str",      text,     1);
  js::fn(ctx,o,"ints",     ints,     2);
  js::fn(ctx,o,"watch",    watch,    3);
  js::fnMagic(ctx,o,"pull",exchange, 0,Pull);
  js::fnMagic(ctx,o,"push",exchange, 0,Push);
  js::fnMagic(ctx,o,"restore",exchange,0,Restore);
  js::fnMagic(ctx,o,"u8", access,1,U8);
  js::fnMagic(ctx,o,"u16",access,1,U16);
  js::fnMagic(ctx,o,"u32",access,1,U32);
  js::fnMagic(ctx,o,"i32",access,1,I32);
  js::fnMagic(ctx,o,"f32",access,1,F32);
  JS_SetPropertyStr(ctx,global,"union",o);
  JS_FreeValue(ctx,global);
  }

void api::releaseUnion(Mod& mod) {
  if(mod.unionState==nullptr)
    return;
  auto* s = static_cast<State*>(mod.unionState.get());
  for(auto& f:s->answers)
    JS_FreeValue(mod.ctx,f);
  mod.unionState.reset();
  }
