// Runs real plugins of Union, each one alone, in a pretended world: how far does it come? For the work on mods/union.
//   union_run <root of the repository> <Gothic2.exe | GothicMod.exe> <plugin.dll>...      (Shw32.dll is next to the program)
// A plugin is always run as a DLL here, also one that the mod makes itself. UNION_FRAMES=100 changes the number of the frames.
#include "scripting/modhost.h"

#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <map>
#include <set>

namespace fs = std::filesystem;
using namespace Scripting;

static std::string slurp(const fs::path& p) {
  std::ifstream f(p,std::ios::binary);
  return {std::istreambuf_iterator<char>(f),{}};
  }

int main(int argc, char** argv) {
  if(argc<4) {
    std::fprintf(stderr,"union_run <repository> <Gothic2.exe> <plugin.dll>...\n");
    return 1;
    }
  const fs::path repo = argv[1], program = argv[2], root = fs::temp_directory_path()/"og-union-run";
  std::error_code ec;
  fs::remove_all(root,ec);
  fs::create_directories(root/"mods");
  fs::copy(repo/"mods"/"union",root/"mods"/"union",fs::copy_options::recursive);

  const std::string exe = slurp(program), core = slurp(program.parent_path()/"Shw32.dll"), world = slurp(repo/"tests"/"mods"/"unionworld.js");
  const char*       n   = std::getenv("UNION_FRAMES");
  const int         frames = n==nullptr ? 30 : std::atoi(n);
  std::string       name, file;

  auto& host = ModHost::inst();
  host.setGame(program.filename()=="GothicMod.exe" ? "G1" : "G2");
  host.addRoot(root/"mods");
  host.setDataDir(root/"data");
  host.unionExe     = [&](std::string& f) { f = exe; return !f.empty(); };
  host.unionPlugins = [&] { return std::vector<ModHost::UnionFile>{{name,"test"}}; };
  host.unionFile    = [](const std::string&, std::string&) { return false; };
  host.unionExists  = [](const std::vector<std::string>& p) { return p.size()==2 && p[1].starts_with("AB_") ? 1 : 0; };
  std::map<uint32_t,uint32_t> variables;
  host.unionValue   = [&](uint32_t s, uint32_t at, uint32_t& v, bool write) {
    auto& x = variables[s*64+at];
    if(write) x = v; else v = x;
    return true;
    };
  host.unionRead    = [&](const std::string& n, std::string& f) {
    if(n=="SHW32.DLL")
      f = core;
    else if(n==name)
      f = file;
    else
      for(int i=3; i<argc; ++i)                         // a library of another plugin
        if(fs::path(argv[i]).filename()==n)
          f = slurp(argv[i]);
    return !f.empty();
    };
  host.binder = [&](JSContext* ctx, Mod&) {
    JSValue v = JS_Eval(ctx,world.c_str(),world.size(),"unionworld",JS_EVAL_TYPE_GLOBAL);
    if(JS_IsException(v))
      std::fprintf(stderr,"unionworld.js is wrong\n");
    JS_FreeValue(ctx,v);
    };
  host.scan();
  auto* mod = host.find("union");
  int   bad = 0;
  for(int i=3; i<argc; ++i) {
    // another name: the mod does not know it, so it is not replaced
    name = "X_"+fs::path(argv[i]).filename().string();
    file = slurp(argv[i]);
    host.clearLog();
    if(mod==nullptr || !host.reset(*mod))
      std::printf("the mod does not start\n");
    for(int k=0; k<frames; ++k)
      host.emit("tick",[](JSContext* ctx) { JSValue o = JS_NewObject(ctx); JS_SetPropertyStr(ctx,o,"dt",JS_NewInt32(ctx,16)); return o; });
    bool ok = true;
    const auto evaluate = [&](const char* code) { bool k = false; return host.evaluate(*mod,code,k); };
    std::set<std::string> seen;
    std::printf("== %s\n",name.c_str()+2);
    for(auto& l:host.lines())
      if((l.level!=ModHost::LogLine::Info || l.text.find("started in")==std::string::npos) && l.text.rfind("st",0)!=0 && l.text.rfind("Fast",0)!=0 &&
         l.text.find("asked for the world")==std::string::npos && l.text.find("started in")==std::string::npos && seen.insert(l.text).second) {
        std::printf("  %s\n",l.text.substr(0,400).c_str());
        ok = ok && l.level==ModHost::LogLine::Info && l.text.find("failed")==std::string::npos;
        }
    if(std::getenv("UNION_LOADING")!=nullptr) {
      // a new game: the scripts work with the characters in the thread of the loading, before there is a world. What they have written stays
      const auto run = [&](const char* code) { std::string r; std::thread([&] { r = evaluate(code); }).join(); return r; };
      host.reset(*mod);
      evaluate("world.name = () => ''; player.valid = false; 0");
      const auto tick = [&] { host.emit("tick",[](JSContext* ctx) { JSValue o = JS_NewObject(ctx); JS_SetPropertyStr(ctx,o,"dt",JS_NewInt32(ctx,16)); return o; }); };
      tick();
      std::printf("  loading: %s\n",run("const T0 = Date.now(); globalThis.crowd = Array.from({length: 1500}, (_, i) => someone(100 + i)); let wrong = 0;"
        "for (const c of crowd) { answers.RX_SETNPCVAR.fn(c, 3, c.id); if (answers.RX_GETNPCVAR.fn(c, 3) !== c.id) ++wrong; } `${wrong} wrong of 1500, ${Date.now() - T0} ms`").c_str());
      evaluate("player.valid = true; world.name = () => 'NEW.ZEN'; crowd[7].valid = false; 0");
      tick(); tick();
      std::printf("  in the world: %s wrong\n",evaluate("crowd.filter(c => c.valid && answers.RX_GETNPCVAR.fn(c, 3) !== c.id).length").c_str());
      for(auto& l:host.lines())
        if(l.level!=ModHost::LogLine::Info && seen.insert(l.text).second)
          std::printf("  %s\n",l.text.substr(0,300).c_str());
      }
    if(std::getenv("UNION_CALLS")!=nullptr) {
      const size_t before = host.lines().size();
      std::string  r      = evaluate("callScripts()");
      for(size_t p=0; (p=r.find("\\n",p))!=std::string::npos;)
        r.replace(p,2,"\n");
      std::printf("-- its functions of the scripts\n%s\n",r.c_str());
      if(evaluate("'RX_CALLONDEAD' in answers")=="true")
        std::printf("-- somebody is dead\n%s\n",evaluate("callForDead(['RX_CALLONDEAD','EXT_REMOVEFROMSLOT','RX_CALLONDEAD','RX_SAVEPARSERVARS','RX_RESTOREPARSERVARS'])").c_str());
      if(const char* t = std::getenv("UNION_TIME"))
        std::printf("time: %s\n",evaluate(("timeOf('"+std::string(t)+"',500)+(()=>{const t=Date.now();for(let i=0;i<2000;++i)union.pull();const a=Date.now();for(let i=0;i<2000;++i)union.push();const b=Date.now();for(let i=0;i<2000;++i)scripts.instance(1000);return ` pull ${(a-t)/2000} push ${(b-a)/2000} inst ${(Date.now()-b)/2000}`;})()").c_str()).c_str());
      for(size_t k=before; k<host.lines().size(); ++k)
        std::printf("  %s\n",host.lines()[k].text.substr(0,300).c_str());
      }
    std::printf("  draws %s things\n",evaluate("String(pictureNow.length)").c_str());
    bad += ok ? 0 : 1;
    }
  // The original code of the program on the objects of the mod: does it find in them what the game says? (Gothic2.exe)
  if(host.gameName()=="G2") {
    const char* code = R"js((() => {
      const at = union.alloc(16), hero = union.u32(0xAB2684), world = union.u32(union.u32(0xAB0884) + 8), out = [];
      const check = (what, a, b) => out.push(`${JSON.stringify(a) === JSON.stringify(b) ? "ok" : "WRONG"} ${what}: ${JSON.stringify(a)}` + (JSON.stringify(a) === JSON.stringify(b) ? "" : ` is not ${JSON.stringify(b)}`));
      union.call(0x52DC90, hero, at);
      check("zCVob::GetPositionWorld", [0, 4, 8].map(i => union.f32(at + i)), [player.x, player.y, player.z]);
      const head = union.u32(world + 0x6284 + 8), other = union.u32(union.u32(head + 8) + 4);
      check("the list of the characters", [union.u32(head + 4) === hero, union.i32(other + 0x1B8), union.i32(other + 0x230)], [true, others[0].health, others[0].guild]);
      check("oCNpc::GetGuild, original code", union.call(0x730750, other), others[0].guild);
      check("oCNpc::GetFocusNpc", union.call(0x732BF0, hero) === other, true);
      const name = union.alloc(32), text = union.alloc(32); union.str(text, "ITMI_GOLD"); union.call(0x4010C0, name, text);
      const gold = union.call(0x749200, hero, name, 100);
      check("oCNpc::IsInInv", [gold !== 0, gold && union.i32(gold + 0x32C), union.call(0x749200, hero, name, 1000)], [true, purses[0].ITMI_GOLD, 0]);
      check("oCItem::HasFlag", [union.call(0x7126D0, gold, 1 << 21) & 1, union.call(0x7126D0, gold, 1 << 14) & 1], [1, 0]);
      check("zCObject::CheckInheritance", [union.call(0x476E30, 0, 0x9A34D8, 0xAB1E20), union.call(0x476E30, 0, 0xAB1168, 0xAB1E20)], [1, 0]);
      union.call(0x72FFF0, hero, 0, 42);
      check("oCNpc::SetAttribute", player.health, 42);
      union.call(0x749640, hero, name, 20);
      check("oCNpc::RemoveFromInv", purses[0].ITMI_GOLD, 100);
      return out.join("\n  ");
      })())js";
    name = "X_"+fs::path(argv[3]).filename().string();
    file = slurp(argv[3]);
    host.reset(*mod);
    for(int k=0; k<3; ++k)
      host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
    bool k = false;
    std::string r = host.evaluate(*mod,code,k);
    for(size_t p=0; (p=r.find("\\n",p))!=std::string::npos;)
      r.replace(p,2,"\n");
    std::printf("== the original code on our objects\n  %s\n",r.c_str());
    }
  std::printf("%d of %d without an error\n",argc-3-bad,argc-3);
  return 0;
  }
