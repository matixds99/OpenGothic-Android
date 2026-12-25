// Runs functions of the real scripts of a modification (GOTHIC.DAT) with a real plugin that answers for its functions, without the game.
//   scripts_run <repository> <Gothic2.exe> <plugin.dll> <GOTHIC.DAT> <what>...
//   dead:INSTANCE    ZS_DEAD of characters that lie dead at the start of the game, nobody has killed them
//   born:INSTANCE    the character is made
//   call:FUNCTION    a function of the scripts, SELF is the hero
//   talk:FUNCTION    the same, SELF is the last one that was made and OTHER the hero, as in a dialog
//   frames:N         the world is there, N frames
// The engine is not here: a function of it answers 0, the few below excepted. For the work on mods/union.
#include "scripting/modhost.h"
#include "scripting/gameapi.h"
#include "scripting/modjs.h"

#include <zenkit/DaedalusVm.hh>
#include <zenkit/Logger.hh>
#include <zenkit/addon/daedalus.hh>

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <deque>
#include <fstream>
#include <iterator>
#include <map>
#include <set>

#include "game/gamescript.h"
#include "gothic.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"

namespace fs = std::filesystem;
using namespace Scripting;

namespace {

std::string slurp(const fs::path& p) {
  std::ifstream f(p,std::ios::binary);
  return {std::istreambuf_iterator<char>(f),{}};
  }

/// A character without the game around it. Only the field `hnpc` of the Npc is there (-fno-access-control)
struct Person {
  std::vector<std::byte>        room = std::vector<std::byte>(sizeof(Npc));
  std::shared_ptr<zenkit::INpc> h;
  uint32_t                      id = 0;
  Npc&                          npc() { return *reinterpret_cast<Npc*>(room.data()); }
  };
std::deque<std::unique_ptr<Person>>   people;
zenkit::DaedalusVm*                  vm = nullptr;
bool                                 worldThere = false;

Person* personOf(const zenkit::DaedalusInstance* i) {
  for(auto& p:people)
    if(p->h.get()==i)
      return p.get();
  return nullptr;
  }

Person& make(zenkit::DaedalusSymbol& sym) {
  people.push_back(std::make_unique<Person>());
  auto& p = *people.back();
  p.h  = std::make_shared<zenkit::INpc>();
  p.id = uint32_t(people.size()-1);
  new(&p.npc().hnpc) std::shared_ptr<zenkit::INpc>(p.h);
  p.h->user_ptr = &p.npc();
  vm->init_instance(p.h,&sym);
  return p;
  }

/// person(id, field[, at[, value]])
JSValue person(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  uint32_t id = 0, at = 0;
  int32_t  v  = 0;
  JS_ToUint32(ctx,&id,argv[0]);
  const auto what = js::str(ctx,argv[1]);
  if(argc>2) JS_ToUint32(ctx,&at,argv[2]);
  if(id>=people.size())
    return JS_NULL;
  auto& n = *people[id]->h;
  if(what=="name")     return JS_NewString(ctx,n.name[0].c_str());
  if(what=="instance") { auto* s = vm->find_symbol_by_index(n.symbol_index()); return JS_NewString(ctx,s==nullptr ? "" : s->name().c_str()); }
  if(what=="index")    return JS_NewUint32(ctx,n.symbol_index());
  int32_t* f = what=="attribute" ? n.attribute+at : what=="aivar" && at<100 ? n.aivar+at : what=="guild" ? &n.guild : what=="level" ? &n.level :
               what=="protection" ? n.protection+at : what=="exp" ? &n.exp : what=="lp" ? &n.lp : nullptr;
  if(f==nullptr)
    return JS_NewInt32(ctx,0);
  if(argc>3 && JS_ToInt32(ctx,&v,argv[3])==0)
    *f = v;
  return JS_NewInt32(ctx,*f);
  }

const char* const AROUND = R"js(
(() => {
  const A = ["health", "maxHealth", "mana", "maxMana", "strength", "dexterity"], F = { guild: "guild", level: "level", experience: "exp", learningPoints: "lp" };
  globalThis.Person = class {
    constructor(id) { this.key = id; }
    get valid() { return true; } get id() { return this.key; } get serial() { return this.key + 1; } get isPlayer() { return this.key === 0; }
    get name() { return person(this.key, "name"); } get instance() { return person(this.key, "instance"); } get instanceId() { return person(this.key, "index"); }
    get dead() { return this.health <= 0; } get unconscious() { return false; } get talking() { return false; } get weaponState() { return 0; } get npcType() { return 0; }
    get x() { return this.key * 50; } get y() { return 0; } get z() { return 0; } get rotation() { return 0; } get target() { return null; } get experienceNext() { return 500; }
    get protection() { return [0, 1, 2, 3, 4, 5, 6, 7].map(i => person(this.key, "protection", i)); } get overlays() { return []; }
    setHealth(v) { person(this.key, "attribute", 0, v); } setMana(v) { person(this.key, "attribute", 2, v); }
    aiVar(i) { return person(this.key, "aivar", i); } setAiVar(i, v) { person(this.key, "aivar", i, v); } aiVars() { return Array.from({ length: 100 }, (_, i) => this.aiVar(i)); }
    flags() { return 0; } attitude() { return 2; } permAttitude() { return 2; } talent() { return 0; } addOverlay() { return true; } removeOverlay() { } play() { } addItem() { } removeItem() { }
  };
  A.forEach((n, i) => Object.defineProperty(Person.prototype, n, { get() { return person(this.key, "attribute", i); } }));
  for (const [n, f] of Object.entries(F)) Object.defineProperty(Person.prototype, n, { get() { return person(this.key, f); } });
})();
)js";

}

// --- what game_scripts.cpp wants from the game
Gothic* Gothic::instance = nullptr;
Gothic& Gothic::inst() { return *instance; }
// a world and its scripts are places without anything in them: only the machine of the scripts is asked for (getVm)
alignas(64) static std::byte emptyWorld[sizeof(World)], emptyScript[sizeof(GameScript)];
const World* Gothic::world() const { return worldThere ? reinterpret_cast<World*>(emptyWorld) : nullptr; }
World* Gothic::world() { return worldThere ? reinterpret_cast<World*>(emptyWorld) : nullptr; }
GameScript& World::script() const { return *reinterpret_cast<GameScript*>(emptyScript); }
size_t           Item::clsId()       const { return 0; }
std::string_view Item::displayName() const { return ""; }
size_t           Item::count()       const { return 1; }
game::NpcScope::NpcScope():before(0) {}
game::NpcScope::~NpcScope() {}
JSValue game::wrapNpc(JSContext* ctx, Npc& npc) {
  for(auto& p:people)
    if(&p->npc()==&npc) {
      JSValue g = JS_GetGlobalObject(ctx), c = JS_GetPropertyStr(ctx,g,"Person"), id = JS_NewUint32(ctx,p->id);
      JSValue o = JS_CallConstructor(ctx,c,1,&id);
      JS_FreeValue(ctx,c);
      JS_FreeValue(ctx,g);
      return o;
      }
  return JS_NULL;
  }
Npc* game::resolveNpc(JSContext* ctx, JSValueConst o) {
  JSValue  v  = JS_GetPropertyStr(ctx,o,"key");
  uint32_t id = 0;
  const bool ok = JS_IsNumber(v) && JS_ToUint32(ctx,&id,v)==0 && id<people.size();
  JS_FreeValue(ctx,v);
  return ok ? &people[id]->npc() : nullptr;
  }

int main(int argc, char** argv) {
  if(argc<6) {
    std::fprintf(stderr,"scripts_run <repository> <Gothic2.exe> <plugin.dll> <GOTHIC.DAT> dead:NAME|born:NAME|call:NAME|talk:NAME|frames:N ...\n");
    return 1;
    }
  const fs::path repo = argv[1], program = argv[2], plugin = argv[3], root = fs::temp_directory_path()/"og-scripts-run";
  std::error_code ec;
  fs::remove_all(root,ec);
  fs::create_directories(root/"mods");
  fs::copy(repo/"mods"/"union",root/"mods"/"union",fs::copy_options::recursive);

  const std::string exe = slurp(program), core = slurp(program.parent_path()/"Shw32.dll"), world = slurp(repo/"tests"/"mods"/"unionworld.js"), file = slurp(plugin);
  const std::string name = plugin.filename().string();

  zenkit::Logger::set(zenkit::LogLevel::WARNING,[](zenkit::LogLevel, char const*, char const* m) { std::printf("    [zenkit] %s\n",m); });
  zenkit::DaedalusScript script;
  auto in = zenkit::Read::from(argv[4]);
  script.load(in.get());
  zenkit::register_all_script_classes(script);
  vm = new(&reinterpret_cast<GameScript*>(emptyScript)->vm) zenkit::DaedalusVm(std::move(script),uint8_t(zenkit::DaedalusVmExecutionFlag::ALLOW_NULL_INSTANCE_ACCESS|zenkit::DaedalusVmExecutionFlag::IGNORE_CONST_SPECIFIER));
  vm->register_exception_handler(zenkit::lenient_vm_exception_handler);
  const bool trace = std::getenv("SCRIPTS_TRACE")!=nullptr;
  std::map<std::string,int> gaps;
  auto who = [](const char* n) { auto* s = vm->find_symbol_by_name(n); auto* p = s==nullptr ? nullptr : personOf(s->get_instance().get()); return p==nullptr ? std::string("nobody") : std::to_string(p->id); };
  vm->register_default_external_custom([&](zenkit::DaedalusVm& v, zenkit::DaedalusSymbol& s) {
    const auto before = who("SELF")+" "+who("OTHER");
    const bool ok     = game::scriptCall(v,s);
    const auto after  = who("SELF")+" "+who("OTHER");
    if(!ok) ++gaps[s.name()];
    if(before!=after) std::printf("  LOST in %s: SELF and OTHER were %s, are %s\n",s.name().c_str(),before.c_str(),after.c_str());
    else if(trace && ok) std::printf("  %s\n",s.name().c_str());
    });
  vm->register_external("concatstrings",[](std::string_view a, std::string_view b) { return std::string(a)+std::string(b); });
  vm->register_external("inttostring",  [](int i) { return std::to_string(i); });
  vm->register_external("hlp_random",   [](int) { return 0; });
  vm->register_external("hlp_getinstanceid",[](std::shared_ptr<zenkit::DaedalusInstance> i) { return i==nullptr ? -1 : int(i->symbol_index()); });
  vm->register_external("hlp_getnpc",   [](int i) -> std::shared_ptr<zenkit::INpc> {
    for(auto& p:people)
      if(int(p->h->symbol_index())==i)
        return p->h;
    return nullptr;
    });
  vm->register_external("npc_isplayer", [](std::shared_ptr<zenkit::INpc> n) { return n!=nullptr && n==people[0]->h; });
  vm->register_external("npc_isdead",   [](std::shared_ptr<zenkit::INpc> n) { return n==nullptr || n->attribute[0]<=0; });
  // SCRIPTS_PUT: the characters of the world are made, as the game does it, and the dead ones get to know it
  const bool put = std::getenv("SCRIPTS_PUT")!=nullptr;
  int        dead = 0;
  vm->register_external("wld_insertnpc",[&,put](int i, std::string_view at) {
    auto* s = vm->find_symbol_by_index(uint32_t(i));
    if(!put || s==nullptr || s->type()!=zenkit::DaedalusDataType::INSTANCE) {
      std::printf("  puts %s at %s\n",s==nullptr ? "?" : s->name().c_str(),std::string(at).c_str());
      return;
      }
    auto self = vm->global_self()->get_instance(), other = vm->global_other()->get_instance();
    auto h    = make(*s).h;
    vm->global_self()->set_instance(h);
    vm->global_other()->set_instance(nullptr);
    if(vm->find_symbol_by_name("B_REFRESHATINSERT")!=nullptr)
      vm->call_function("B_REFRESHATINSERT");
    if(h->attribute[0]<=0) {
      ++dead;
      vm->global_self()->set_instance(h);
      vm->call_function("ZS_DEAD");
      }
    if(vm->global_self()->get_instance()!=h)
      std::printf("  LOST at %s\n",s->name().c_str());
    vm->global_self()->set_instance(self);
    vm->global_other()->set_instance(other);
    });
  vm->register_external("wld_sendtrigger",[](std::string_view t) { std::printf("  triggers %s\n",std::string(t).c_str()); });

  auto& host = ModHost::inst();
  host.setGame("G2");
  host.addRoot(root/"mods");
  host.setDataDir(root/"data");
  host.unionExe     = [&](std::string& f) { f = exe; return !f.empty(); };
  host.unionPlugins = [&] { return std::vector<ModHost::UnionFile>{{name,"test"}}; };
  // SCRIPTS_VERSION: what stands in the file with the version of New Balance (12_05_2026)
  const char* version = std::getenv("SCRIPTS_VERSION");
  host.unionFile    = [version](const std::string& p, std::string& f) { if(version==nullptr || p.find("ab_version.txt")==std::string::npos) return false; f = version; return true; };
  host.unionExists  = [](const std::vector<std::string>& p) { return p.size()==2 && p[1].starts_with("AB_") ? 1 : 0; };
  // SCRIPTS_INI: "bMainDiff=1,bSkipLogo=1" of the section AST
  std::map<std::string,std::string> ini;
  if(const char* t = std::getenv("SCRIPTS_INI"))
    for(std::string s = t; !s.empty();) {
      const auto end = s.find(','), eq = s.find('=');
      if(eq<end)
        ini["AST."+s.substr(0,eq)] = s.substr(eq+1,end==std::string::npos ? end : end-eq-1);
      s = end==std::string::npos ? "" : s.substr(end+1);
      }
  host.unionSetting = [&](const std::string& s, const std::string& n, std::string& v) {
    auto i = ini.find(s+"."+n);
    if(i==ini.end())
      return false;
    v = i->second;
    return true;
    };
  host.unionKeep = [&](const std::vector<std::array<std::string,3>>& all) {
    for(auto& v:all) {
      ini[v[0]+"."+v[1]] = v[2];
      if(std::getenv("SCRIPTS_TRACE"))
        std::printf("  Gothic.ini: [%s] %s=%s\n",v[0].c_str(),v[1].c_str(),v[2].c_str());
      }
    };
  uint64_t now = 1000000;                                  // a frame takes 16 ms, however long this program needs for it
  host.unionClock   = [&] { return now; };
  host.unionResource= [](const std::string& n) { return n.starts_with("NB_"); };
  host.unionValue   = game::scriptValue;
  host.unionRead    = [&](const std::string& n, std::string& f) { f = n=="SHW32.DLL" ? core : n==name ? file : ""; return !f.empty(); };
  host.binder = [&](JSContext* ctx, Mod&) {
    JSValue g = JS_GetGlobalObject(ctx);
    js::fn(ctx,g,"person",person,2);
    JS_FreeValue(ctx,g);
    for(const std::string& code:{world,std::string(AROUND)+"globalThis.player = new Person(0); world.name = () => ''; world.time = () => null; globalThis.touch = {pointer: on => console.warn('the fingers go to ' + (on ? 'the window' : 'the game')), buttons: () => 0, fastForward: () => 0}; globalThis.npcs = {nearby: () => [], get: () => null, all: () => []};"}) {
      JSValue v = JS_Eval(ctx,code.c_str(),code.size(),"world",JS_EVAL_TYPE_GLOBAL);
      if(JS_IsException(v))
        std::fprintf(stderr,"the world is wrong\n");
      JS_FreeValue(ctx,v);
      }
    game::installScripts(ctx);
    };
  size_t shown = 0;
  const auto log = [&] {
    for(; shown<host.lines().size(); ++shown)
      if(host.lines()[shown].level!=ModHost::LogLine::Info || trace)
        std::printf("  mod: %s\n",host.lines()[shown].text.substr(0,300).c_str());
    };

  make(*vm->find_symbol_by_name("PC_HERO"));
  vm->global_hero()->set_instance(people[0]->h);
  host.scan();
  auto* mod = host.find("union");
  if(mod==nullptr || !host.reset(*mod))
    std::printf("the mod does not start\n");
  const auto tick = [&] { now += 16; host.emit("tick",[](JSContext* ctx) { JSValue o = JS_NewObject(ctx); JS_SetPropertyStr(ctx,o,"dt",JS_NewInt32(ctx,16)); return o; }); };
  tick();
  log();

  for(int i=5; i<argc; ++i) {
    const std::string all = argv[i], how = all.substr(0,all.find(':')), what = all.substr(all.find(':')+1);
    if(how=="frames") {
      const int n = std::max(1,std::atoi(what.c_str()));
      bool      k = false;
      host.evaluate(*mod,"world.name = () => 'NEWWORLD.ZEN'; world.time = () => ({day: 0, hour: 8, minute: 0}); 0",k);
      worldThere = true;
      std::vector<double> ms;
      for(int f=0; f<n; ++f) {
        const auto t = std::chrono::steady_clock::now();
        tick();
        ms.push_back(std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t).count());
        }
      std::printf("== %d frames, the first ones: %.1f %.1f %.1f ms\n",n,ms[0],n>1 ? ms[1] : 0,n>2 ? ms[2] : 0);
      std::sort(ms.begin(),ms.end());
      std::printf("  the middle one %.2f ms, the worst %.2f ms\n",ms[ms.size()/2],ms.back());
      std::printf("  the hero: life %d of %d, level %d, experience %d, learning points %d\n",people[0]->h->attribute[0],people[0]->h->attribute[1],people[0]->h->level,people[0]->h->exp,people[0]->h->lp);
      if(std::getenv("SCRIPTS_DRAW")!=nullptr) {
        std::string r = host.evaluate(*mod,"pictureNow.map(i => JSON.stringify(i)).join('|')",k);
        for(size_t p=0; (p=r.find('|',p))!=std::string::npos;)
          r.replace(p,1,"\n    ");
        std::printf("  on the screen:\n    %s\n",r.c_str());
        }
      log();
      continue;
      }
    if(how=="new" || how=="load" || how=="level") {
      // another game or another world, then some frames of it
      bool k = false;
      host.evaluate(*mod,how=="level" ? "world.name = () => 'OLDWORLD.ZEN'; 0" : "sessionNow = {number: sessionNow.number+1, loaded: "+std::string(how=="load" ? "true" : "false")+"}; 0",k);
      for(int f=0; f<200; ++f)
        tick();
      std::printf("== %s\n",how.c_str());
      std::printf("  the hero: life %d of %d, level %d\n",people[0]->h->attribute[0],people[0]->h->attribute[1],people[0]->h->level);
      log();
      continue;
      }
    if(how=="tap" || how=="key" || how=="swipe") {
      // tap:X,Y and swipe:X,Y,Y2 of 8192, key:Escape
      double x = 0, y = 0, y2 = -1;
      std::sscanf(what.c_str(),"%lf,%lf,%lf",&x,&y,&y2);
      const auto touch = [&](double y, const char* phase) {
        host.emit("touch:pointer",[&](JSContext* ctx) {
          JSValue o = JS_NewObject(ctx);
          JS_SetPropertyStr(ctx,o,"x",JS_NewFloat64(ctx,x));
          JS_SetPropertyStr(ctx,o,"y",JS_NewFloat64(ctx,y));
          JS_SetPropertyStr(ctx,o,"phase",JS_NewString(ctx,phase));
          return o;
          });
        };
      if(how=="key")
        host.emit("key:down",[&](JSContext* ctx) { JSValue o = JS_NewObject(ctx); JS_SetPropertyStr(ctx,o,"key",JS_NewString(ctx,what.c_str())); return o; });
      else {
        touch(y,"down");
        if(how=="swipe")
          touch(y2,"move");
        touch(how=="swipe" ? y2 : y,"up");
        }
      std::printf("== %s\n",all.c_str());
      continue;
      }
    auto* s = vm->find_symbol_by_name(what);
    if(s==nullptr) {
      std::printf("== %s is not there\n",what.c_str());
      continue;
      }
    if(!vm->find_parameters_for_function(s).empty()) {
      std::printf("== %s needs arguments\n",what.c_str());
      continue;
      }
    std::printf("== %s\n",all.c_str());
    vm->global_other()->set_instance(nullptr);
    if(how=="call" || how=="talk") {
      vm->global_self()->set_instance(how=="call" ? people[0]->h : people.back()->h);
      if(how=="talk")
        vm->global_other()->set_instance(people[0]->h);
      const auto t = std::chrono::steady_clock::now();
      vm->unsafe_call(s);
      std::printf("  %.2f ms\n",std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t).count());
      } else {
      auto& p = make(*s);
      vm->global_self()->set_instance(p.h);
      if(how=="dead") {
        p.h->attribute[0] = 0;
        vm->call_function("ZS_DEAD");
        }
      std::printf("  life %d of %d, SELF is %s\n",p.h->attribute[0],p.h->attribute[1],who("SELF").c_str());
      }
    if(put)
      std::printf("  %d characters, %d of them are dead\n",int(people.size())-1,dead);
    std::printf("  the hero: level %d, experience %d, learning points %d\n",people[0]->h->level,people[0]->h->exp,people[0]->h->lp);
    log();
    }
  if(trace)
    for(auto& [n,c]:gaps)
      std::printf("no answer: %s %d\n",n.c_str(),c);
  return 0;
  }
