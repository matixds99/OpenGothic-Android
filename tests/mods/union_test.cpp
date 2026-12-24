// The plugins of Union: mods/union on a pretended Gothic2.exe with a pretended plugin.
//   union_test <root of the repository> [<Gothic2.exe> <plugin.dll>...]
// With the files of a player the plugins are loaded too, and the results of the hits are printed.
#include "scripting/modhost.h"
#include "union/unionvm.h"

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <map>

namespace fs = std::filesystem;
using namespace Scripting;

#define CHECK(cond) \
  do { \
    if(!(cond)) { \
      std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); \
      std::abort(); \
      } \
    } while(false)

namespace {

std::string slurp(const fs::path& p) {
  std::ifstream f(p,std::ios::binary);
  return {std::istreambuf_iterator<char>(f),{}};
  }

template<class T>
void put(std::string& s, size_t at, T v) { std::memcpy(s.data()+at,&v,sizeof(v)); }

void code(std::string& s, size_t at, std::initializer_list<int> b) { for(int i:b) s[at++] = char(i); }

/// a program with one section of code at 0x1000, the offset in the file is the address
std::string image(uint32_t base, uint32_t size, bool dll, uint32_t entry) {
  std::string f(size,'\0');
  put<uint16_t>(f,0,0x5A4D);  put<uint32_t>(f,0x3C,0x80);
  put<uint32_t>(f,0x80,0x4550); put<uint16_t>(f,0x84,0x014C); put<uint16_t>(f,0x86,1);
  put<uint16_t>(f,0x94,0xE0); put<uint16_t>(f,0x96,dll ? 0x2102 : 0x0102);
  put<uint16_t>(f,0x98,0x010B); put<uint32_t>(f,0xA8,entry); put<uint32_t>(f,0xB4,base);
  put<uint32_t>(f,0xD0,size); put<uint32_t>(f,0xD4,0x400); put<uint32_t>(f,0xF4,16);
  const size_t h = 0x98+0xE0;
  std::memcpy(f.data()+h,".text",5);
  put<uint32_t>(f,h+8,size-0x1000); put<uint32_t>(f,h+12,0x1000); put<uint32_t>(f,h+16,size-0x1000); put<uint32_t>(f,h+20,0x1000);
  put<uint32_t>(f,h+36,0x60000020);
  return f;
  }

/// the pieces of code that mods/union runs: "push attribute; call GetAttribute" for both attributes
std::string fakeExe() {
  std::string f = image(0x400000,0x43F000,false,0x1000);
  put<uint32_t>(f,0x43D7DC,0x6660E0);                      // OnDamage in the table of oCNpc
  const size_t data = 0x98+0xE0+40;                        // the variables of the engine: no bytes in the file
  put<uint16_t>(f,0x86,2); put<uint32_t>(f,0xD0,0x700000);
  std::memcpy(f.data()+data,".data",5);
  put<uint32_t>(f,data+8,0x700000-0x43F000); put<uint32_t>(f,data+12,0x43F000); put<uint32_t>(f,data+36,0xC0000080);
  const auto call = [&](uint32_t at) { f[at-0x400000] = char(0xE8); put<uint32_t>(f,at-0x400000+1,0x72FF20-(at+5)); };
  std::memset(f.data()+0x26AE50,0x90,0x40);
  code(f,0x26AE50,{0x8B,0x4F,0x08, 0x6A,0x04});            // mov ecx,[edi+8]; push 4
  call(0x66AE60);
  code(f,0x26AE65,{0x8B,0x4F,0x08, 0x6A,0x05});            // mov ecx,[edi+8]; push 5
  call(0x66AE7C);
  return f;
  }

enum Kind { CallSite, Function, Broken, Refuses, Endless, NoFriends, NeedsCore };

/// a plugin that adds 7 to an attribute
std::string fakeDll(Kind kind) {
  std::string f = image(0x10000000,0x2000,true,0x1000);
  size_t p = 0x1000;
  put<uint32_t>(f,0x98+96+40,0x1800); put<uint32_t>(f,0x98+96+44,12);   // the table of the addresses to move
  put<uint32_t>(f,0x1800,0x1000);     put<uint32_t>(f,0x1804,12);
  const auto store = [&](uint32_t at, uint32_t v) { code(f,p,{0xC7,0x05}); put<uint32_t>(f,p+2,at); put<uint32_t>(f,p+6,v); put<uint16_t>(f,0x1808,uint16_t(0x3000|(p+6-0x1000))); p += 10; };
  if(kind==CallSite)
    store(0x66AE61,0x10001100-0x66AE65);
  if(kind==Function || kind==Broken) {                     // a jump at the begin of GetAttribute
    code(f,p,{0xC6,0x05,0x20,0xFF,0x72,0x00,0xE9}); p += 7;
    store(0x72FF21,(kind==Broken ? 0x10001200 : 0x10001180)-0x72FF25);
    }
  if(kind==NoFriends)                                      // another function in the table of oCNpc
    store(0x83D7DC,0x10001240);
  if(kind==Endless) { code(f,p,{0xEB,0xFE}); p += 2; }
  code(f,p,{0xB8,kind==Refuses ? 0 : 1,0,0,0, 0xC2,0x0C,0x00});
  // push [esp+4]; mov eax,GetAttribute; call eax; add eax,7; ret 4
  code(f,0x1100,{0xFF,0x74,0x24,0x04, 0xB8,0x20,0xFF,0x72,0x00, 0xFF,0xD0, 0x83,0xC0,0x07, 0xC2,0x04,0x00});
  // the same through the rest of the function, after the jump
  code(f,0x1180,{0xFF,0x74,0x24,0x04, 0xB8,0x25,0xFF,0x72,0x00, 0xFF,0xD0, 0x83,0xC0,0x07, 0xC2,0x04,0x00});
  // calls a function of the engine that nobody answers
  // OnDamage(descriptor): mov eax,[esp+4]; push ecx; push ecx; mov ecx,[eax+8]; mov eax,GetAttitude; call eax; pop ecx;
  // cmp eax,3; je end; mov eax,OnDamage; jmp eax; end: ret 4
  code(f,0x1240,{0x8B,0x44,0x24,0x04, 0x51, 0x51, 0x8B,0x48,0x08, 0xB8,0xB0,0xFA,0x72,0x00, 0xFF,0xD0, 0x59, 0x83,0xF8,0x03, 0x74,0x07,
                 0xB8,0xE0,0x60,0x66,0x00, 0xFF,0xE0, 0xC2,0x04,0x00});
  code(f,0x1200,{0xB8,0x00,0x20,0x40,0x00, 0xFF,0xD0, 0xC2,0x04,0x00});
  return f;
  }

struct Hit { int type=4, str=50, dex=20, mode=3; int atr[3]={0,0,0}, val[3]={0,0,0}; bool weapon=true; };

int bonus(const Hit& h) {
  int out = h.str;
  ModHost::inst().filter("combat:attributes",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"type",JS_NewInt32(ctx,h.type));
    JS_SetPropertyStr(ctx,o,"strength",JS_NewInt32(ctx,h.str));
    JS_SetPropertyStr(ctx,o,"dexterity",JS_NewInt32(ctx,h.dex));
    JS_SetPropertyStr(ctx,o,"weaponMode",JS_NewInt32(ctx,h.mode));
    JS_SetPropertyStr(ctx,o,"bonus",JS_NewInt32(ctx,out));
    JSValue w = JS_NULL;
    if(h.weapon) {
      JSValue a = JS_NewArray(ctx), v = JS_NewArray(ctx);
      for(uint32_t i=0; i<3; ++i) {
        JS_SetPropertyUint32(ctx,a,i,JS_NewInt32(ctx,h.atr[i]));
        JS_SetPropertyUint32(ctx,v,i,JS_NewInt32(ctx,h.val[i]));
        }
      w = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,w,"condAtr",a);
      JS_SetPropertyStr(ctx,w,"condValue",v);
      }
    JS_SetPropertyStr(ctx,o,"weapon",w);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"bonus");
      JS_ToInt32(ctx,&out,v);
      JS_FreeValue(ctx,v);
      });
  return out;
  }

/// a character for the script: the fields that the mod reads
const char* const npcScript = R"js(
globalThis.testNpc = (id, attitudes, extra) => Object.assign({ id, attitudes, isPlayer: false, strength: 50, dexterity: 20, health: 10, maxHealth: 10,
  weaponState: 0, instanceId: 100 + id, target: null, aiVar: i => 0, attitude(o) { return o.id in this.attitudes ? this.attitudes[o.id] : 2; } }, extra);
globalThis.player = testNpc(0, {}, { isPlayer: true });
globalThis.world = { name: () => "TEST.ZEN", symbol: n => n === "AIV_PARTYMEMBER" ? { index: 7, value: 15 } : null };
)js";

/// a hit: both characters are expressions of JavaScript
bool isAllowed(const std::string& attacker, const std::string& victim) {
  bool out = true;
  ModHost::inst().filter("combat:hit",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    const auto eval = [&](const std::string& e) { return JS_Eval(ctx,e.c_str(),e.size(),"test",JS_EVAL_TYPE_GLOBAL); };
    JS_SetPropertyStr(ctx,o,"attacker",eval(attacker));
    JS_SetPropertyStr(ctx,o,"victim",  eval(victim));
    JS_SetPropertyStr(ctx,o,"type",    JS_NewInt32(ctx,4));
    JS_SetPropertyStr(ctx,o,"allowed", JS_TRUE);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"allowed");
      out = JS_ToBool(ctx,v)!=0;
      JS_FreeValue(ctx,v);
      });
  return out;
  }

bool logged(const std::string& text) {
  for(auto& l:ModHost::inst().lines())
    if(l.text.find(text)!=std::string::npos)
      return true;
  return false;
  }

void processAlone() {
  using namespace Union;
  // wrong files do not break the host
  for(const std::string& f:{std::string(),std::string("MZ"),std::string(5000,'\xFF'),fakeExe().substr(0,0x2000)}) {
    bool failed = false;
    try { Vm vm; vm.loadExe(f); } catch(const Fault&) { failed = true; }
    CHECK(failed);
    }
  for(size_t at=0x80; at<0x1A0; ++at) {
    auto exe = fakeDll(CallSite);
    exe[at] = char(0xFF);
    try { Vm vm; vm.loadExe(fakeExe()); vm.load("A.DLL",exe); } catch(const Fault&) {}
    }
  // the memory of the heap is given again
  GuestMem  mem;
  GuestHeap heap(mem,0x20000000,0x10000);
  const auto a = heap.alloc(0x4000), b = heap.alloc(0x4000), c = heap.alloc(0x8000);
  CHECK(a!=0 && b!=0 && c!=0 && heap.alloc(16)==0);
  heap.free(a); heap.free(c); heap.free(b);
  CHECK(heap.alloc(0x10000)==0x20000000);
  }

}

int main(int argc, char** argv) {
  CHECK(argc>1);
  processAlone();

  const fs::path root = fs::temp_directory_path()/"og-union-test";
  std::error_code ec;
  fs::remove_all(root,ec);
  fs::create_directories(root/"mods");
  fs::copy(fs::path(argv[1])/"mods"/"union",root/"mods"/"union",fs::copy_options::recursive);

  auto& host = ModHost::inst();
  std::string                       exe = fakeExe();
  std::map<std::string,std::string> dll;
  host.setGame("G2");
  host.addRoot(root/"mods");
  host.setDataDir(root/"data");
  host.unionExe     = [&](std::string& f) { f = exe; return !f.empty(); };
  host.unionPlugins = [&] { std::vector<ModHost::UnionFile> r; for(auto& d:dll) r.push_back({d.first,"test"}); return r; };
  host.unionRead    = [&](const std::string& n, std::string& f) { auto i = dll.find(n); if(i==dll.end()) return false; f = i->second; return true; };
  host.binder       = [](JSContext* ctx, Scripting::Mod&) { JS_FreeValue(ctx,JS_Eval(ctx,npcScript,std::strlen(npcScript),"npc",JS_EVAL_TYPE_GLOBAL)); };
  host.unionFile    = [](const std::string&, std::string&) { return false; };
  host.scan();
  auto* mod = host.find("union");
  CHECK(mod!=nullptr);
  const auto restart = [&](std::map<std::string,std::string> d) { dll = std::move(d); host.clearLog(); CHECK(host.reset(*mod)); };

  // nothing is changed without plugins
  restart({});
  CHECK(bonus({})==50);

  // a CALL in the middle of the engine
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("SITE.DLL: works (1/1 hooks)"));
  CHECK(bonus({})==57);

  // a hook at the begin of a function
  restart({{"FUNCTION.DLL",fakeDll(Function)}});
  CHECK(logged("FUNCTION.DLL: works"));
  CHECK(bonus({})==57);

  // another function in the table of the virtual functions: a friend is not hurt, others are
  CHECK(isAllowed("testNpc(1,{2:3})","testNpc(2,{})"));
  restart({{"FRIENDS.DLL",fakeDll(NoFriends)}});
  CHECK(logged("FRIENDS.DLL: works (1/1 hooks)"));
  CHECK(!isAllowed("testNpc(1,{2:3})","testNpc(2,{})"));
  CHECK(isAllowed("testNpc(1,{2:0})","testNpc(2,{})"));
  CHECK(bonus({})==50);

  // plugins that fail: the game goes on, the other plugin works
  restart({{"A.DLL",fakeDll(Refuses)},{"B.DLL","rubbish"},{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("A.DLL: failed") && logged("B.DLL: failed") && logged("SITE.DLL: works"));
  CHECK(bonus({})==57);

  restart({{"zBinkFix.dll","rubbish"}});
  CHECK(logged("unneeded"));

  // the program of the game is missing or is another one
  exe.clear();
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("Gothic2.exe is missing") && bonus({})==50);
  exe = image(0x400000,0x43F000,false,0x1000);
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("not the one") && bonus({})==50);
  host.stop(*mod);
  CHECK(bonus({})==50);

  // Shw32.dll next to the exe is the core of Union for the plugins that need it
  if(argc>3)
    dll.clear();
  const std::string core = argc>2 ? slurp(fs::path(argv[2]).parent_path()/"Shw32.dll") : std::string();
  host.unionRead = [&](const std::string& n, std::string& f) {
    if(n=="SHW32.DLL") { f = core; return !f.empty(); }
    auto i = dll.find(n); if(i==dll.end()) return false; f = i->second; return true;
    };
  if(argc>3 && fs::path(argv[2]).filename()=="GothicMod.exe")
    host.setGame("G1");
  for(int i=3; i<argc; ++i) {
    exe = slurp(argv[2]);
    restart({{fs::path(argv[i]).filename().string(),slurp(argv[i])}});
    host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
    for(auto& l:host.lines())
      if(l.source=="union")
        std::printf("%s\n",l.text.c_str());
    const Hit strong, quick{4,50,20,3,{5,0,0},{30,0,0},true}, both{4,50,20,3,{4,5,0},{30,30,0},true}, fist{2,50,20,1,{},{},false};
    std::printf("  strength 50, dexterity 20: a weapon of strength %d, of dexterity %d, of both %d, fists %d\n",bonus(strong),bonus(quick),bonus(both),bonus(fist));
    }
  if(argc>3) {
    const auto say = [](const char* what, bool v) { std::printf("  %s: %s\n",what,v ? "hurts" : "nothing"); };
    say("player -> friend in the party",isAllowed("player.attitudes={5:3}; player.weaponState=3; player","testNpc(5,{0:3},{aiVar:i=>i===15?1:0})"));
    say("player -> friend",isAllowed("player.attitudes={6:3}; player","testNpc(6,{0:3},{})"));
    say("player -> enemy",isAllowed("player.attitudes={7:0}; player","testNpc(7,{0:0},{})"));
    say("friend -> player",isAllowed("testNpc(8,{0:3},{weaponState:3})","player"));
    say("enemy -> player",isAllowed("testNpc(9,{0:0},{weaponState:3})","player"));
    say("friend -> enemy",isAllowed("testNpc(8,{9:0},{weaponState:3})","testNpc(9,{8:0},{})"));
    for(auto& l:host.lines())
      if(l.source=="union" && l.text.find("is off")!=std::string::npos)
        std::printf("%s\n",l.text.c_str());
    }
  std::printf("union_test: ok\n");
  return 0;
  }
