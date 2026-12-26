// The scripts of the plugins of Union: the bridge `parser` (common/scripting/game/game_parser.cpp), the module Union in QuickJS
// (mods/union/lib/compiler.js and autorun.js) and the machine of ZenKit. A DAT is made from nothing, the scripts of zParserExtender
// and a patch of Ninja go into it while it is "loaded", and the machine runs them.
//   parser_test <root of the repository>
#include "scripting/gameapi.h"
#include "scripting/modhost.h"

#include <zenkit/DaedalusScript.hh>
#include <zenkit/DaedalusVm.hh>
#include <zenkit/addon/daedalus.hh>

#include "scripting/scriptwatch.h"

#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>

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

void write(const fs::path& p, const std::string& text) {
  fs::create_directories(p.parent_path());
  std::ofstream(p,std::ios::binary) << text;
  }

std::string eval(ModHost& h, const std::string& code) {
  bool ok = false;
  auto s  = h.evaluate(*h.find("partest"),code,ok);
  if(!ok) {
    std::fprintf(stderr,"eval failed: %s\n  %s\n",code.c_str(),s.c_str());
    for(auto& l:h.lines())
      std::fprintf(stderr,"  [%s] %s\n",l.source.c_str(),l.text.c_str());
    }
  CHECK(ok);
  return s;
  }

zenkit::DaedalusScript emptyDat() {
  zenkit::DaedalusScript sc;
  zenkit::DaedalusScript::SymbolDef e;
  e.name  = "PRINTI";
  e.type  = zenkit::DaedalusDataType::FUNCTION;
  e.flags = zenkit::DaedalusSymbolFlag::CONST | zenkit::DaedalusSymbolFlag::EXTERNAL;
  e.count = 1;
  sc.add_symbol(e);
  zenkit::DaedalusScript::SymbolDef p;
  p.name  = "PRINTI.PAR0";
  p.type  = zenkit::DaedalusDataType::INT;
  p.count = 1;
  sc.add_symbol(p);
  return sc;
  }

}

/// scripts.watch: the values of the functions of the game for the mods and back (GameScript::bindExternal)
void watchValues() {
  using namespace Scripting;
  CHECK(std::get<int32_t>(toScriptValue(7))==7 && std::get<int32_t>(toScriptValue(true))==1 && std::get<float>(toScriptValue(1.5f))==1.5f);
  CHECK(std::get<std::string>(toScriptValue(std::string_view("ab")))=="ab");
  auto npc = std::make_shared<zenkit::INpc>();
  CHECK(std::get<std::shared_ptr<zenkit::DaedalusInstance>>(toScriptValue(npc)).get()==npc.get());
  struct Function {};                                      // what the mods are not given
  CHECK(std::holds_alternative<std::monostate>(toScriptValue(Function{})));
  CHECK(fromScriptValue<int>(ScriptValue(int32_t(3)),9)==3 && fromScriptValue<int>(ScriptValue(2.7f),9)==2 && fromScriptValue<int>(ScriptValue(std::string("x")),9)==9);
  CHECK(fromScriptValue<bool>(ScriptValue(int32_t(0)),true)==false && fromScriptValue<float>(ScriptValue(int32_t(4)),0.f)==4.f);
  CHECK(fromScriptValue<std::string>(ScriptValue(std::string("t")),"k")=="t" && fromScriptValue<std::string>(ScriptValue(int32_t(1)),"k")=="k");
  // a character: another one, none (null), or an item where a character is: the one before stays
  auto other = std::make_shared<zenkit::INpc>();
  using P = std::shared_ptr<zenkit::INpc>;
  CHECK(fromScriptValue<P>(ScriptValue(std::static_pointer_cast<zenkit::DaedalusInstance>(other)),npc)==other);
  CHECK(fromScriptValue<P>(ScriptValue(std::monostate()),npc)==nullptr);
  CHECK(fromScriptValue<P>(ScriptValue(std::static_pointer_cast<zenkit::DaedalusInstance>(std::make_shared<zenkit::IItem>())),npc)==npc);
  }

int main(int argc, char** argv) {
  watchValues();
  const fs::path repo = argc>1 ? fs::path(argv[1]) : fs::current_path();
  const fs::path root = fs::temp_directory_path()/"og-parser-test";
  std::error_code ec;
  fs::remove_all(root,ec);

  auto& host = ModHost::inst();
  host.setGame("G2");
  host.setEnabledByDefault(false);
  host.setDataDir(root/"data");
  host.addRoot(root/"mods");
  host.binder = [](JSContext* ctx, Mod&) { game::installParser(ctx); };
  host.unionGame = [] { ModHost::UnionGame g; g.engine = "G2A"; g.mod = "TESTMOD"; g.vdfs = {"Test.mod"}; return g; };

  // the scripts of the game itself and the plugins, as union.text gives them
  const fs::path dir = root/"mods"/"partest";
  write(dir/"manifest.json",R"({"id":"partest"})");
  fs::create_directories(dir/"lib");
  for(auto* f:{"compiler.js","autorun.js"})
    fs::copy_file(repo/"mods"/"union"/"lib"/f,dir/"lib"/f,fs::copy_options::overwrite_existing);
  write(dir/"index.js",R"JS(
    const { createAutorun } = require("./lib/autorun.js");
    const files = {
      "SYSTEM/AUTORUN/A_BASE.D": `
        class C_NPC { var int id; var string name; var int attribute[8]; };
        prototype Npc_Default(C_NPC) { attribute[0] = 10; name = "default"; };
        instance PC_Hero(Npc_Default) { name = "Held"; id = 1; };
        var C_NPC self;
        var int counter;
        var int inits;
        const string NAMES[2] = {"one", "zwei \u00e4"};
        func int Add(var int a, var int b) { return a + b; };
        func int Twice(var int x) { return Add(x, x); };
        func string Greet(var C_NPC slf) { return slf.name; };
        func void Init_Global() { counter = 100; };
        func int Counted() { var int c; c = counter; return c + 1; };`,
      "SYSTEM/AUTORUN/B_HOOK.D": `META { Parser = Game; MergeMode = 1; After = A_BASE.D; };
        func int Add(var int x, var int y) { PrintI(x); return Add_Old(x, y) * 10; };
        instance PC_Hero(C_NPC) { PC_Hero_Old(); name = "Pepe"; };
        func string Second() { return NAMES[1]; };`,
      "SYSTEM/AUTORUN/C_LOOP.D": `META { NativeWhile = 1; Namespace = Ext; After = A_BASE.D; };
        func int Sum(var int n) { var int i; var int s; while (i < n) { i += 1; if (i == 3) { continue; }; s += i; :Add(1, 1); }; return s; };
        var float g;
        func void SetG() { g = -2.5; };`,
      "SYSTEM/AUTORUN/D_BROKEN.D": "func int Broken() { return Nothing(); };",
      "NINJA/PATCH/CONTENT_G2.SRC": "Patch.d",
      "NINJA/PATCH/PATCH.D": "const int NINJA_VERSION = 0;\nfunc int Version() { return NINJA_VERSION; };\nfunc void Ninja_Patch_Init() { inits += 1; };"
    };
    const union = {
      scripts: () => Object.keys(files).filter(k => k.startsWith("SYSTEM/AUTORUN/")).map(k => ({ name: k.slice(15), where: "test", path: k })),
      ninja: () => [{ name: "PATCH", where: "Patch.vdf", path: "NINJA/PATCH" }],
      text: p => files[p] ?? null,
      setting: () => null
    };
    const a = createAutorun({ union, log: t => console.log(t) });
    globalThis.seen = null;
    // parser.table() is parser.symbols() in an Int32Array: the module takes it when it is there
    const sameTable = () => { const t = parser.table(), s = parser.symbols(); return t.data instanceof Int32Array && t.names.length === s.length &&
      s.every((x, i) => x[0] === t.names[i] && x.slice(1).every((v, k) => v === t.data[i * 6 + k])); };
    events.on("parser", e => { globalThis.seen = e; globalThis.same = sameTable(); a.onParser(e, parser); globalThis.results = a.results(); });
    globalThis.outside = () => { try { parser.symbols(); return "no error"; } catch (e) { return e.message; } };
  )JS");
  host.scan();
  CHECK(host.start(*host.find("partest")));

  // outside of the event the parser gives nothing
  CHECK(eval(host,"outside()").find("only in the handler")!=std::string::npos);

  auto sc = emptyDat();
  game::parserLoaded(sc,"GAME","GOTHIC.DAT");
  CHECK(eval(host,"seen.name + ' ' + seen.engine + ' ' + seen.mod + ' ' + seen.vdfs.join()")=="GAME G2A TESTMOD Test.mod");
  CHECK(eval(host,"same")=="true");
  std::printf("%s\n",eval(host,"results.map(r => r.name + ': ' + r.state + (r.detail ? ' (' + r.detail + ')' : '')).join('\\n')").c_str());
  CHECK(eval(host,"results.filter(r => r.state === 'compiled').length")=="4");
  CHECK(eval(host,"results.find(r => r.name === 'D_BROKEN.D').detail").find("D_BROKEN.D:1: 'NOTHING' is not known")!=std::string::npos);
  CHECK(sc.find_symbol_by_name("BROKEN")==nullptr);
  // the strings of the code are named as the original compiler names them, with the byte 0xFF
  bool generated = false;
  for(auto& s:sc.symbols())
    generated |= s.name().size()>1 && uint8_t(s.name()[0])==0xFF && s.is_generated();
  CHECK(generated);
  CHECK(sc.find_symbol_by_name("NAMES")->get_string(1)=="zwei \xE4");   // the text of the game, code page 1250

  zenkit::DaedalusVm vm(std::move(sc),zenkit::DaedalusVmExecutionFlag::ALLOW_NULL_INSTANCE_ACCESS);
  int printed = 0;
  vm.register_external("PRINTI",std::function<void(int)>([&](int v) { printed += v; }));
  vm.register_as_opaque("C_NPC");
  CHECK(vm.call_function<int>("TWICE",3)==60 && printed==3);
  {
    // the record of the calls (DaedalusVm::trace): the log of a talk that did not start tells the way of B_AssessTalk with it
    std::vector<std::string> calls;
    vm.trace = &calls;
    CHECK(vm.call_function<int>("TWICE",3)==60);
    vm.trace = nullptr;
    std::string t;
    for(auto& c:calls)
      t += (t.empty() || c.front()=='}' ? "" : " ") + c;
    if(t!="ADD{ PRINTI ADD_OLD{}=6}=60")
      std::fprintf(stderr,"the record of the calls: %s\n",t.c_str());
    CHECK(t=="ADD{ PRINTI ADD_OLD{}=6}=60");
    CHECK(vm.call_function<int>("TWICE",1)==20 && calls.size()==5);
  }
  CHECK(vm.call_function<int>("EXT:SUM",5)==1+2+4+5);
  vm.call_function("EXT:SETG");
  CHECK(vm.find_symbol_by_name("EXT:G")->get_float()==-2.5f);
  CHECK(vm.call_function<std::string>("SECOND")=="zwei \xE4");
  CHECK(vm.call_function<int>("VERSION")==2000);
  vm.call_function("INIT_GLOBAL");
  CHECK(vm.find_symbol_by_name("COUNTER")->get_int()==100 && vm.find_symbol_by_name("INITS")->get_int()==1);
  {
    // a variable that the scripts read is in the record with its value, a local one is not
    std::vector<std::string> calls;
    vm.trace = &calls;
    CHECK(vm.call_function<int>("COUNTED")==101);
    vm.trace = nullptr;
    CHECK(calls.size()==1 && calls[0]=="COUNTER=100");
    // a variable that the scripts set: "NAME:=value", also with += (the hook of Ninja adds 1 to INITS)
    calls.clear();
    vm.trace = &calls;
    vm.call_function("INIT_GLOBAL");
    vm.trace = nullptr;
    std::string t;
    for(auto& c:calls)
      t += (t.empty() ? "" : " ")+c;
    if(t.find("COUNTER:=100")==std::string::npos || t.find("NINJA_PATCH_INIT{ INITS:=2 }")==std::string::npos)
      std::fprintf(stderr,"the trace of INIT_GLOBAL: %s\n",t.c_str());
    CHECK(t.find("COUNTER:=100")!=std::string::npos && t.find("NINJA_PATCH_INIT{ INITS:=2 }")!=std::string::npos);
    vm.find_symbol_by_name("INITS")->set_int(1);
  }
  auto hero = vm.init_opaque_instance(vm.find_symbol_by_name("PC_HERO"));
  CHECK(vm.find_symbol_by_name("C_NPC.NAME")->get_string(0,hero.get())=="Pepe");
  CHECK(vm.find_symbol_by_name("C_NPC.ATTRIBUTE")->get_int(0,hero.get())==10);
  CHECK(vm.call_function<std::string>("GREET",hero)=="Pepe");

  // without a handler the DAT stays as it is
  host.stop(*host.find("partest"));
  auto plain = emptyDat();
  game::parserLoaded(plain,"GAME","GOTHIC.DAT");
  CHECK(plain.symbols().size()==2 && plain.code().empty());

  std::printf("parser_test: ok\n");
  return 0;
  }
