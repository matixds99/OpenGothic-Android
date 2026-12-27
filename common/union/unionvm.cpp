#include "unionvm.h"

#include <algorithm>
#include <chrono>
#include <cctype>
#include <cmath>
#include <cstdlib>

using namespace Union;

/// The header of a program of Windows. The files come from anywhere: every offset is checked.
struct Vm::Image {
  struct Section { uint32_t address, vsize, offset, size; bool code; bool write = false; };

  explicit Image(const std::string& f):file(f) {
    if(at<uint16_t>(0)!=0x5A4D)
      throw Fault("not a program of Windows");
    const uint32_t nt = at<uint32_t>(0x3C);
    if(at<uint32_t>(nt)!=0x4550 || at<uint16_t>(nt+4)!=0x014C || at<uint16_t>(nt+24)!=0x010B)
      throw Fault("not a program of 32-bit x86");
    const uint32_t count = at<uint16_t>(nt+6), opt = nt+24;
    isDll    = (at<uint16_t>(nt+22)&0x2000)!=0;
    entry    = at<uint32_t>(opt+16);
    base     = at<uint32_t>(opt+28);
    size     = at<uint32_t>(opt+56);
    headers  = std::min<uint32_t>(at<uint32_t>(opt+60),uint32_t(f.size()));
    if(size==0 || size>0x08000000 || headers>size)
      throw Fault("the image is damaged");
    const uint32_t dirs = std::min<uint32_t>(at<uint32_t>(opt+92),16);
    for(uint32_t i=0; i<dirs; ++i) {
      dir[i]     = at<uint32_t>(opt+96+i*8);
      dirSize[i] = at<uint32_t>(opt+100+i*8);
      }
    const uint32_t table = opt+at<uint16_t>(nt+20);
    for(uint32_t i=0; i<count; ++i) {
      const uint32_t h = table+i*40;
      Section s{at<uint32_t>(h+12),at<uint32_t>(h+8),at<uint32_t>(h+20),at<uint32_t>(h+16),(at<uint32_t>(h+36)&0x20)!=0,
                (at<uint32_t>(h+36)&0x80000000u)!=0};
      s.size = s.vsize==0 ? s.size : std::min(s.size,s.vsize);
      if(s.address>size || s.size>size-s.address || s.offset>f.size() || s.size>f.size()-s.offset)
        throw Fault("a section of the image is damaged");
      sections.push_back(s);
      }
    }

  template<class T>
  T at(uint64_t o) const {
    if(o+sizeof(T)>file.size())
      throw Fault("the file is too short");
    T v;
    std::memcpy(&v,file.data()+o,sizeof(T));
    return v;
    }

  const std::string&   file;
  std::vector<Section> sections;
  uint32_t             entry = 0, base = 0, size = 0, headers = 0;
  uint32_t             dir[16] = {}, dirSize[16] = {};
  bool                 isDll = false;
  };

static std::string upper(std::string s) {
  for(auto& c:s)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  return s;
  }

Vm::Vm():cpu(mem), heap(mem,HeapBegin,HeapSize) {
  mem.map(StackTop-StackSize,StackSize);
  mem.map(ReturnPad,16);
  mem.map(Teb,0x2000);
  mem.write<uint32_t>(Teb,0xFFFFFFFFu);                    // the end of the list of the exception handlers
  mem.write<uint32_t>(Teb+0x04,StackTop);
  mem.write<uint32_t>(Teb+0x08,StackTop-StackSize);
  mem.write<uint32_t>(Teb+0x18,Teb);
  mem.write<uint32_t>(Teb+0x2C,Teb+0x1000);                // the slots of thread_local, one for a module
  mem.write<uint32_t>(Teb+0x30,Teb+0x1800);
  cpu.fsBase   = Teb;
  cpu.s.r[X86Cpu::ESP] = StackTop-0x1000;
  cpu.onBranch = [this](ptr32_t from, ptr32_t to, bool call) {
    if(to-textBase>=textSize)
      return;
    if(!call && from-textBase<textSize)
      return;
    if(allowed.find(to)!=allowed.end())
      return;
    for(auto& r:ranges)
      if(r.first<=to && to<r.second)
        return;
    // a hook at the beginning of an allowed function goes on a few bytes after it
    for(uint32_t k=5; k<16 && !call; ++k)
      if(allowed.find(to-k)!=allowed.end()) {
        allowed[to] = true;
        return;
        }
    throw Fault("the function of the engine "+hex(to)+" is not answered (called at "+place(from)+")");
    };
  setupWindows();
  setupWindows2();
  setupWindows3();
  setupStreams();
  }

ptr32_t Vm::mapImage(const Image& pe, ptr32_t base) {
  mem.map(base,pe.size);
  mem.copyIn(base,pe.file.data(),pe.headers);
  for(auto& s:pe.sections)
    mem.copyIn(base+s.address,pe.file.data()+s.offset,s.size);
  return base;
  }

void Vm::relocate(const Image& pe, ptr32_t base) {
  const uint32_t delta = base-pe.base;
  if(delta==0)
    return;
  if(pe.dir[5]==0)
    throw Fault("the DLL cannot be moved to another address");
  uint32_t       at  = pe.dir[5];
  const uint32_t end = at+pe.dirSize[5];
  while(at+8<=end && at+8<=pe.size) {
    const uint32_t page = mem.read<uint32_t>(base+at), size = mem.read<uint32_t>(base+at+4);
    if(size<8 || size>end-at)
      break;
    for(uint32_t i=8; i+2<=size; i+=2) {
      const uint16_t e = mem.read<uint16_t>(base+at+i);
      const uint32_t a = page+(e&0xFFF);
      if((e>>12)==3 && a+4<=pe.size)
        mem.write<uint32_t>(base+a,mem.read<uint32_t>(base+a)+delta);
      }
    at += size;
    }
  }

const Vm::Module* Vm::findModule(const std::string& name) const {
  const auto n = upper(name);
  for(auto& m:modules)
    if(m->name==n || m->name==n+".DLL")
      return m.get();
  return nullptr;
  }

/// The DLLs that are not a part of Windows are the files of the player
const Vm::Module* Vm::needModule(const std::string& name) {
  const auto n = upper(name);
  if(auto* m = findModule(n))
    return m;
  if(n!="SHW32.DLL" && n!="ZVIEWEXTENDER.DLL" && n!="ZPARSEREXTENDER.DLL")
    return nullptr;
  std::string file;
  if(!library || !library(n,file))
    throw Fault("it needs "+n+", which is missing in the folder System");
  Plugin p;
  loadModule(n,file,p);
  return findModule(n);
  }

void Vm::readExports(const Image& pe, Module& m) {
  const uint32_t d = pe.dir[0];
  if(d==0)
    return;
  const ptr32_t  e     = m.base+d;
  const uint32_t first = mem.read<uint32_t>(e+16), count = mem.read<uint32_t>(e+20), names = mem.read<uint32_t>(e+24);
  const ptr32_t  funcs = m.base+mem.read<uint32_t>(e+28), nameAt = m.base+mem.read<uint32_t>(e+32), ordAt = m.base+mem.read<uint32_t>(e+36);
  if(count>65536 || names>65536)
    throw Fault("the exports are damaged");
  for(uint32_t i=0; i<count; ++i)
    if(const uint32_t a = mem.read<uint32_t>(funcs+i*4))
      m.exports["#"+std::to_string(first+i)] = m.base+a;
  for(uint32_t i=0; i<names; ++i) {
    const uint32_t o = mem.read<uint16_t>(ordAt+i*2);
    if(o<count)
      m.exports[mem.cstr(m.base+mem.read<uint32_t>(nameAt+i*4),4096)] = m.base+mem.read<uint32_t>(funcs+o*4);
    }
  }

/// "?name@scope@@3...": a variable (0..2 a static member, 3 a global one) and not a function
static bool isData(const std::string& name) {
  if(name.empty() || name[0]!='?' || name.compare(0,2,"??")==0)
    return false;
  const auto at = name.find("@@");
  return at!=std::string::npos && at+2<name.size() && name[at+2]>='0' && name[at+2]<='3';
  }

ptr32_t Vm::importOf(const std::string& dll, const std::string& name, bool fromExe) {
  // the program of the game needs Shw32.dll too (the memory), but its code does not run: nothing is loaded for it
  const bool        lazy = fromExe && upper(dll)=="SHW32.DLL";
  const std::string key  = (lazy ? "EXE:" : "")+upper(dll)+"!"+name;
  auto it = thunks.find(key);
  if(it!=thunks.end())
    return it->second;
  if(auto* m = lazy ? nullptr : needModule(dll)) {
    auto e = m->exports.find(name);
    if(e==m->exports.end())
      throw Fault("another version of "+m->name+" is needed, there is no "+name);
    return thunks[key] = e->second;
    }
  if(isData(name))
    return thunks[key] = heap.alloc(256);
  const ptr32_t a = nextThunk;
  nextThunk += 16;
  mem.map(a,16);
  mem.write<uint16_t>(a,0x0B0F);
  thunks[key] = a;
  if(lazy) {
    // the original code that runs (union.allow) takes the memory from the core, when a plugin has loaded it
    cpu.traps[a] = [this,name](X86Cpu& c) {
      const auto f = exportOf("SHW32.DLL",name);
      if(f==0) {
        // no plugin needs the core, but the texts of the engine take memory: shi_malloc, shi_calloc, shi_realloc, shi_free, shi_delete
        const char* own = name=="#258" ? "malloc" : name=="#265" ? "calloc" : name=="#257" ? "realloc" : name=="#259" || name=="#250" ? "free" : nullptr;
        const auto  w   = own==nullptr ? windows.end() : windows.find(own);
        if(w==windows.end())
          throw Fault("the function of Shw32.dll "+name+" is not loaded");
        const uint32_t r = w->second.fn(c);
        c.s.r[X86Cpu::EAX] = r;
        c.ret(w->second.bytes);
        return;
        }
      c.s.eip = f;
      };
    return a;
    }
  auto w = windows.find(name);
  if(w==windows.end())
    cpu.traps[a] = [key](X86Cpu&) { throw Fault("the function of Windows "+key+" is not supported"); };
  else
    cpu.traps[a] = [imp = w->second](X86Cpu& c) {
      const uint32_t r = imp.fn(c);
      c.s.r[X86Cpu::EAX] = r;
      c.ret(imp.bytes);
      };
  return a;
  }

void Vm::bindImports(const Image& pe, ptr32_t base) {
  if(pe.dir[1]==0)
    return;
  for(uint32_t d=base+pe.dir[1], n=0; n<256; d+=20, ++n) {
    const uint32_t names = mem.read<uint32_t>(d), nameAt = mem.read<uint32_t>(d+12), iat = mem.read<uint32_t>(d+16);
    if(nameAt==0 || iat==0)
      break;
    const std::string dll = mem.cstr(base+nameAt,260);
    for(uint32_t i=0; i<65536; ++i) {
      const uint32_t v = mem.read<uint32_t>(base+(names!=0 ? names : iat)+i*4);
      if(v==0)
        break;
      const std::string fn = (v&0x80000000u) ? "#"+std::to_string(v&0xFFFF) : mem.cstr(base+v+2,1024);
      mem.write<uint32_t>(base+iat+i*4,importOf(dll,fn,!pe.isDll));
      }
    }
  }

std::vector<uint8_t> Vm::textNow() const {
  std::vector<uint8_t> t(watchSize);
  if(watchSize!=0)
    mem.copyOut(t.data(),textBase,watchSize);
  return t;
  }

std::vector<Vm::Patch> Vm::changes(const std::vector<uint8_t>& before) const {
  std::vector<Patch> r;
  const auto now = textNow();
  for(uint32_t i=0; i<now.size(); ++i) {
    if(now[i]==before[i])
      continue;
    const ptr32_t a = textBase+i;
    // a byte that is the same by chance does not cut a patch in two
    if(!r.empty() && a-(r.back().address+r.back().size)<4)
      r.back().size = a-r.back().address+1;
    else
      r.push_back({a,1});
    }
  return r;
  }

void Vm::loadExe(const std::string& file) {
  if(hasExe())
    throw Fault("the program of the game is loaded already");
  const Image pe(file);
  // the image ends where the memory of Ikarus begins (SharedMemory::ImageEnd)
  if(pe.isDll || pe.base!=ExeBase || pe.size>SharedMemory::ImageEnd-ExeBase)
    throw Fault("not the program of Gothic");
  const Image::Section* text = nullptr;
  for(auto& s:pe.sections)
    if(s.code && text==nullptr)
      text = &s;
  if(text==nullptr || text->size==0)
    throw Fault("the program has no code");
  mapImage(pe,ExeBase);
  bindImports(pe,ExeBase);
  exeData.clear();
  for(auto& s:pe.sections)
    if(s.write && !s.code)
      exeData.emplace_back(ExeBase+s.address,ExeBase+s.address+std::max(s.vsize,s.size));
  textBase = ExeBase+text->address;
  // the code and the empty place after it, up to the end of the page: Union puts functions there
  textSize = (text->size+0xFFFu)&~0xFFFu;
  cpu.branchBase = textBase;
  cpu.branchSize = textSize;
  watchSize = textSize;
  // the constants after the code have the tables of the virtual functions, a plugin changes them too
  for(auto& x:pe.sections)
    if(!x.code && x.address>=text->address+text->size && x.address-(text->address+text->size)<0x10000 && x.size!=0) {
      watchSize = x.address+x.size-text->address;
      break;
      }
  original = textNow();
  }

/// The DLL and the DLLs that it needs, with their DllMain
ptr32_t Vm::loadModule(const std::string& name, const std::string& file, Plugin& p) {
  const auto n = upper(name);
  if(std::find(loading.begin(),loading.end(),n)!=loading.end())
    throw Fault(n+" needs itself");
  const Image pe(file);
  if(!pe.isDll)
    throw Fault("not a DLL");
  if(pe.size>DllEnd-nextDll)
    throw Fault("no place for the DLL");

  p.name  = name;
  p.size  = pe.size;
  p.base  = mapImage(pe,nextDll);
  p.entry = pe.entry==0 ? 0 : p.base+pe.entry;
  nextDll += (pe.size+0xFFFFu)&~0xFFFFu;

  loading.push_back(n);
  try {
    relocate(pe,p.base);
    bindImports(pe,p.base);
    if(pe.dir[9]!=0) {                                     // thread_local
      const ptr32_t  t     = p.base+pe.dir[9];
      const uint32_t begin = mem.read<uint32_t>(t), end = mem.read<uint32_t>(t+4), zero = mem.read<uint32_t>(t+16);
      const uint32_t slot  = ++tlsSlots;
      if(end<begin || end-begin>0x100000 || zero>0x100000 || slot>=256)
        throw Fault("the thread_local data are damaged");
      const ptr32_t block = heap.alloc(end-begin+zero+16);
      std::vector<uint8_t> b(end-begin);
      mem.copyOut(b.data(),begin,uint32_t(b.size()));
      mem.copyIn(block,b.data(),uint32_t(b.size()));
      mem.write<uint32_t>(Teb+0x1000+slot*4,block);
      mem.write<uint32_t>(mem.read<uint32_t>(t+8),slot);
      }
    // before DllMain: it may ask for itself
    auto m = std::make_unique<Module>();
    m->name = n;
    m->base = p.base;
    readExports(pe,*m);
    if(n=="SHW32.DLL") {
      // it writes a dynamic_cast for the types of the engine into the C library of the plugin: ours compares the names
      m->exports["?DefineCRTVersion@CUnion@UnionCore@@QAEXIIII@Z"] = importOf("HOST","DefineCRTVersion");
      const auto compare = m->exports.find("?Compare@CStringA@Common@@QBEIPBD@Z");
      searchInHost(p.base,p.size,compare==m->exports.end() ? 0 : compare->second);
      }
    modules.push_back(std::move(m));
    if(p.entry!=0 && call(p.entry,0,0,{p.base,1,0},LoadBudget)==0)
      throw Fault("its DllMain has refused to work");
    if(n=="SHW32.DLL") {
      // the core finds the engine by the checksum of the file of the exe: the host knows it
      if(const auto u = exportOf(n,"?Union@UnionCore@@3VCUnion@1@A"))
        mem.write<uint32_t>(u+8,engine);
      }
    }
  catch(const Fault& e) {
    loading.pop_back();
    modules.erase(std::remove_if(modules.begin(),modules.end(),[&](const std::unique_ptr<Module>& m) { return m->base==p.base; }),modules.end());
    // what is loaded for a plugin fails with its own name
    if(!loading.empty())
      throw Fault(n+": "+e.what());
    throw;
    }
  loading.pop_back();
  return p.base;
  }

const Vm::Plugin& Vm::load(const std::string& name, const std::string& file) {
  if(!hasExe())
    throw Fault("the program of the game is not loaded");
  for(auto& p:list)
    if(p.name==name)
      throw Fault("the plugin is loaded already");
  Plugin     p;
  const auto before = textNow();
  try {
    loadModule(name,file,p);
    }
  catch(const Fault&) {
    mem.copyIn(textBase,before.data(),watchSize);
    throw;
    }
  p.patches = changes(before);
  list.push_back(std::move(p));
  return list.back();
  }

ptr32_t Vm::exportOf(const std::string& module, const std::string& name) const {
  const Module* m = findModule(module);
  if(m==nullptr)
    return 0;
  auto e = m->exports.find(name);
  return e==m->exports.end() ? 0 : e->second;
  }

bool Vm::event(const std::string& plugin, uint32_t ev) {
  const Module* core = findModule("SHW32.DLL");
  auto          p    = std::find_if(list.begin(),list.end(),[&](const Plugin& x) { return x.name==plugin; });
  if(core==nullptr || p==list.end() || ev>=EventCount)
    return false;
  const auto apps = core->exports.find("?lstApps@CApplication@UnionCore@@2V?$CList@VCApplication@UnionCore@@@Common@@A");
  if(apps==core->exports.end())
    throw Fault("another version of Shw32.dll is needed");
  // a list of {application, next}, the application is a pointer to its functions
  std::vector<ptr32_t> fn;
  ptr32_t              node = mem.read<uint32_t>(apps->second+4);
  for(uint32_t i=0; node!=0 && i<4096; ++i, node = mem.read<uint32_t>(node+4)) {
    const ptr32_t app = mem.read<uint32_t>(node);
    if(app==0)
      continue;
    const ptr32_t table = mem.read<uint32_t>(app);
    // the empty functions are 0, the others tell whose they are
    for(uint32_t e=0; e<EventCount; ++e) {
      const ptr32_t f = mem.read<uint32_t>(table+e*4);
      if(f==0)
        continue;
      if(f-p->base<p->size && mem.read<uint32_t>(table+ev*4)!=0)
        fn.push_back(mem.read<uint32_t>(table+ev*4));
      break;
      }
    }
  const bool start  = ev<=Game_Init;
  const auto before = start ? textNow() : std::vector<uint8_t>();
  running = &*p;
  for(auto f:fn) {
    if(ev==Game_Entry)
      call(f,0,0,{},LoadBudget); else
      runParts(f,start ? LoadBudget : CallBudget);
    }
  running = nullptr;
  if(start && !fn.empty())
    for(auto& c:changes(before))
      p->patches.push_back(c);
  return !fn.empty();
  }

void Vm::define(ptr32_t address, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn) {
  if(!hasExe() || address-textBase>=textSize || textSize-(address-textBase)<7)
    throw Fault(hex(address)+" is not in the code of the game");
  static constexpr uint8_t code[7] = {0x0F,0x1F,0x44,0x00,0x00, 0x0F,0x0B};
  // the place of a function that a plugin has hooked already keeps the hook: only the new answer is taken
  if(cpu.traps.find(address+5)==cpu.traps.end()) {
    if(isPatched(address,sizeof(code)))
      throw Fault(hex(address)+" is changed by a plugin: the answers come before the plugins");
    mem.copyIn(address,code,sizeof(code));
    std::memcpy(original.data()+(address-textBase),code,sizeof(code));
    }
  allowed[address]   = true;
  allowed[address+5] = true;                               // the way back from a hook at the begin of the function
  cpu.traps[address+5] = [f = std::move(fn),bytes](X86Cpu& c) {
    const uint32_t r = f(c);
    c.s.r[X86Cpu::EAX] = r;
    c.ret(bytes);
    };
  }

/// An answer of the host may call the plugins again: the parts of the event outside of it wait
struct Unwatched {
  explicit Unwatched(X86Cpu& c):c(c),on(c.watched),end(c.partEnd),part(std::move(c.parts)) { c.watched = false; c.partEnd = 0; c.parts.clear(); }
  ~Unwatched() { c.watched = on; c.partEnd = end; c.parts = std::move(part); }
  X86Cpu&                   c;
  bool                      on;
  uint32_t                  end;
  std::vector<X86Cpu::Part> part;
  };

/// How many bytes of arguments a function takes from the stack: the RET before the padding (INT3) that Visual C++ writes behind a function
uint32_t Vm::argumentsOf(ptr32_t a) const {
  for(int i=0; i<4 && mem.isMapped(a,5) && mem.read<uint8_t>(a)==0xE9; ++i)
    a += 5+mem.read<uint32_t>(a+1);
  for(uint32_t i=0; i<0x40000 && mem.isMapped(a+i,4); ++i) {
    const auto c = mem.read<uint8_t>(a+i);
    if(c==0xC3 && mem.read<uint8_t>(a+i+1)==0xCC)
      return 0;
    if(c==0xC2 && mem.read<uint8_t>(a+i+2)==0 && mem.isMapped(a+i+3) && mem.read<uint8_t>(a+i+3)==0xCC && mem.read<uint8_t>(a+i+1)%4==0)
      return mem.read<uint8_t>(a+i+1);
    }
  return 0;
  }

/// The function of an event. When something inside of it fails, the machine goes back to the call of the first two levels that has led there, and
/// goes on behind it as if the function had given 0. When its caller fails too, that one is given up. An event with nothing to give up fails.
void Vm::runParts(ptr32_t function, uint64_t budget) {
  Unwatched    outer{cpu};
  const auto saved = cpu.s;
  const auto skip  = [this](const X86Cpu::Part& p) {
    std::memcpy(cpu.s.r,p.r,sizeof(p.r));
    cpu.s.r[X86Cpu::ESP] += argumentsOf(p.to);
    cpu.s.r[X86Cpu::EAX]  = 0;
    cpu.s.top = p.top;
    cpu.s.tag = p.tag;
    cpu.s.df  = false;
    cpu.s.eip = p.back;
    };
  cpu.onPart  = [this,skip](const X86Cpu::Part& p) {
    const auto i = failedAt.find(p.back);
    if(i==failedAt.end() || failed[i->second].count<MostFailures)
      return false;
    skip(p);
    return true;
    };
  cpu.push(ReturnPad);
  cpu.s.df    = false;
  cpu.s.eip   = function;
  cpu.watched = true;
  for(uint32_t tries=0;; ++tries) {
    try {
      cpu.run(ReturnPad,budget);
      break;
      }
    catch(const Fault& e) {
      std::string what = e.what();
      if(what.find(" [")==std::string::npos)
        what += " ["+place(cpu.s.eip)+callers()+"]";
      mem.write<uint32_t>(Teb,0xFFFFFFFFu);
      // a function of Windows or of the engine is not a part: how many arguments it takes is not known
      while(!cpu.parts.empty() && (running==nullptr || cpu.parts.back().to-running->base>=running->size))
        cpu.dropPart();
      if(cpu.parts.empty() || tries>=256 || what.find("wants to end the game")!=std::string::npos) {
        cpu.s = saved;
        throw Fault(what);
        }
      const auto p = cpu.parts.back();
      cpu.dropPart();
      auto [i,isNew] = failedAt.emplace(p.back,failed.size());
      if(isNew)
        failed.push_back({running->name,place(p.to),"",0});
      auto& f = failed[i->second];
      f.why   = what;
      // an endless loop costs a long time, once is enough
      f.count = what.find("too long")!=std::string::npos ? MostFailures : f.count+1;
      skip(p);
      }
    }
  cpu.s = saved;
  }

/// "ZNOFRIENDLYFIRE.DLL+0x1234" for the messages
std::string Vm::place(ptr32_t a) const {
  const Module* best = nullptr;
  for(auto& m:modules)
    if(m->base<=a && (best==nullptr || m->base>best->base))
      best = m.get();
  if(a<DllBegin || a>=nextDll || best==nullptr)
    return hex(a);
  return best->name+"+"+hex(a-best->base);
  }

/// who has called the function that runs now, the last three by their frames (ebp): " < A.DLL+0x10 < A.DLL+0x20"
std::string Vm::callers() const {
  std::string ret;
  ptr32_t     at = cpu.s.r[X86Cpu::EBP];
  // a call of a function that is not there: who has called is still on the top of the stack
  if(!mem.isMapped(cpu.s.eip) && mem.isMapped(cpu.s.r[X86Cpu::ESP],4))
    ret += " < "+place(mem.read<uint32_t>(cpu.s.r[X86Cpu::ESP]));
  // in the program of the game (its functions have no frames): the call of a plugin is among the first words of the stack, the frames
  // would show only the one that has called that plugin
  else if(cpu.s.eip<DllBegin) {
    const ptr32_t esp = cpu.s.r[X86Cpu::ESP];
    for(uint32_t i=0; i<12 && mem.isMapped(esp+i*4,4); ++i) {
      const auto w = mem.read<uint32_t>(esp+i*4);
      if(w>=DllBegin && w<nextDll) {
        ret += " < "+place(w)+" (on the stack)";
        break;
        }
      }
    }
  for(int i=0; i<Callers; ++i) {
    if(at<StackTop-StackSize || at>StackTop-8 || at%4!=0)
      break;
    const auto from = mem.read<uint32_t>(at+4), next = mem.read<uint32_t>(at);
    if(from==ReturnPad || from<0x10000)
      break;
    ret += " < "+place(from);
    if(next<=at)
      break;
    at = next;
    }
  return ret;
  }

/// The core makes a list of all addresses in the code of the exe and looks through it, or through all bytes, for every hook that
/// a plugin places. That is a long time in an interpreter: the host goes to the next place of these loops that matters, where
/// the code of the core goes on. `compareText`: CStringA::Compare(char const*), 0 without it. The loops are found by their bytes: they are the same in the versions of the core, but not at the same
/// place (1.0m has them 0x1500 further). A version with other loops works as it is, only slower.
void Vm::searchInHost(ptr32_t core, uint32_t size, ptr32_t compareText) {
  using C = X86Cpu;
  std::vector<uint8_t> all(std::min<uint32_t>(size,0x100000));      // the code is at the begin
  if(all.empty() || !mem.isMapped(core,uint32_t(all.size())))
    return;
  mem.copyOut(all.data(),core,uint32_t(all.size()));
  uint32_t found = 0, wanted = 0;
  // The begin of a loop becomes a trap, `length` is the first instruction. The function does what it did. `skip`: bytes before the loop
  const auto loop = [&](uint32_t skip, std::initializer_list<uint8_t> code, uint32_t length, std::function<void(C&)> fn) {
    ++wanted;
    const auto first = std::search(all.begin(),all.end(),code.begin(),code.end());
    if(first==all.end() || std::search(first+1,all.end(),code.begin(),code.end())!=all.end())
      return;
    ++found;
    const uint32_t at = uint32_t(first-all.begin())+skip;
    std::vector<uint8_t> trap(length,0x90);
    trap[0] = 0x0F;
    trap[1] = 0x0B;
    mem.copyIn(core+at,trap.data(),length);
    cpu.traps[core+at] = [f = std::move(fn),next = core+at+length](C& c) { f(c); c.s.eip = next; };
    };

  // all bytes: mov eax,[ebp-4]; mov esi,[ebp+0xC]; add eax,edx; ... cmp eax,[esi]; jne
  loop(0,{0x8B,0x45,0xFC, 0x8B,0x75,0x0C, 0x03,0xC2, 0x89,0x45,0xF8, 0x8B,0x00, 0x3B,0x06, 0x75,0x7F},6,[this](C& c) {
    const ptr32_t  ebp   = c.s.r[C::EBP];
    const ptr32_t  image = mem.read<uint32_t>(ebp-4);
    const uint32_t end   = mem.read<uint32_t>(ebp-0xC);
    const uint32_t value = mem.read<uint32_t>(mem.read<uint32_t>(ebp+0xC));
    uint32_t       at    = c.s.r[C::EDX];
    std::vector<uint8_t> part(0x10000+3);
    while(at+1<end) {
      const uint32_t n = std::min<uint32_t>(end-1-at,0x10000);
      mem.copyOut(part.data(),image+at,n+3);
      uint32_t i = 0;
      for(uint32_t v; i<n; ++i) {
        std::memcpy(&v,part.data()+i,4);
        if(v==value)
          break;
        }
      at += i;
      if(i<n)
        break;
      }
    c.s.r[C::EDX] = at;
    mem.write<uint32_t>(ebp+8,at);
    c.s.r[C::EAX] = image;
    c.s.r[C::ESI] = mem.read<uint32_t>(ebp+0xC);
    });

  // the lists of the addresses: mov edx,[ecx+list]; mov edx,[edx]; mov edx,[edx+eax*4]; add edx,[ebp-8]; ...
  for(const uint8_t list:{uint8_t(0x44),uint8_t(0x2C)})
    loop(0,{0x8B,0x51,list, 0x8B,0x12, 0x8B,0x14,0x82, 0x03,0x55,0xF8, 0x8B,0x5D,0x0C, 0x8B,0x3A},3,[this,list](C& c) {
      const ptr32_t  ebp   = c.s.r[C::EBP];
      const ptr32_t  base  = mem.read<uint32_t>(ebp-8);
      const uint32_t value = mem.read<uint32_t>(mem.read<uint32_t>(ebp+0xC));
      const ptr32_t  items = mem.read<uint32_t>(c.s.r[C::ECX]+list);
      const ptr32_t  first = mem.read<uint32_t>(items);
      uint32_t       i     = c.s.r[C::EAX];
      while(i+1<c.s.r[C::ESI] && mem.read<uint32_t>(mem.read<uint32_t>(first+i*4)+base)!=value)
        ++i;
      c.s.r[C::EAX] = i;
      mem.write<uint32_t>(ebp-4,i);
      c.s.r[C::EDX] = items;
      });

  // the list of the calls: mov esi,[ecx+0x38]; mov esi,[esi]; mov ebx,[esi+edx*4]; add ebx,[ebp-8]; ...
  loop(0,{0x8B,0x71,0x38, 0x8B,0x36, 0x8B,0x1C,0x96, 0x03,0x5D,0xF8, 0x8B,0x75,0x0C, 0x8B,0x36, 0x2B,0xF3},3,[this](C& c) {
    const ptr32_t  ebp   = c.s.r[C::EBP];
    const ptr32_t  base  = mem.read<uint32_t>(ebp-8);
    const uint32_t value = mem.read<uint32_t>(mem.read<uint32_t>(ebp+0xC));
    const ptr32_t  items = mem.read<uint32_t>(c.s.r[C::ECX]+0x38);
    const ptr32_t  first = mem.read<uint32_t>(items);
    uint32_t       i     = c.s.r[C::EDX];
    for(; i+1<c.s.r[C::EAX]; ++i) {
      const ptr32_t from = mem.read<uint32_t>(first+i*4)+base;
      if(mem.read<uint32_t>(from)==value-from-4)
        break;
      }
    c.s.r[C::EDX] = i;
    mem.write<uint32_t>(ebp-4,i);
    c.s.r[C::ESI] = items;
    });

  // a text in a table of texts: shl edi,5; lea ebx,[ebx]; mov eax,[eax]; mov ecx,[ebp+8]; add eax,edi; push ecx; mov ecx,eax; call CompareI
  loop(9,{0xC1,0xE7,0x05, 0x8D,0x9B,0,0,0,0, 0x8B,0x00, 0x8B,0x4D,0x08, 0x03,0xC7, 0x51, 0x8B,0xC8, 0xE8},2,[this](C& c) {
    const ptr32_t  table = c.s.r[C::EAX];
    const ptr32_t  first = mem.read<uint32_t>(table);
    const uint32_t count = mem.read<uint32_t>(table+4);
    const uint32_t size  = mem.read<uint32_t>(mem.read<uint32_t>(c.s.r[C::EBP]+8)+0xC);
    while(c.s.r[C::ESI]+1<count && mem.read<uint32_t>(first+c.s.r[C::EDI]+0xC)!=size) {
      ++c.s.r[C::ESI];
      c.s.r[C::EDI] += 0x20;
      }
    c.s.r[C::EAX] = first;
    });

  // the making of the lists, all but the last byte: mov edi,[ebp-0x18]; mov al,[ebx]; cmp al,0x90; je
  loop(0,{0x8B,0x7D,0xE8, 0x8A,0x03, 0x3C,0x90, 0x0F,0x84,0xC1,0,0,0, 0x3C,0xFF, 0x75,0x55},3,[this](C& c) {
    const ptr32_t  ebp   = c.s.r[C::EBP];
    const ptr32_t  self  = mem.read<uint32_t>(ebp-0x10);
    const uint32_t one   = mem.read<uint32_t>(ebp-0x18), two = mem.read<uint32_t>(ebp+8);   // the address -> the operand after it
    uint32_t       left  = mem.read<uint32_t>(ebp-0x14);
    ptr32_t        at    = c.s.r[C::EBX];
    std::vector<uint8_t>  part(0x10000);
    std::vector<uint32_t> data, calls;                     // the operands that are addresses, and the ones of the calls and jumps
    while(left>1) {
      const uint32_t n = std::min<uint32_t>(left-1,uint32_t(part.size()));
      mem.copyOut(part.data(),at,n);
      for(uint32_t i=0; i<n; ++i) {
        const uint8_t b = part[i];
        if(b==0xFF || b==0x8B)
          data.push_back(two+at+i);
        else if(b==0xA1 || b==0x68 || (b>=0xB8 && b<=0xBF))
          data.push_back(one+at+i);
        else if(b==0xE8 || b==0xE9)
          calls.push_back(one+at+i);
        }
      at   += n;
      left -= n;
      }
    addTo(mem.read<uint32_t>(self+0x2C),data);
    addTo(mem.read<uint32_t>(self+0x38),calls);
    c.s.r[C::EBX] = at;
    mem.write<uint32_t>(ebp-0x14,left);
    c.s.r[C::EDI] = one;
    });
  // CStringA::Compare(char const*), the whole function: 1 when the texts are the same. A plugin with its texts in a table asks it for each of
  // them (New Balance: 1400 texts, a million times at the start). push ebp; ... call strcmp
  ++wanted;
  static constexpr uint8_t compare[] = {0x55, 0x8B,0xEC, 0x8B,0x41,0x0C, 0x8B,0x55,0x08, 0x85,0xC0, 0x75,0x12, 0x80,0x3A,0x00, 0x75,0x09, 0xB8,1,0,0,0, 0x5D, 0xC2,4,0,
                                        0x85,0xC0, 0x74,0x1B, 0x85,0xD2, 0x74,0x17, 0x8B,0x49,0x08, 0x52, 0x51, 0xFF,0x15};
  const uint32_t cmp = compareText-core;
  if(cmp<all.size() && all.size()-cmp>=sizeof(compare) && std::equal(std::begin(compare),std::end(compare),all.begin()+cmp)) {
    ++found;
    const uint8_t trap[3] = {0x0F,0x0B,0x90};
    mem.copyIn(core+cmp,trap,sizeof(trap));
    cpu.traps[core+cmp] = [this](C& c) {
      ptr32_t&       esp  = c.s.r[C::ESP];
      const ptr32_t  back = mem.read<uint32_t>(esp), text = mem.read<uint32_t>(esp+4);
      const uint32_t size = mem.read<uint32_t>(c.s.r[C::ECX]+0xC);
      uint32_t       same = 0;
      if(text!=0) {
        same = 1;
        const ptr32_t own = size!=0 ? mem.read<uint32_t>(c.s.r[C::ECX]+8) : 0;
        for(uint32_t i=0; ; ++i) {
          const uint8_t x = own!=0 ? mem.read<uint8_t>(own+i) : 0, y = mem.read<uint8_t>(text+i);
          if(x!=y)
            same = 0;
          if(x!=y || x==0)
            break;
          }
        }
      c.s.r[C::EAX] = same;
      c.s.eip       = back;
      esp += 8;
      };
    }

  // A class of letters of a std::regex: a call for each of the 256 letters. mov eax,[ebp+0xC]; push eax; push esi;
  // mov ecx,ebx; call isctype; test al,al; je; cmp [edi+0x18],0; the one of wchar_t looks the same and calls another isctype
  ++wanted;
  static constexpr uint8_t letters[] = {0x8B,0x45,0x0C, 0x50, 0x56, 0x8B,0xCB, 0xE8};
  static constexpr uint8_t oneByte[] = {0x0F,0xB6,0x4D,0x08, 0x8B,0x56,0x04, 0x8B,0x42,0x10, 0x66,0x85,0x3C,0x48};
  static constexpr uint8_t tail[]    = {0x81,0xFE,0x00,0x01,0x00,0x00, 0x7C,0x9E};
  for(auto i=all.begin(); (i=std::search(i,all.end(),std::begin(letters),std::end(letters)))!=all.end(); ++i) {
    const uint32_t at = uint32_t(i-all.begin());
    if(at+0x62>all.size() || !std::equal(std::begin(tail),std::end(tail),i+0x5A))
      continue;
    int32_t to = 0;
    std::memcpy(&to,&*(i+8),4);
    const uint32_t isctype = at+12+uint32_t(to);
    if(isctype>all.size()-0x90 || !std::equal(std::begin(oneByte),std::end(oneByte),all.begin()+isctype+0x75))
      continue;
    ++found;
    const uint8_t trap[3] = {0x0F,0x0B,0x90};
    mem.copyIn(core+at,trap,sizeof(trap));
    cpu.traps[core+at] = [this,next=core+at](C& c) {
      const uint32_t mask  = mem.read<uint16_t>(c.s.r[C::EBP]+0xC);
      const ptr32_t  facet = mem.read<uint32_t>(c.s.r[C::EBX]+4), bits = mem.read<uint32_t>(c.s.r[C::EDI]+0x18);
      const bool     word  = mask==0xFFFF;                // the words: letters, digits and _
      c.s.r[C::EAX] = mask;
      c.s.eip       = next+3;
      if(facet==0 || c.s.r[C::ESI]>=256)                  // the code itself makes the facet and the memory of the bits
        return;
      const ptr32_t table = mem.read<uint32_t>(facet+0x10);
      for(uint32_t& i=c.s.r[C::ESI]; i<256; ++i) {
        if((mem.read<uint16_t>(table+i*2)&(word ? 0x107u : mask))==0 && !(word && i=='_'))
          continue;
        if(bits==0)
          return;
        mem.write<uint8_t>(bits+i/8,uint8_t(mem.read<uint8_t>(bits+i/8)|(1u<<(i&7))));
        }
      c.s.eip = next+0x62;
      };
    break;
    }

  if(found!=wanted && log)
    log("Shw32.dll of an unknown version: "+std::to_string(found)+" of "+std::to_string(wanted)+" of its loops are known, the plugins start slower");
  }

/// Values at the end of an array of the core: {items, count, place for, bytes, bytes of the place, growth}
void Vm::addTo(ptr32_t array, const std::vector<uint32_t>& values) {
  const ptr32_t  items = mem.read<uint32_t>(array);
  const uint32_t count = mem.read<uint32_t>(array+4), place = mem.read<uint32_t>(array+8);
  const uint32_t size  = count+uint32_t(values.size());
  if(values.empty())
    return;
  if(count>HeapSize/8 || size>HeapSize/8)
    throw Fault("an array of the core is damaged");
  ptr32_t to = items;
  if(size>place) {
    const uint32_t more = size+size/8;
    to = heap.alloc(more*4);
    if(to==0)
      throw Fault("no memory for the plugins");
    std::vector<uint32_t> old(count);
    if(count!=0)
      mem.copyOut(old.data(),items,count*4);
    if(count!=0)
      mem.copyIn(to,old.data(),count*4);
    heap.free(items);
    mem.write<uint32_t>(array,     to);
    mem.write<uint32_t>(array+8,   more);
    mem.write<uint32_t>(array+0x10,more*4);
    }
  mem.copyIn(to+count*4,values.data(),uint32_t(values.size())*4);
  mem.write<uint32_t>(array+4,  size);
  mem.write<uint32_t>(array+0xC,size*4);
  }

uint32_t Vm::call(ptr32_t address, uint32_t ecx, uint32_t edx, const std::vector<uint32_t>& args, uint64_t budget) {
  Unwatched  outer{cpu};
  const auto saved = cpu.s;
  try {
    for(size_t i=args.size(); i>0; --i)
      cpu.push(args[i-1]);
    cpu.push(ReturnPad);
    cpu.s.r[X86Cpu::ECX] = ecx;
    cpu.s.r[X86Cpu::EDX] = edx;
    cpu.s.df  = false;
    cpu.s.eip = address;
    cpu.run(ReturnPad,budget);
    }
  catch(const Fault& e) {
    std::string what = e.what();
    if(what.find(" [")==std::string::npos)
      what += " ["+place(cpu.s.eip)+callers()+"]";
    cpu.s = saved;
    mem.write<uint32_t>(Teb,0xFFFFFFFFu);
    throw Fault(what);
    }
  const uint32_t r = cpu.s.r[X86Cpu::EAX];
  cpu.s = saved;
  return r;
  }

void Vm::run(ptr32_t start, ptr32_t stop, uint32_t (&regs)[8]) {
  Unwatched  outer{cpu};
  const auto saved = cpu.s;
  const uint32_t esp = cpu.s.r[X86Cpu::ESP];
  std::memcpy(cpu.s.r,regs,sizeof(regs));
  if(regs[X86Cpu::ESP]==0)
    cpu.s.r[X86Cpu::ESP] = (esp-0x1000)&~15u;              // the variables of the function of the engine
  cpu.s.df  = false;
  cpu.s.eip = start;
  try {
    cpu.run(stop,CallBudget);
    }
  catch(const Fault& e) {
    std::string what = e.what();
    if(what.find(" [")==std::string::npos)
      what += " ["+place(cpu.s.eip)+callers()+"]";
    cpu.s = saved;
    mem.write<uint32_t>(Teb,0xFFFFFFFFu);
    throw Fault(what);
    }
  std::memcpy(regs,cpu.s.r,sizeof(regs));
  cpu.s = saved;
  }

bool Vm::isExeData(ptr32_t address, uint32_t size) const {
  for(auto& [b,e]:exeData)
    if(b<=address && uint64_t(address)+size<=e)
      return true;
  return false;
  }

bool Vm::isPatched(ptr32_t address, uint32_t size) const {
  for(uint32_t i=0; i<size; ++i)
    if(address+i-textBase<watchSize && mem.read<uint8_t>(address+i)!=original[address+i-textBase])
      return true;
  return false;
  }

// --- Windows

void Vm::bind(const char* name, uint32_t bytes, std::function<uint32_t(X86Cpu&)> fn) {
  windows[name] = {bytes,std::move(fn)};
  }

std::string Vm::format(ptr32_t fmt, ptr32_t args, bool wideText) const {
  const std::string f = wideText ? wstr(fmt) : mem.cstr(fmt);
  std::string       r;
  for(size_t i=0; i<f.size(); ++i) {
    if(f[i]!='%') { r += f[i]; continue; }
    if(++i<f.size() && f[i]=='%') { r += '%'; continue; }
    std::string spec = "%";
    for(; i<f.size() && (std::strchr("+- #0.",f[i])!=nullptr || std::isdigit(static_cast<unsigned char>(f[i])) || f[i]=='*'); ++i) {
      if(f[i]=='*') { spec += std::to_string(mem.read<int32_t>(args)); args += 4; }
      else          spec += f[i];
      }
    if(spec.size()>16)
      throw Fault("a wrong format of a text");
    bool wide = false;
    for(; i<f.size() && std::strchr("hlLIwzjt",f[i])!=nullptr; ++i) {
      if(f[i]=='I' && f.compare(i,3,"I64")==0) { wide = true; i += 2; }
      if(f[i]=='l' && f.compare(i,2,"ll")==0)  { wide = true; i += 1; }
      }
    if(i>=f.size())
      break;
    // a width of a million would be a text of a million letters
    if(std::atoi(spec.c_str()+std::min(spec.size(),spec.find_first_of("123456789")))>4096)
      throw Fault("a wrong format of a text");
    char b[4608];
    const char c = f[i];
    if(std::strchr("diuxXoc",c)!=nullptr) {
      long long v = 0;
      if(wide)                    { v = mem.read<int64_t>(args); args += 8; }
      else if(c=='d' || c=='i')   { v = mem.read<int32_t>(args); args += 4; }
      else                        { v = mem.read<uint32_t>(args); args += 4; }
      if(c=='c') { r += char(v); continue; }
      std::snprintf(b,sizeof(b),(spec+"ll"+c).c_str(),v);
      }
    else if(std::strchr("fFeEgG",c)!=nullptr) {
      const double v = mem.read<double>(args); args += 8;
      std::snprintf(b,sizeof(b),(spec+c).c_str(),v);
      }
    else if(c=='s') {
      const ptr32_t p = mem.read<uint32_t>(args); args += 4;
      const std::string s = p==0 ? "(null)" : wideText ? wstr(p,4096) : mem.cstr(p,4096);
      std::snprintf(b,sizeof(b),(spec+"s").c_str(),s.c_str());
      }
    else if(c=='p') {
      std::snprintf(b,sizeof(b),"%08X",mem.read<uint32_t>(args)); args += 4;
      }
    else
      throw Fault(std::string("the format %")+c+" is not supported");
    r += b;
    }
  return r;
  }

void Vm::setupWindows() {
  using C = X86Cpu;
  const auto ms = [this] {
    if(clock)
      return clock();
    return uint64_t(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now().time_since_epoch()).count());
    };
  const auto constant = [](uint32_t v) { return [v](C&) { return v; }; };
  const auto stop     = [](const char* what) { return [what](C&) -> uint32_t { throw Fault(what); }; };
  const auto copyText = [this](ptr32_t dst, uint32_t size, const std::string& s) -> uint32_t {
    if(size==0 || dst==0)
      return 0;
    const uint32_t n = std::min<uint32_t>(uint32_t(s.size()),size-1);
    mem.copyIn(dst,s.data(),n);
    mem.write<uint8_t>(dst+n,0);
    return n;
    };
  const auto move = [this](C& c) -> uint32_t {
    std::vector<uint8_t> b(std::min<uint32_t>(c.arg(2),HeapSize));
    mem.copyOut(b.data(),c.arg(1),uint32_t(b.size()));
    mem.copyIn (c.arg(0),b.data(),uint32_t(b.size()));
    return c.arg(0);
    };

  // KERNEL32: stdcall
  bind("VirtualProtect",16,[this](C& c) -> uint32_t {
    if(!mem.isMapped(c.arg(0),std::max<uint32_t>(c.arg(1),1)))
      return 0;
    if(c.arg(3)!=0)
      mem.write<uint32_t>(c.arg(3),0x20);
    return 1;
    });
  bind("FlushInstructionCache",12,constant(1));
  bind("GetCurrentProcess",     0,constant(0xFFFFFFFFu));
  bind("GetCurrentThread",      0,constant(0xFFFFFFFEu));
  bind("GetCurrentProcessId",   0,constant(4));
  bind("GetCurrentThreadId",    0,constant(8));
  bind("IsDebuggerPresent",     0,constant(0));
  bind("IsProcessorFeaturePresent",4,[](C& c) -> uint32_t { return c.arg(0)==10 ? 1 : 0; });
  bind("GetModuleHandleA",4,[this](C& c) -> uint32_t {
    if(c.arg(0)==0)
      return ExeBase;
    const auto n = upper(mem.cstr(c.arg(0),260));
    if(n=="KERNEL32" || n=="KERNEL32.DLL")
      return KernelHandle;
    if(auto* m = findModule(n))
      return m->base;
    return 0;                                              // no other plugin: it does not look for a conflict with it
    });
  bind("GetProcAddress",8,[this](C& c) -> uint32_t {
    if(c.arg(1)<0x10000)
      return 0;
    const auto n = mem.cstr(c.arg(1),260);
    for(auto& m:modules) {
      if(m->base!=c.arg(0))
        continue;
      auto e = m->exports.find(n);
      return e==m->exports.end() ? 0 : e->second;
      }
    return windows.find(n)==windows.end() ? 0 : importOf("KERNEL32.DLL",n);
    });
  bind("LoadLibraryA",4,constant(0));
  bind("GetModuleFileNameA",12,[copyText](C& c) { return copyText(c.arg(1),c.arg(2),"C:\\Gothic\\System\\Gothic2.exe"); });
  bind("GetPrivateProfileIntA",16,[](C& c) { return c.arg(2); });
  bind("GetPrivateProfileStringA",24,[this,copyText](C& c) { return copyText(c.arg(3),c.arg(4),c.arg(2)==0 ? "" : mem.cstr(c.arg(2),4096)); });
  bind("WritePrivateProfileStringA",16,constant(1));
  bind("QueryPerformanceCounter",  4,[this,ms](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0),ms()*1000); return 1; });
  bind("QueryPerformanceFrequency",4,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0),1000000); return 1; });
  bind("GetSystemTimeAsFileTime",4,[this,ms](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0),ms()*10000+116444736000000000ull); return 0; });
  bind("GetTickCount",0,[ms](C&) { return uint32_t(ms()); });
  bind("GetTickCount64",0,[ms](C& c) { c.s.r[C::EDX] = uint32_t(ms()>>32); return uint32_t(ms()); });
  bind("timeGetTime",0,[ms](C&) { return uint32_t(ms()); });
  bind("InitializeSListHead",4,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0),0); return 0; });
  bind("SetUnhandledExceptionFilter",4,constant(0));
  bind("UnhandledExceptionFilter",4,stop("an exception of the plugin"));
  bind("TerminateProcess",8,stop("the plugin wants to end the game"));
  bind("DisableThreadLibraryCalls",4,constant(1));

  // USER32, SHLWAPI: stdcall
  bind("ClipCursor",4,constant(1));
  // the mouse of Windows: a plugin (the windows of New Balance) shows it while its window is open, `while(ShowCursor(1)<0);`, and hides
  // it, `while(ShowCursor(0)>=0);`. The count is the one of Windows, -1 at the start (the game has hidden it). GetCursorInfo tells it
  bind("ShowCursor",4,[this](C& c) -> uint32_t {
    cursorCount = std::clamp(cursorCount + (c.arg(0)!=0 ? 1 : -1),-64,64);
    return uint32_t(cursorCount);
    });
  // the window of the game is in the front: New Balance shows the mouse of Windows when another window is (GetForegroundWindow 0, or a
  // title that is not the one of the game), the controls of the game were gone then
  bind("GetForegroundWindow",0,constant(GameWindow));
  bind("GetCursorInfo",4,[this](C& c) -> uint32_t {
    const uint32_t info[5] = {20u, cursorCount>=0 ? 1u : 0u, cursorCount>=0 ? 0x10003u : 0u, cursorX, cursorY};   // CURSOR_SHOWING, IDC_ARROW
    mem.copyIn(c.arg(0),info,sizeof(info));
    return 1;
    });
  bind("ShowWindow",8,constant(0));
  bind("GetClientRect",8,[this](C& c) -> uint32_t {
    const uint32_t r[4] = {0,0,1280,720};
    mem.copyIn(c.arg(1),r,sizeof(r));
    return 1;
    });
  bind("PathRemoveFileSpecA",4,[this](C& c) -> uint32_t {
    const auto s = mem.cstr(c.arg(0),260);
    const auto p = s.find_last_of("\\/");
    if(p==std::string::npos)
      return 0;
    mem.write<uint8_t>(c.arg(0)+uint32_t(p),0);
    return 1;
    });

  // the C library: cdecl
  bind("malloc",0,[this](C& c) { return heap.alloc(c.arg(0)); });
  bind("calloc",0,[this](C& c) -> uint32_t { const uint64_t n = uint64_t(c.arg(0))*c.arg(1); return n>HeapSize ? 0 : heap.alloc(uint32_t(n)); });
  bind("realloc",0,[this](C& c) -> uint32_t {
    const uint32_t a = heap.alloc(c.arg(1)), n = std::min(heap.sizeOf(c.arg(0)),c.arg(1));
    if(a==0)
      return 0;
    std::vector<uint8_t> b(n);
    mem.copyOut(b.data(),c.arg(0),n);
    mem.copyIn(a,b.data(),n);
    heap.free(c.arg(0));
    return a;
    });
  bind("_aligned_malloc",0,[this](C& c) -> uint32_t { const uint32_t a = c.arg(1); return a==0 || (a&(a-1))!=0 || a>65536 ? 0 : heap.alloc(c.arg(0),a); });
  for(auto* n:{"free","_aligned_free"})
    bind(n,0,[this](C& c) -> uint32_t { heap.free(c.arg(0)); return 0; });
  bind("_callnewh",0,constant(0));
  bind("memcpy", 0,move);
  bind("memmove",0,move);
  bind("memset", 0,[this](C& c) -> uint32_t {
    const std::vector<uint8_t> b(std::min<uint32_t>(c.arg(2),HeapSize),uint8_t(c.arg(1)));
    mem.copyIn(c.arg(0),b.data(),uint32_t(b.size()));
    return c.arg(0);
    });
  bind("memchr",0,[this](C& c) -> uint32_t {
    for(uint32_t i=0; i<c.arg(2); ++i)
      if(mem.read<uint8_t>(c.arg(0)+i)==uint8_t(c.arg(1)))
        return c.arg(0)+i;
    return 0;
    });
  bind("strlen",0,[this](C& c) { return uint32_t(mem.cstr(c.arg(0)).size()); });
  bind("strcmp",0,[this](C& c) { return uint32_t(mem.cstr(c.arg(0)).compare(mem.cstr(c.arg(1)))); });
  bind("_stricmp",0,[this](C& c) { return uint32_t(upper(mem.cstr(c.arg(0))).compare(upper(mem.cstr(c.arg(1))))); });
  bind("strcat_s",0,[this](C& c) -> uint32_t {
    const auto a = mem.cstr(c.arg(0)), b = mem.cstr(c.arg(2));
    if(a.size()+b.size()+1>c.arg(1))
      return 34;                                           // ERANGE
    mem.copyIn(c.arg(0)+uint32_t(a.size()),b.c_str(),uint32_t(b.size()+1));
    return 0;
    });
  bind("atoi",0,[this](C& c) { return uint32_t(std::strtol(mem.cstr(c.arg(0),64).c_str(),nullptr,10)); });
  bind("atof",0,[this](C& c) -> uint32_t { c.fpush(std::atof(mem.cstr(c.arg(0),64).c_str())); return 0; });
  bind("ceil", 0,[this](C& c) -> uint32_t { c.fpush(std::ceil (mem.read<double>(c.s.r[C::ESP]+4))); return 0; });
  bind("floor",0,[this](C& c) -> uint32_t { c.fpush(std::floor(mem.read<double>(c.s.r[C::ESP]+4))); return 0; });
  // (options of 64 bits, buffer, size, format, locale, args)
  bind("__stdio_common_vsprintf_s",0,[this](C& c) -> uint32_t {
    const auto s = format(c.arg(4),c.arg(6));
    if(s.size()+1>c.arg(3))
      return uint32_t(-1);
    mem.copyIn(c.arg(2),s.c_str(),uint32_t(s.size()+1));
    return uint32_t(s.size());
    });

  // the start of a DLL
  bind("_initterm",0,[this](C& c) -> uint32_t {
    for(ptr32_t a=c.arg(0), e=c.arg(1); a<e; a+=4)
      if(const auto f = mem.read<uint32_t>(a))
        call(f,0,0,{},LoadBudget);
    return 0;
    });
  bind("_initterm_e",0,[this](C& c) -> uint32_t {
    for(ptr32_t a=c.arg(0), e=c.arg(1); a<e; a+=4)
      if(const auto f = mem.read<uint32_t>(a))
        if(const auto r = call(f,0,0,{},LoadBudget))
          return r;
    return 0;
    });
  for(auto* n:{"_configure_narrow_argv","_initialize_narrow_environment","_initialize_onexit_table","_register_onexit_function",
               "_execute_onexit_table","_crt_atexit","_cexit","__std_type_info_destroy_list"})
    bind(n,0,constant(0));
  bind("__std_exception_copy",0,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(1),mem.read<uint64_t>(c.arg(0))); return 0; });
  bind("__std_exception_destroy",0,constant(0));
  bind("_CxxThrowException",8,stop("an exception of C++ of the plugin"));
  bind("terminate",0,stop("the plugin has stopped itself"));
  bind("quick_exit",0,stop("the plugin wants to end the game"));
  bind("_invalid_parameter_noinfo_noreturn",0,stop("the plugin has given a wrong parameter"));
  bind("?_Xlength_error@std@@YAXPBD@Z",0,stop("the plugin has made a too long text"));
  bind("?_Xout_of_range@std@@YAXPBD@Z",0,stop("the plugin is out of the range of a container"));
  }
