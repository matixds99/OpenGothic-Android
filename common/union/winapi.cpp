#include "unionvm.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdlib>
#include <ctime>
#include <random>

#include "typenames.h"

using namespace Union;

/// More of Windows and of the C library: what Shw32.dll (the core of Union 1.0) and the plugins that have the C library
/// inside of them ask for. A text of 16 bits is taken as Latin-1: the plugins write only messages with it.

using C = X86Cpu;

namespace {

std::string upper(std::string s) {
  for(auto& c:s)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  return s;
  }

uint32_t sign(int v) { return v<0 ? uint32_t(-1) : v>0 ? 1u : 0u; }

int compareI(const std::string& a, const std::string& b, size_t n = std::string::npos) {
  return upper(a.substr(0,n)).compare(upper(b.substr(0,n)));
  }

std::string number(uint64_t v, uint32_t base, bool negative) {
  if(base<2 || base>36)
    base = 10;
  std::string s;
  do {
    s += "0123456789abcdefghijklmnopqrstuvwxyz"[v%base];
    v /= base;
    } while(v!=0);
  if(negative)
    s += '-';
  std::reverse(s.begin(),s.end());
  return s;
  }

double arg64(const C& c, uint32_t i) { return c.mem.read<double>(c.s.r[C::ESP]+4+i*4); }

}

std::string Vm::wstr(ptr32_t a, uint32_t limit) const {
  std::string s;
  for(; s.size()<limit; a+=2) {
    const uint16_t c = mem.read<uint16_t>(a);
    if(c==0)
      break;
    s += c<256 ? char(c) : '?';
    }
  return s;
  }

void Vm::writeWide(ptr32_t dst, const std::string& s) {
  for(size_t i=0; i<=s.size(); ++i)
    mem.write<uint16_t>(dst+uint32_t(i*2),i<s.size() ? uint8_t(s[i]) : 0);
  }

/// dynamic_cast by the tables of Visual C++: the vtable has the "complete object locator" before it
ptr32_t Vm::dynamicCast(ptr32_t object, int32_t delta, ptr32_t target) const {
  if(object==0)
    return 0;
  const ptr32_t  vtable = mem.read<uint32_t>(object+uint32_t(delta));
  const ptr32_t  col    = mem.read<uint32_t>(vtable-4);
  const ptr32_t  whole  = object+uint32_t(delta)-mem.read<uint32_t>(col+4);
  const ptr32_t  tree   = mem.read<uint32_t>(col+16);
  const uint32_t count  = mem.read<uint32_t>(tree+8);
  const ptr32_t  bases  = mem.read<uint32_t>(tree+12);
  const auto     name   = mem.cstr(target+8,1024);
  for(uint32_t i=0; i<count && i<256; ++i) {
    const ptr32_t b = mem.read<uint32_t>(bases+i*4);
    if(mem.cstr(mem.read<uint32_t>(b)+8,1024)!=name)
      continue;
    ptr32_t       r     = whole+mem.read<uint32_t>(b+8);
    const int32_t vbase = mem.read<int32_t>(b+12);
    if(vbase!=-1) {
      const ptr32_t t = whole+uint32_t(vbase);
      r += uint32_t(vbase)+mem.read<uint32_t>(mem.read<uint32_t>(t)+mem.read<uint32_t>(b+16));
      }
    return r;
    }
  return 0;
  }

uint32_t Vm::openFile(const std::string& path, bool write) {
  lastError = 2;                                           // there is no such file
  if(files.size()>=256)
    return 0;
  File f;
  if(write)
    f.sink = true;
  else {
    // the plugins see the folder of the game as C:\Gothic
    std::string p = path;
    std::replace(p.begin(),p.end(),'/','\\');
    static const std::string root = "C:\\GOTHIC\\";
    if(upper(p.substr(0,root.size()))==root)
      p = p.substr(root.size());
    while(p.starts_with(".\\"))
      p.erase(0,2);
    // a program of Gothic runs in the folder System (kindOf): "AB_Translation.lbr" is System\\AB_Translation.lbr
    if(p.empty() || p.find("..")!=std::string::npos || p.find(':')!=std::string::npos || p[0]=='\\' || !readFile ||
       (!readFile(p,f.data) && !readFile("System\\"+p,f.data))) {
      // a modification only looks whether its archives are there; what is in them is not given, they are too large
      const auto end = upper(p.size()<4 ? p : p.substr(p.size()-4));
      const bool there = kindOf(path)==1;
      if(there && end!=".VDF" && end!=".MOD" && log && notGiven.insert(upper(p)).second)
        log("a plugin reads "+p+", which the game does not give to the plugins");
      if((end!=".VDF" && end!=".MOD") || !there)
        return 0;
      }
    }
  lastError = 0;
  nextFile += 4;
  // a FILE* may be looked at, so it is an address
  const ptr32_t h = heap.alloc(64);
  files[h] = std::move(f);
  return h;
  }

void Vm::setupWindows2() {
  const auto constant = [](uint32_t v) { return [v](C&) { return v; }; };
  const auto stop     = [](const char* what) { return [what](C&) -> uint32_t { throw Fault(what); }; };
  // the same number for many functions: {name, bytes of the arguments}
  struct Fn { const char* name; uint32_t bytes; };
  const auto many = [&](uint32_t value, std::initializer_list<Fn> fn) {
    for(auto& f:fn)
      bind(f.name,f.bytes,constant(value));
    };
  const auto text = [this](ptr32_t dst, uint32_t size, const std::string& s, bool wide) -> uint32_t {
    if(dst==0 || size==0)
      return uint32_t(s.size()+1);
    const auto t = s.substr(0,size-1);
    if(wide)
      writeWide(dst,t);
    else
      mem.copyIn(dst,t.c_str(),uint32_t(t.size()+1));
    return uint32_t(t.size());
    };

  // --- KERNEL32: one thread, no other process
  many(0,{{"EnterCriticalSection",4},{"LeaveCriticalSection",4},{"DeleteCriticalSection",4},{"InitializeCriticalSection",4},
          {"Sleep",4},{"RtlUnwind",16},{"OutputDebugStringA",4},{"OutputDebugStringW",4},{"FreeEnvironmentStringsA",4},
          {"InterlockedFlushSList",4},{"InterlockedPushEntrySList",8},{"WaitForSingleObject",8},{"WaitForSingleObjectEx",12},
          {"GetConsoleWindow",0},{"AllocConsole",0},{"AttachConsole",4},{"FreeConsole",0},{"SetConsoleTitleW",4},{"SetConsoleTextAttribute",8},
          {"GetConsoleMode",8},{"GetConsoleCP",0},{"GetConsoleOutputCP",0},{"GetThreadPriority",4},
          {"OpenProcess",12},{"CreateProcessA",40},{"WinExec",8},{"FindResourceA",12},{"FindResourceW",12},{"LoadResource",8},{"LockResource",4},{"SizeofResource",8},
          {"CreateToolhelp32Snapshot",8},{"Module32First",8},{"Module32Next",8},{"LoadLibraryW",4},{"FreeResource",4},
          {"FindNextFileA",8},{"FindNextFileW",8},{"FormatMessageA",28},{"GetThreadContext",8},{"SetThreadContext",8},
          {"IsBadReadPtr",8},{"GetTimeZoneInformation",4},{"HeapSetInformation",16}});
  many(1,{{"InitializeCriticalSectionAndSpinCount",8},{"InitializeCriticalSectionEx",12},{"FindClose",4},{"SetEvent",4},{"ResetEvent",4},
          {"ReleaseMutex",4},{"ReleaseSemaphore",12},{"SetThreadPriority",8},{"ResumeThread",4},{"SuspendThread",4},{"TerminateThread",8},
          {"FreeLibrary",4},{"FlushFileBuffers",4},{"SetStdHandle",8},{"SetHandleCount",4},{"FreeEnvironmentStringsW",4},{"SetEnvironmentVariableW",8},
          {"CreateDirectoryA",8},{"CreateDirectoryW",8},{"DeleteFileA",4},{"MoveFileA",8},{"CopyFileA",12},{"RemoveDirectoryA",4},{"SetFileAttributesA",8},
          {"SetEndOfFile",4},{"IsValidCodePage",4},{"IsValidLocale",8},{"VerifyVersionInfoW",16}});
  many(0xFFFFFFFFu,{{"GetStdHandle",4},{"FindFirstFileA",8},{"FindFirstFileExW",24}});
  many(0x409,{{"GetUserDefaultLCID",0},{"GetSystemDefaultLangID",0}});
  many(1250,{{"GetACP",0},{"GetOEMCP",0}});
  bind("GetVersion",0,constant(0x1DB10106));               // Windows 7
  bind("VerSetConditionMask",16,[](C& c) -> uint32_t { c.s.r[C::EDX] = c.arg(1); return c.arg(0)|1; });
  for(auto* n:{"ExitProcess","ExitThread"})
    bind(n,4,stop("the plugin wants to end the game"));
  bind("RaiseException",16,stop("an exception of the plugin"));
  for(Fn f:{Fn{"CreateEventW",16},{"CreateMutexA",12},{"CreateSemaphoreA",16},{"CreateThread",24}})
    bind(f.name,f.bytes,[this](C&) { return nextHandle += 4; });       // a thread is never run
  bind("CloseHandle",4,[this](C& c) -> uint32_t { if(files.erase(c.arg(0))!=0) heap.free(c.arg(0)); return 1; });

  bind("GetLastError",0,[this](C&) { return lastError; });
  bind("SetLastError",4,[this](C& c) -> uint32_t { lastError = c.arg(0); return 0; });
  for(auto* n:{"EncodePointer","DecodePointer"})
    bind(n,4,[](C& c) { return c.arg(0); });
  const auto interlocked = [this](const char* name, uint32_t bytes, std::function<uint32_t(uint32_t,C&)> next, bool old) {
    bind(name,bytes,[this,next = std::move(next),old](C& c) {
      const uint32_t a = mem.read<uint32_t>(c.arg(0)), b = next(a,c);
      mem.write<uint32_t>(c.arg(0),b);
      return old ? a : b;
      });
    };
  interlocked("InterlockedIncrement",      4,[](uint32_t v, C&)   { return v+1; },false);
  interlocked("InterlockedDecrement",      4,[](uint32_t v, C&)   { return v-1; },false);
  interlocked("InterlockedExchange",       8,[](uint32_t, C& c)   { return c.arg(1); },true);
  interlocked("InterlockedExchangeAdd",    8,[](uint32_t v, C& c) { return v+c.arg(1); },true);
  interlocked("InterlockedCompareExchange",12,[](uint32_t v, C& c) { return v==c.arg(2) ? c.arg(1) : v; },true);

  // Fls: the same, for fibers. The function that a plugin gives for the end of a thread is not needed
  bind("TlsAlloc",0,[this](C&) { tls.resize(++tlsNext); return tlsNext-1; });
  bind("FlsAlloc",4,[this](C&) { tls.resize(++tlsNext); return tlsNext-1; });
  for(auto* n:{"TlsFree","FlsFree"})
    bind(n,4,constant(1));
  for(auto* n:{"TlsGetValue","FlsGetValue"}) bind(n,4,[this](C& c) -> uint32_t { lastError = 0; return c.arg(0)<tls.size() ? tls[c.arg(0)] : 0; });
  for(auto* n:{"TlsSetValue","FlsSetValue"}) bind(n,8,[this](C& c) -> uint32_t { if(c.arg(0)>=tls.size()) return 0; tls[c.arg(0)] = c.arg(1); return 1; });

  // the memory
  many(0x20000,{{"GetProcessHeap",0},{"HeapCreate",12}});
  bind("HeapDestroy",4,constant(1));
  bind("HeapAlloc",12,[this](C& c) { return heap.alloc(c.arg(2)); });
  bind("HeapFree", 12,[this](C& c) -> uint32_t { heap.free(c.arg(2)); return 1; });
  bind("HeapSize", 12,[this](C& c) { return heap.sizeOf(c.arg(2)); });
  const auto grow = [this](ptr32_t old, uint32_t size) -> uint32_t {
    const uint32_t a = heap.alloc(size), n = std::min(heap.sizeOf(old),size);
    if(a==0)
      return 0;
    std::vector<uint8_t> b(n);
    mem.copyOut(b.data(),old,n);
    mem.copyIn(a,b.data(),n);
    heap.free(old);
    return a;
    };
  bind("HeapReAlloc",16,[grow](C& c) { return grow(c.arg(2),c.arg(3)); });
  for(auto* n:{"GlobalAlloc","LocalAlloc"})
    bind(n,8,[this](C& c) { return heap.alloc(c.arg(1)); });
  bind("LocalFree",4,[this](C& c) -> uint32_t { heap.free(c.arg(0)); return 0; });
  bind("GlobalLock",4,[](C& c) { return c.arg(0); });
  bind("GlobalUnlock",4,constant(1));
  bind("VirtualAlloc",16,[this](C& c) -> uint32_t {
    if(const ptr32_t a = c.arg(0)) {                       // a commit of what was reserved, or a wish for an address
      const uint32_t size = (std::max<uint32_t>(c.arg(1),1)+0xFFFu)&~0xFFFu;
      if(mem.isMapped(a,size))
        return a;
      // The hooks of the core look for a place near the code: below the program is one. Without it they would try every address
      // of 2 GB for every hook
      if((a&0xFFFFu)!=0 || a<0x10000 || a>=ExeBase || size>ExeBase-a)
        return 0;
      for(ptr32_t p=a; p<a+size; p+=0x1000)
        if(mem.isMapped(p))
          return 0;
      mem.map(a,size);
      return a;
      }
    return heap.alloc((c.arg(1)+0xFFFu)&~0xFFFu,0x10000);
    });
  bind("VirtualFree",12,[this](C& c) -> uint32_t { if((c.arg(2)&0x8000)!=0) heap.free(c.arg(0)); return 1; });
  bind("VirtualQuery",12,[this](C& c) -> uint32_t {
    if(c.arg(2)<28)
      return 0;
    const ptr32_t a    = c.arg(0)&~0xFFFu;
    // 0: free, that is only the memory below the program; 1: reserved, everything else that is not there; 2: it is there
    const auto    kind = [this](ptr32_t p) { return mem.isMapped(p) ? 2 : p>=0x10000 && p<ExeBase ? 0 : 1; };
    const int     k    = kind(a);
    ptr32_t       e    = a+0x1000;
    while(e!=0 && e-a<0x01000000 && kind(e)==k)
      e += 0x1000;
    const uint32_t state = k==2 ? 0x1000u : k==1 ? 0x2000u : 0x10000u;
    const uint32_t info[7] = {a,k!=0 ? a : 0,k!=0 ? 0x40u : 0,e-a,state,k==2 ? 0x40u : k==1 ? 0u : 1u,k!=0 ? 0x20000u : 0};
    mem.copyIn(c.arg(1),info,sizeof(info));
    return 28;
    });

  // about the computer
  bind("GetSystemInfo",4,[this](C& c) -> uint32_t {
    const uint32_t i[9] = {0,0x1000,0x10000,0x7FFEFFFF,1,1,586,0x10000,6};
    mem.copyIn(c.arg(0),i,sizeof(i));
    return 0;
    });
  for(auto* n:{"GetStartupInfoA","GetStartupInfoW"})
    bind(n,4,[this](C& c) -> uint32_t { const std::vector<uint8_t> z(68,0); mem.copyIn(c.arg(0),z.data(),68); mem.write<uint32_t>(c.arg(0),68); return 0; });
  const auto once = [this](const std::string& s, bool wide) {
    return [this,s,wide,at = ptr32_t(0)](C&) mutable {
      if(at==0) {
        at = heap.alloc(uint32_t(s.size()+2)*2);
        if(wide) writeWide(at,s); else mem.copyIn(at,s.c_str(),uint32_t(s.size()+1));
        }
      return at;
      };
    };
  static const char* exe = "C:\\Gothic\\System\\Gothic2.exe";
  bind("GetCommandLineA",0,once(exe,false));
  bind("GetCommandLineW",0,once(exe,true));
  bind("GetEnvironmentStringsW",0,once("",true));
  bind("GetEnvironmentStrings", 0,once("",false));
  bind("GetModuleFileNameW",12,[text](C& c) { return text(c.arg(1),c.arg(2),exe,true); });
  bind("GetWindowsDirectoryA",8,[text](C& c) { return text(c.arg(0),c.arg(1),"C:\\Windows",false); });
  bind("GetSystemDirectoryW",8,[text](C& c) { return text(c.arg(0),c.arg(1),"C:\\Windows\\System32",true); });
  bind("GetCurrentDirectoryW",8,[text](C& c) { return text(c.arg(1),c.arg(0),"C:\\Gothic\\System",true); });
  bind("GetCurrentDirectoryA",8,[text](C& c) { return text(c.arg(1),c.arg(0),"C:\\Gothic\\System",false); });
  bind("ExpandEnvironmentStringsW",12,[this,text](C& c) { return text(c.arg(1),c.arg(2),wstr(c.arg(0)),true); });
  bind("GetFullPathNameW",16,[this,text](C& c) { return text(c.arg(2),c.arg(1),wstr(c.arg(0)),true); });
  bind("GetModuleHandleW",4,[this](C& c) -> uint32_t {
    if(c.arg(0)==0)
      return ExeBase;
    const auto n = upper(wstr(c.arg(0),260));
    if(n=="KERNEL32" || n=="KERNEL32.DLL")
      return KernelHandle;
    auto* m = findModule(n);
    return m==nullptr ? 0 : m->base;
    });
  // the C library looks for the random numbers of Windows there (std::random_device)
  bind("LoadLibraryExW",12,[this](C& c) -> uint32_t { return upper(wstr(c.arg(0),260)).starts_with("ADVAPI32") ? KernelHandle : 0; });
  bind("SystemFunction036",8,[this](C& c) -> uint32_t {
    std::random_device rnd;
    for(uint32_t i=0; i<std::min<uint32_t>(c.arg(1),65536); ++i)
      mem.write<uint8_t>(c.arg(0)+i,uint8_t(rnd()));
    return 1;
    });
  bind("GetModuleHandleExW",12,[this](C& c) -> uint32_t { mem.write<uint32_t>(c.arg(2),0); return 0; });
  bind("SystemTimeToFileTime",8,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(1),134000000000000000ull); return 1; });
  bind("GetSystemTime",4,[this](C& c) -> uint32_t { const uint16_t t[8] = {2026,1,4,1,0,0,0,0}; mem.copyIn(c.arg(0),t,sizeof(t)); return 0; });

  // texts
  bind("lstrlenA",4,[this](C& c) { return c.arg(0)==0 ? 0 : uint32_t(mem.cstr(c.arg(0)).size()); });
  bind("lstrlenW",4,[this](C& c) { return c.arg(0)==0 ? 0 : uint32_t(wstr(c.arg(0)).size()); });
  bind("lstrcmpW",8,[this](C& c) { return sign(wstr(c.arg(0)).compare(wstr(c.arg(1)))); });
  bind("lstrcmpiW",8,[this](C& c) { return sign(compareI(wstr(c.arg(0)),wstr(c.arg(1)))); });
  bind("MultiByteToWideChar",24,[this](C& c) -> uint32_t {
    std::string s;
    if(int32_t(c.arg(3))<0)
      s = mem.cstr(c.arg(2))+std::string(1,'\0');
    else {
      s.resize(std::min<uint32_t>(c.arg(3),0x100000));
      mem.copyOut(s.data(),c.arg(2),uint32_t(s.size()));
      }
    if(c.arg(5)==0)
      return uint32_t(s.size());
    if(s.size()>c.arg(5))
      return 0;
    for(size_t i=0; i<s.size(); ++i)
      mem.write<uint16_t>(c.arg(4)+uint32_t(i*2),uint8_t(s[i]));
    return uint32_t(s.size());
    });
  bind("WideCharToMultiByte",32,[this](C& c) -> uint32_t {
    std::string s;
    if(int32_t(c.arg(3))<0)
      s = wstr(c.arg(2))+std::string(1,'\0');
    else
      for(uint32_t i=0; i<c.arg(3) && i<0x100000; ++i) {
        const auto w = mem.read<uint16_t>(c.arg(2)+i*2);
        s += w<256 ? char(w) : '?';
        }
    if(c.arg(5)==0)
      return uint32_t(s.size());
    if(s.size()>c.arg(5))
      return 0;
    mem.copyIn(c.arg(4),s.data(),uint32_t(s.size()));
    return uint32_t(s.size());
    });
  bind("GetCPInfo",8,[this](C& c) -> uint32_t { const std::vector<uint8_t> z(18,0); mem.copyIn(c.arg(1),z.data(),18); mem.write<uint32_t>(c.arg(1),1); mem.write<uint8_t>(c.arg(1)+4,'?'); return 1; });
  const auto type = [](uint16_t w) -> uint16_t {
    if(w>=128)
      return 0;
    const int  ch = w;
    uint16_t   t  = 0;
    if(std::isupper(ch))  t |= 1;
    if(std::islower(ch))  t |= 2;
    if(std::isdigit(ch))  t |= 4;
    if(std::isspace(ch))  t |= 8;
    if(std::ispunct(ch))  t |= 16;
    if(std::iscntrl(ch))  t |= 32;
    if(ch==' ' || ch=='\t') t |= 64;
    if(std::isxdigit(ch)) t |= 128;
    if(std::isalpha(ch))  t |= 256;
    return t;
    };
  bind("GetStringTypeW",16,[this,type](C& c) -> uint32_t {
    const uint32_t n = int32_t(c.arg(2))<0 ? uint32_t(wstr(c.arg(1)).size()+1) : std::min<uint32_t>(c.arg(2),0x100000);
    for(uint32_t i=0; i<n; ++i)
      mem.write<uint16_t>(c.arg(3)+i*2,c.arg(0)==1 ? type(mem.read<uint16_t>(c.arg(1)+i*2)) : 0);
    return 1;
    });
  bind("GetStringTypeA",20,[this,type](C& c) -> uint32_t {
    const uint32_t n = int32_t(c.arg(3))<0 ? uint32_t(mem.cstr(c.arg(2)).size()+1) : std::min<uint32_t>(c.arg(3),0x100000);
    for(uint32_t i=0; i<n; ++i)
      mem.write<uint16_t>(c.arg(4)+i*2,c.arg(1)==1 ? type(mem.read<uint8_t>(c.arg(2)+i)) : 0);
    return 1;
    });
  // (locale, flags, source, length, destination, length): 0x100 is lower case, 0x200 upper case
  const auto mapCase = [this](C& c, uint32_t at, bool wide) -> uint32_t {
    const uint32_t flags = c.arg(at), step = wide ? 2 : 1;
    const uint32_t n = int32_t(c.arg(at+2))<0 ? uint32_t((wide ? wstr(c.arg(at+1)) : mem.cstr(c.arg(at+1))).size()+1) : std::min<uint32_t>(c.arg(at+2),0x100000);
    if(c.arg(at+4)==0)
      return n;
    if(n>c.arg(at+4) || (flags&0x400)!=0)
      return 0;
    for(uint32_t i=0; i<n; ++i) {
      uint32_t w = wide ? mem.read<uint16_t>(c.arg(at+1)+i*step) : mem.read<uint8_t>(c.arg(at+1)+i*step);
      if(w<128 && (flags&0x100)!=0) w = uint32_t(std::tolower(int(w)));
      if(w<128 && (flags&0x200)!=0) w = uint32_t(std::toupper(int(w)));
      if(wide) mem.write<uint16_t>(c.arg(at+3)+i*step,uint16_t(w)); else mem.write<uint8_t>(c.arg(at+3)+i*step,uint8_t(w));
      }
    return n;
    };
  bind("LCMapStringW", 24,[mapCase](C& c) { return mapCase(c,1,true);  });
  bind("LCMapStringA", 24,[mapCase](C& c) { return mapCase(c,1,false); });
  bind("LCMapStringEx",36,[mapCase](C& c) { return mapCase(c,1,true);  });
  many(0,{{"GetLocaleInfoA",16},{"GetLocaleInfoW",16},{"GetLocaleInfoEx",16},{"EnumSystemLocalesA",8},{"EnumSystemLocalesW",8}});

  // files: only for reading, what is written goes nowhere
  bind("CreateFileA",28,[this](C& c) -> uint32_t { const auto h = openFile(mem.cstr(c.arg(0),1024),(c.arg(1)&0x40000000u)!=0); return h==0 ? 0xFFFFFFFFu : h; });
  bind("CreateFileW",28,[this](C& c) -> uint32_t { const auto h = openFile(wstr(c.arg(0),1024),(c.arg(1)&0x40000000u)!=0);     return h==0 ? 0xFFFFFFFFu : h; });
  const auto take = [this](uint32_t handle, ptr32_t dst, uint64_t size) -> uint32_t {
    auto it = files.find(handle);
    if(it==files.end())
      return 0;
    auto&          f = it->second;
    const uint32_t n = uint32_t(std::min<uint64_t>(size,f.data.size()-std::min(f.pos,f.data.size())));
    f.eof = n<size;
    mem.copyIn(dst,f.data.data()+f.pos,n);
    f.pos += n;
    return n;
    };
  const auto seek = [this](uint32_t handle, int32_t to, uint32_t from) -> uint32_t {
    auto it = files.find(handle);
    if(it==files.end())
      return uint32_t(-1);
    auto&         f = it->second;
    const int64_t p = int64_t(to)+(from==1 ? int64_t(f.pos) : from==2 ? int64_t(f.data.size()) : 0);
    if(p<0)
      return uint32_t(-1);
    f.eof = false;
    f.pos = std::min(size_t(p),f.data.size());
    return uint32_t(f.pos);
    };
  bind("ReadFile",20,[this,take](C& c) -> uint32_t { const auto n = take(c.arg(0),c.arg(1),c.arg(2)); if(c.arg(3)!=0) mem.write<uint32_t>(c.arg(3),n); return files.count(c.arg(0))!=0 ? 1 : 0; });
  bind("SetFilePointer",16,[seek](C& c) { return seek(c.arg(0),int32_t(c.arg(1)),c.arg(3)); });
  // a file of the disk, the others are unknown
  bind("GetFileType",4,[this](C& c) -> uint32_t { return files.count(c.arg(0))!=0 ? 1 : 0; });
  bind("SetFilePointerEx",20,[this,seek](C& c) -> uint32_t {
    if(files.count(c.arg(0))==0) {
      lastError = 6;
      return 0;
      }
    const uint32_t at = seek(c.arg(0),int32_t(c.arg(1)),c.arg(4));
    if(c.arg(3)!=0) {
      mem.write<uint32_t>(c.arg(3),at);
      mem.write<uint32_t>(c.arg(3)+4,0);
      }
    return 1;
    });
  bind("GetFileSize",8,[this](C& c) -> uint32_t { auto it = files.find(c.arg(0)); return it==files.end() ? uint32_t(-1) : uint32_t(it->second.data.size()); });
  for(Fn f:{Fn{"WriteFile",20},{"WriteConsoleA",20},{"WriteConsoleW",20}})
    bind(f.name,f.bytes,[this](C& c) -> uint32_t { if(c.arg(3)!=0) mem.write<uint32_t>(c.arg(3),c.arg(2)); return 1; });

  bind("fopen",   0,[this](C& c) { return openFile(mem.cstr(c.arg(0),1024),mem.cstr(c.arg(1),16).find_first_of("wa+")!=std::string::npos); });
  bind("_wfopen", 0,[this](C& c) { return openFile(wstr(c.arg(0),1024),wstr(c.arg(1),16).find_first_of("wa+")!=std::string::npos); });
  bind("fclose",  0,[this](C& c) -> uint32_t { if(files.erase(c.arg(0))!=0) heap.free(c.arg(0)); return 0; });
  bind("fread",   0,[take](C& c) -> uint32_t { const uint32_t s = c.arg(1); return s==0 ? 0 : take(c.arg(3),c.arg(0),uint64_t(s)*c.arg(2))/s; });
  bind("fwrite",  0,[](C& c) { return c.arg(2); });
  bind("fseek",   0,[seek](C& c) -> uint32_t { return seek(c.arg(0),int32_t(c.arg(1)),c.arg(2))==uint32_t(-1) ? uint32_t(-1) : 0; });
  bind("ftell",   0,[this](C& c) -> uint32_t { auto it = files.find(c.arg(0)); return it==files.end() ? uint32_t(-1) : uint32_t(it->second.pos); });
  many(0,{{"fflush",0},{"setvbuf",0},{"_fileno",0},{"_setmode",0},{"_open_osfhandle",0},{"_fdopen",0},{"rename",0},{"_unlink",0},{"system",0},{"_lock_file",0},{"_unlock_file",0}});
  bind("__iob_func",0,[this,at = ptr32_t(0)](C&) mutable { if(at==0) at = heap.alloc(256); return at; });
  bind("DefineCRTVersion",16,constant(0));                // for Shw32.dll, see Vm::loadModule
  // Vdfs32g.dll: what is in the archives of the game is not given to the plugins, only whether a file is there. New Balance looks so for the
  // files with the version of its parts. vdf_fexists(path, flags) and vdf_searchfile(name, the path of it)
  for(auto* n:{"#1","#2","#3","#4","#6","#16","#18","#26","#28"})
    bind(n,0,constant(0));
  const auto archived = [this](C& c) {
    const auto path = mem.cstr(c.arg(0),1024);
    return resource && resource(path.substr(path.find_last_of("/\\")+1)) ? path : std::string();       // npos+1 is 0
    };
  bind("#7", 0,[archived](C& c) -> uint32_t { return archived(c).empty() ? 0 : 1; });
  bind("#14",0,[this,archived](C& c) -> uint32_t {
    const auto path = archived(c);
    if(!path.empty() && c.arg(1)!=0)
      mem.copyIn(c.arg(1),path.c_str(),uint32_t(path.size()+1));
    return path.empty() ? 0 : 1;
    });

  // --- the registry, windows and drawing: there are none
  many(2,{{"RegOpenKeyExA",20},{"RegQueryValueExA",24},{"RegCreateKeyExA",36},{"RegSetValueExA",24}});
  many(0,{{"RegCloseKey",4},{"AllocateAndInitializeSid",44},{"CheckTokenMembership",12},{"FreeSid",4},
          {"FindWindowA",8},{"CreateWindowExA",48},{"IsWindow",4},{"SendMessageA",16},{"UpdateWindow",4},{"InvalidateRect",12},
          {"RegisterClassA",4},{"SetWindowLongA",12},{"SetWindowPos",28},{"BeginPaint",8},{"EndPaint",8},{"DefWindowProcA",16},{"GetDC",4},{"ReleaseDC",8},
          {"DrawTextW",20},{"DestroyWindow",4},{"SetLayeredWindowAttributes",16},{"GetMessageA",16},{"TranslateMessage",4},{"DispatchMessageA",4},
          {"LoadImageA",24},{"LoadBitmapA",8},{"LoadCursorA",8},{"SystemParametersInfoA",16},{"EnumDisplayDevicesA",16},{"GetWindowInfo",8},
          {"GetWindowRect",8},{"GetWindowThreadProcessId",8},{"SetForegroundWindow",4},{"OpenClipboard",4},{"CloseClipboard",0},{"EmptyClipboard",0},
          {"GetClipboardData",4},{"SetClipboardData",8},{"GetKeyState",4},{"GetAsyncKeyState",4},{"GetKeyboardState",4},{"SetWindowsHookExA",16},{"UnhookWindowsHookEx",4},{"CallNextHookEx",16},
          {"MapVirtualKeyA",8},{"ToAscii",20},{"SetCursorPos",8},{"GetClipCursor",4},
          {"EnumProcesses",12},{"EnumProcessModules",16},{"GetModuleBaseNameA",16},{"GetFileVersionInfoA",16},{"GetFileVersionInfoSizeA",8},{"VerQueryValueA",16},
          {"UnDecorateSymbolName",16},{"Direct3DCreate9",4},{"GetObjectA",12},{"CreateCompatibleBitmap",12},{"SetStretchBltMode",8},
          {"StretchBlt",44},{"BitBlt",36},{"DeleteDC",4},{"CreateFontW",56},{"SelectObject",8},{"SetBkMode",8},{"SetTextColor",8},{"CreateCompatibleDC",4}});
  bind("GetCursorPos",4,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0),uint64_t(cursorX) | uint64_t(cursorY)<<32); return 1; });
  bind("GetSystemMetrics",4,[](C& c) -> uint32_t { return c.arg(0)==0 ? 1280 : c.arg(0)==1 ? 720 : 0; });
  // there is no window: the text goes to the log and the plugin goes on, as after OK. One that shows it again and again is stopped
  const auto message = [this,n = std::make_shared<int>(0)](const std::string& t) -> uint32_t {
    if(++*n>32)
      throw Fault("message: "+t);
    if(log)
      log("message of a plugin: "+t);
    return 1;
    };
  bind("MessageBoxA",16,[this,message](C& c) -> uint32_t { return message(mem.cstr(c.arg(1),1024)); });
  bind("MessageBoxW",16,[this,message](C& c) -> uint32_t { return message(wstr(c.arg(1),1024)); });
  bind("ImageNtHeader",4,[this](C& c) -> uint32_t { return mem.read<uint16_t>(c.arg(0))==0x5A4D ? c.arg(0)+mem.read<uint32_t>(c.arg(0)+0x3C) : 0; });
  bind("GetModuleInformation",16,[this](C& c) -> uint32_t {
    const ptr32_t b = c.arg(1)==0 ? ExeBase : c.arg(1);
    if(!mem.isMapped(b) || mem.read<uint16_t>(b)!=0x5A4D)
      return 0;
    const ptr32_t  nt   = b+mem.read<uint32_t>(b+0x3C);
    const uint32_t i[3] = {b,mem.read<uint32_t>(nt+0x50),b+mem.read<uint32_t>(nt+0x28)};
    mem.copyIn(c.arg(2),i,sizeof(i));
    return 1;
    });

  // --- the C library, cdecl
  many(0,{{"_lock",0},{"_unlock",0},{"_amsg_exit",0},{"_crt_debugger_hook",0},{"_encoded_null",0},{"__clean_type_info_names_internal",0},
          {"?_set_new_mode@@YAHH@Z",0},{"__CppXcptFilter",0},{"_seh_filter_dll",0},{"?_type_info_dtor_internal_method@type_info@@QAEXXZ",0},
          {"??1exception@std@@UAE@XZ",0},{"??1bad_cast@std@@UAE@XZ",0},{"__current_exception",0},{"__current_exception_context",0}});
  bind("__dllonexit",0,[](C& c) { return c.arg(0); });
  bind("_onexit",0,[](C& c) { return c.arg(0); });
  bind("_malloc_crt",0,[this](C& c) { return heap.alloc(c.arg(0)); });
  bind("_msize",0,[this](C& c) { return heap.sizeOf(c.arg(0)); });
  for(auto* n:{"exit","_exit"})
    bind(n,0,stop("the plugin wants to end the game"));
  for(auto* n:{"?terminate@@YAXXZ","__std_terminate"})
    bind(n,0,stop("the plugin has stopped itself"));
  bind("_purecall",0,stop("the plugin calls a function that is not there"));
  bind("?_Xbad_alloc@std@@YAXXZ",0,stop("no memory for the plugin"));
  bind("?_Xmem@tr1@std@@YAXXZ",0,stop("no memory for the plugin"));
  bind("?_Xbad_function_call@std@@YAXXZ",0,stop("the plugin calls an empty function"));
  bind("?_Xruntime_error@std@@YAXPBD@Z",0,stop("an error of the plugin"));
  // the exceptions are only made, a throw stops the plugin
  bind("??0exception@std@@QAE@ABQBD@Z",4,[this](C& c) { mem.write<uint32_t>(c.s.r[C::ECX]+4,mem.read<uint32_t>(c.arg(0))); return c.s.r[C::ECX]; });
  for(auto* n:{"??0exception@std@@QAE@ABV01@@Z","??0bad_cast@std@@QAE@ABV01@@Z","??0bad_cast@std@@QAE@PBD@Z"})
    bind(n,4,[](C& c) { return c.s.r[C::ECX]; });
  bind("?what@exception@std@@UBEPBDXZ",0,once("exception",false));
  bind("__RTDynamicCast",0,[this](C& c) -> uint32_t {
    const auto r = dynamicCast(c.arg(0),int32_t(c.arg(1)),c.arg(3));
    if(r==0 && c.arg(4)!=0)
      throw Fault("a wrong dynamic_cast of the plugin");
    return r;
    });

  // {vtable, the name when it was asked for, the decorated name}
  const auto nameOf = [this](ptr32_t data) {
    if(const auto n = mem.read<uint32_t>(data))
      return n;
    const auto    s = typeName(mem.cstr(data+4,4096));
    const ptr32_t n = heap.alloc(uint32_t(s.size()+1));
    mem.copyIn(n,s.c_str(),uint32_t(s.size()+1));
    mem.write<uint32_t>(data,n);
    return n;
    };
  bind("?_name_internal_method@type_info@@QBEPBDPAU__type_info_node@@@Z",4,[nameOf](C& c) { return nameOf(c.s.r[C::ECX]+4); });
  bind("__std_type_info_name",0,[nameOf](C& c) { return nameOf(c.arg(0)); });

  // std::locale is only passed around by std::regex and by streams: one empty object
  for(Fn f:{Fn{"??0_Lockit@std@@QAE@H@Z",4},{"??0_Locimp@locale@std@@AAE@_N@Z",4},{"??0_Locinfo@std@@QAE@PBD@Z",4},{"??0_Locinfo@std@@QAE@HPBD@Z",8},{"??0facet@locale@std@@IAE@I@Z",4}})
    bind(f.name,f.bytes,[](C& c) { return c.s.r[C::ECX]; });
  bind("?_Makeloc@_Locimp@locale@std@@CAPAV123@ABV_Locinfo@3@HPAV123@PBV23@@Z",0,[](C& c) { return c.arg(2); });
  bind("?global@locale@std@@SA?AV12@ABV12@@Z",0,[this](C& c) { mem.write<uint32_t>(c.arg(0),mem.read<uint32_t>(c.arg(1))); return c.arg(0); });
  many(0,{{"??1_Lockit@std@@QAE@XZ",0},{"??1facet@locale@std@@UAE@XZ",0},{"??1_Locimp@locale@std@@MAE@XZ",0},{"??1_Locinfo@std@@QAE@XZ",0},{"?_Incref@facet@locale@std@@QAEXXZ",0},{"?_Decref@facet@locale@std@@QAEPAV123@XZ",0}});
  const auto locale = [this,at = std::make_shared<ptr32_t>(0)](C&) {
    if(*at==0) {
      // a plugin counts who holds it: these functions do nothing
      const ptr32_t table = heap.alloc(256), nothing = importOf("MSVCP140.DLL","?_Incref@facet@locale@std@@QAEXXZ");
      for(uint32_t i=0; i<64; ++i)
        mem.write<uint32_t>(table+i*4,nothing);
      *at = heap.alloc(1024);
      mem.write<uint32_t>(*at,table);
      }
    return *at;
    };
  bind("?_Init@locale@std@@CAPAV_Locimp@12@XZ",0,locale);
  bind("?_Getgloballocale@locale@std@@CAPAV_Locimp@12@XZ",0,locale);

  // std::ctype<char>: its table is read by the inlined functions of the plugin, the virtual functions are not called
  for(auto* n:{"?_Getcat@?$ctype@D@std@@SAIPAPBVfacet@locale@2@PBV42@@Z","?_Getcat@?$ctype@_W@std@@SAIPAPBVfacet@locale@2@PBV42@@Z"})
    bind(n,0,[this,type,at = ptr32_t(0)](C& c) mutable -> uint32_t {
      if(c.arg(0)==0)
        return 2;
      if(at==0) {
        const ptr32_t table = heap.alloc(1024);
        for(uint32_t i=0; i<256; ++i)
          mem.write<uint16_t>(table+i*2,type(uint16_t(i)));
        at = heap.alloc(64);
        mem.write<uint32_t>(at,heap.alloc(256));
        mem.write<uint32_t>(at+4,0x1000);                  // the references: it is never deleted
        mem.write<uint32_t>(at+16,table);
        }
      mem.write<uint32_t>(c.arg(0),at);
      return 2;
      });
  bind("?tolower@?$ctype@D@std@@QBEDD@Z",4,[](C& c) -> uint32_t { const uint32_t v = c.arg(0)&0xFF; return v<128 ? uint32_t(std::tolower(int(v))) : v; });
  bind("?tolower@?$ctype@_W@std@@QBE_W_W@Z",4,[](C& c) -> uint32_t { const uint32_t v = c.arg(0)&0xFFFF; return v<128 ? uint32_t(std::tolower(int(v))) : v; });
  bind("?tolower@?$ctype@D@std@@QBEPBDPADPBD@Z",8,[this](C& c) -> uint32_t {
    for(ptr32_t a=c.arg(0); a<c.arg(1); ++a)
      if(const auto v = mem.read<uint8_t>(a); v<128)
        mem.write<uint8_t>(a,uint8_t(std::tolower(v)));
    return c.arg(1);
    });
  bind("?is@?$ctype@_W@std@@QBE_NF_W@Z",8,[type](C& c) -> uint32_t { return (type(uint16_t(c.arg(1)))&c.arg(0))!=0 ? 1 : 0; });
  bind("_Getcoll",0,[](C& c) -> uint32_t { c.s.r[C::EDX] = 0; return 0; });

  // numbers
  for(auto* n:{"_CIsqrt","_CIlog"})
    bind(n,0,[n](C& c) -> uint32_t { const double v = c.fpop(); c.fpush(n[3]=='s' ? std::sqrt(v) : std::log(v)); return c.s.r[C::EAX]; });
  bind("_CIpow",0,[](C& c) -> uint32_t { const double e = c.fpop(), b = c.fpop(); c.fpush(std::pow(b,e)); return c.s.r[C::EAX]; });
  const auto sse = [this](const char* name, double (*f)(double)) {
    bind(name,0,[f](C& c) -> uint32_t { c.s.xmm[0].g[0] = f(c.s.xmm[0].g[0]); return c.s.r[C::EAX]; });
    };
  sse("_libm_sse2_sqrt_precise",std::sqrt);
  sse("_libm_sse2_sin_precise", std::sin);
  sse("_libm_sse2_cos_precise", std::cos);
  sse("_libm_sse2_atan_precise",std::atan);
  sse("_libm_sse2_log_precise", std::log);
  sse("_libm_sse2_exp_precise", std::exp);
  bind("_isnan",0,[](C& c) -> uint32_t { return std::isnan(arg64(c,0)) ? 1 : 0; });
  bind("_wtof",0,[this](C& c) -> uint32_t { c.fpush(std::atof(wstr(c.arg(0),64).c_str())); return 0; });
  const auto parse = [this](const char* name, bool isSigned, bool wide64) {
    bind(name,0,[this,isSigned,wide64](C& c) -> uint32_t {
      const auto s   = mem.cstr(c.arg(0),128);
      char*      end = nullptr;
      const int  b   = int(c.arg(2))==1 || c.arg(2)>36 ? 10 : int(c.arg(2));
      uint64_t   v   = 0;
      if(isSigned) {
        long long x = std::strtoll(s.c_str(),&end,b);
        if(!wide64) x = std::min<long long>(std::max<long long>(x,INT32_MIN),INT32_MAX);
        v = uint64_t(x);
        }
      else
        v = std::strtoull(s.c_str(),&end,b);
      if(c.arg(1)!=0)
        mem.write<uint32_t>(c.arg(1),c.arg(0)+uint32_t(end-s.c_str()));
      if(wide64)
        c.s.r[C::EDX] = uint32_t(v>>32);
      return uint32_t(v);
      });
    };
  parse("strtol",true,false);
  parse("strtoul",false,false);
  parse("_strtoi64",true,true);
  parse("_strtoui64",false,true);
  // (value, buffer, size, radix)
  const auto print = [this](const char* name, bool isSigned, bool value64, bool wide, bool sized) {
    bind(name,0,[this,isSigned,value64,wide,sized](C& c) -> uint32_t {
      const uint32_t at = value64 ? 2 : 1;
      uint64_t       v  = value64 ? (uint64_t(c.arg(1))<<32)|c.arg(0) : isSigned ? uint64_t(int64_t(int32_t(c.arg(0)))) : c.arg(0);
      const uint32_t radix = c.arg(at+(sized ? 2 : 1));
      const bool     neg   = isSigned && radix==10 && int64_t(v)<0;
      if(neg)
        v = 0-v;
      else if(!value64)
        v &= 0xFFFFFFFFu;
      const auto s = number(v,radix,neg);
      if(sized && s.size()+1>c.arg(at+1))
        return 34;
      if(wide) writeWide(c.arg(at),s); else mem.copyIn(c.arg(at),s.c_str(),uint32_t(s.size()+1));
      return sized ? 0 : c.arg(at);
      });
    };
  print("_itoa_s",true,false,false,true);   print("_ltoa_s",true,false,false,true);   print("_ultoa_s",false,false,false,true);
  print("_i64toa_s",true,true,false,true);  print("_ui64toa_s",false,true,false,true); print("_ui64toa",false,true,false,false);
  print("_itow_s",true,false,true,true);    print("_ltow_s",true,false,true,true);    print("_ultow_s",false,false,true,true);
  print("_i64tow_s",true,true,true,true);   print("_ui64tow_s",false,true,true,true);

  // --- more of them: what plugins with a newer C library ask for
  many(0,{{"AcquireSRWLockExclusive",4},{"ReleaseSRWLockExclusive",4},{"AcquireSRWLockShared",4},{"ReleaseSRWLockShared",4},{"WakeAllConditionVariable",4},{"WakeConditionVariable",4},
          {"Module32FirstW",8},{"Module32NextW",8},{"PeekMessageA",20},{"_Mtx_init_in_situ",0},{"_Mtx_destroy_in_situ",0},
          {"keybd_event",16},{"RedrawWindow",16},{"SetFocus",4},{"SetActiveWindow",4},{"CoCreateInstance",20},{"CoUninitialize",0},{"CoInitializeEx",8}});
  many(1,{{"_Thrd_hardware_concurrency",0},{"SleepConditionVariableSRW",16},{"SetCurrentDirectoryA",4},{"DeleteObject",4},{"PostMessageA",16},{"ScreenToClient",8},{"__vcrt_InitializeCriticalSectionEx",0}});
  bind("CoCreateInstance",20,constant(0x80040154));        // there is no such class
  // the date is the one of the phone, but a plugin takes it only for logs and clocks
  bind("GetLocalTime",4,[this](C& c) -> uint32_t {
    const std::time_t t = std::time(nullptr);
    const std::tm*    l = std::localtime(&t);
    const int         v[8] = {l->tm_year+1900,l->tm_mon+1,l->tm_wday,l->tm_mday,l->tm_hour,l->tm_min,l->tm_sec,0};
    for(uint32_t i=0; i<8; ++i)
      mem.write<uint16_t>(c.arg(0)+i*2,uint16_t(v[i]));
    return 0;
    });
  // the same numbers as the C library of Windows for a seed; the first one is the time, so that every game has its own luck
  const auto luck = std::make_shared<uint32_t>(uint32_t(std::time(nullptr)));
  bind("rand",0,[luck](C&) -> uint32_t { *luck = *luck*214013u+2531011u; return (*luck>>16)&0x7FFF; });
  bind("srand",0,[luck](C& c) -> uint32_t { *luck = c.arg(0); return 0; });
  bind("islower",0,[](C& c) -> uint32_t { const uint32_t v = c.arg(0); return v>='a' && v<='z' ? 1 : 0; });
  bind("strtof",0,[this](C& c) -> uint32_t {
    const auto s   = mem.cstr(c.arg(0),256);
    char*      end = nullptr;
    c.fpush(double(std::strtof(s.c_str(),&end)));
    if(c.arg(1)!=0)
      mem.write<uint32_t>(c.arg(1),c.arg(0)+uint32_t(end-s.c_str()));
    return 0;
    });
  bind("strcpy_s",0,[this](C& c) -> uint32_t {
    const auto s = mem.cstr(c.arg(2));
    if(s.size()+1>c.arg(1))
      return 34;                                           // ERANGE
    mem.copyIn(c.arg(0),s.c_str(),uint32_t(s.size()+1));
    return 0;
    });
  bind("roundf",0,[this](C& c) -> uint32_t { c.fpush(double(std::round(mem.read<float>(c.s.r[C::ESP]+4)))); return 0; });
  const auto perf = [](C& c, uint64_t v) { c.s.r[C::EDX] = uint32_t(v>>32); return uint32_t(v); };
  bind("_Query_perf_frequency",0,[perf](C& c) { return perf(c,1000000); });
  bind("_Query_perf_counter",  0,[perf](C& c) { return perf(c,uint64_t(double(std::clock())*1e6/CLOCKS_PER_SEC)); });

  // letters
  const auto letter = [this](const char* name, int (*f)(int)) {
    bind(name,0,[f](C& c) -> uint32_t { const uint32_t v = c.arg(0); return v<128 ? uint32_t(f(int(v))) : 0; });
    };
  letter("isalpha",std::isalpha); letter("isdigit",std::isdigit); letter("isspace",std::isspace); letter("isalnum",std::isalnum);
  for(auto* n:{"toupper","towupper"})
    bind(n,0,[](C& c) -> uint32_t { const uint32_t v = c.arg(0); return v<128 ? uint32_t(std::toupper(int(v))) : v; });
  for(auto* n:{"tolower","towlower"})
    bind(n,0,[](C& c) -> uint32_t { const uint32_t v = c.arg(0); return v<128 ? uint32_t(std::tolower(int(v))) : v; });

  bind("strchr",0,[this](C& c) -> uint32_t { const auto s = mem.cstr(c.arg(0)); const char ch = char(c.arg(1)); const auto p = ch==0 ? s.size() : s.find(ch); return p==std::string::npos ? 0 : c.arg(0)+uint32_t(p); });
  bind("strstr",0,[this](C& c) -> uint32_t { const auto p = mem.cstr(c.arg(0)).find(mem.cstr(c.arg(1))); return p==std::string::npos ? 0 : c.arg(0)+uint32_t(p); });
  bind("strncmp",0,[this](C& c) { return sign(mem.cstr(c.arg(0)).substr(0,c.arg(2)).compare(mem.cstr(c.arg(1)).substr(0,c.arg(2)))); });
  bind("_strnicmp",0,[this](C& c) { return sign(compareI(mem.cstr(c.arg(0)),mem.cstr(c.arg(1)),c.arg(2))); });
  bind("_mbscmp",0,[this](C& c) { return sign(mem.cstr(c.arg(0)).compare(mem.cstr(c.arg(1)))); });
  bind("_mbsicmp",0,[this](C& c) { return sign(compareI(mem.cstr(c.arg(0)),mem.cstr(c.arg(1)))); });
  bind("wcslen",0,[this](C& c) { return uint32_t(wstr(c.arg(0)).size()); });
  bind("wcscmp",0,[this](C& c) { return sign(wstr(c.arg(0)).compare(wstr(c.arg(1)))); });
  bind("_wcsicmp",0,[this](C& c) { return sign(compareI(wstr(c.arg(0)),wstr(c.arg(1)))); });
  bind("_wcsnicmp",0,[this](C& c) { return sign(compareI(wstr(c.arg(0)),wstr(c.arg(1)),c.arg(2))); });
  bind("wcsstr",0,[this](C& c) -> uint32_t { const auto p = wstr(c.arg(0)).find(wstr(c.arg(1))); return p==std::string::npos ? 0 : c.arg(0)+uint32_t(p*2); });
  bind("wcsrchr",0,[this](C& c) -> uint32_t { const auto p = wstr(c.arg(0)).rfind(char(c.arg(1))); return p==std::string::npos ? 0 : c.arg(0)+uint32_t(p*2); });
  bind("_wcsupr",0,[this](C& c) { writeWide(c.arg(0),upper(wstr(c.arg(0)))); return c.arg(0); });
  bind("mbstowcs",0,[this](C& c) -> uint32_t {
    const auto s = mem.cstr(c.arg(1));
    if(c.arg(0)==0)
      return uint32_t(s.size());
    for(uint32_t i=0; i<c.arg(2) && i<=s.size(); ++i)
      mem.write<uint16_t>(c.arg(0)+i*2,i<s.size() ? uint8_t(s[i]) : 0);
    return std::min<uint32_t>(uint32_t(s.size()),c.arg(2));
    });
  bind("wcstombs",0,[this](C& c) -> uint32_t {
    const auto s = wstr(c.arg(1));
    if(c.arg(0)==0)
      return uint32_t(s.size());
    mem.copyIn(c.arg(0),s.c_str(),std::min<uint32_t>(uint32_t(s.size()+1),c.arg(2)));
    return std::min<uint32_t>(uint32_t(s.size()),c.arg(2));
    });
  bind("sprintf",0,[this](C& c) { const auto s = format(c.arg(1),c.s.r[C::ESP]+12); mem.copyIn(c.arg(0),s.c_str(),uint32_t(s.size()+1)); return uint32_t(s.size()); });
  bind("_vswprintf",0,[this](C& c) { const auto s = format(c.arg(1),c.arg(2),true); writeWide(c.arg(0),s); return uint32_t(s.size()); });

  bind("clock",0,[](C&) { return uint32_t(std::clock()*1000/CLOCKS_PER_SEC); });
  bind("_time64",0,[this](C& c) {
    const uint64_t t = uint64_t(std::time(nullptr));
    if(c.arg(0)!=0)
      mem.write<uint64_t>(c.arg(0),t);
    c.s.r[C::EDX] = uint32_t(t>>32);
    return uint32_t(t);
    });
  bind("_localtime64",0,[this,at = ptr32_t(0)](C&) mutable {
    if(at==0) {
      at = heap.alloc(36);
      mem.write<uint32_t>(at+12,1);                        // the first of January, the date is only for logs
      mem.write<uint32_t>(at+20,126);
      }
    return at;
    });
  }
