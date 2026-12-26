#include "unionvm.h"

#include <algorithm>
#include <cctype>
#include <climits>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <ctime>

using namespace Union;

/// The part of Windows and of the C library that the large plugins of the modifications ask for: UNION_ABI.DLL of
/// New Balance and others. The same rules as in winapi.cpp: a file is only read, there is no window and no picture.

using C = X86Cpu;

namespace {

double arg64(const C& c, uint32_t i) { return c.mem.read<double>(c.s.r[C::ESP]+4+i*4); }

std::string upper(std::string s) {
  for(auto& c:s)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  return s;
  }

bool space(char c) { return std::isspace(static_cast<unsigned char>(c))!=0; }

}

/// scanf of a text: the values go to the pointers that `args` shows. The count of the values, -1: the text has ended before the first
int32_t Vm::scan(const std::string& s, const std::string& f, ptr32_t args) {
  size_t  p = 0;
  int32_t count = 0;
  for(size_t i=0; i<f.size(); ++i) {
    if(space(f[i])) {
      while(p<s.size() && space(s[p])) ++p;
      continue;
      }
    if(f[i]!='%' || (i+1<f.size() && f[i+1]=='%')) {
      if(f[i]=='%')
        ++i;
      if(p>=s.size() || s[p]!=f[i])
        return p>=s.size() && count==0 ? -1 : count;
      ++p;
      continue;
      }
    ++i;
    const bool skip = i<f.size() && f[i]=='*';
    if(skip)
      ++i;
    size_t width = 0;
    for(; i<f.size() && std::isdigit(static_cast<unsigned char>(f[i])); ++i)
      width = std::min<size_t>(width*10+size_t(f[i]-'0'),65536);
    int bytes = 4;
    bool longer = false;
    for(; i<f.size() && std::strchr("hlLIzjt",f[i])!=nullptr; ++i) {
      if(f[i]=='h')                                 bytes  = bytes==2 ? 1 : 2;
      if(f[i]=='l' && f.compare(i,2,"ll")==0)       { bytes = 8; ++i; }
      else if(f[i]=='I' && f.compare(i,3,"I64")==0) { bytes = 8; i += 2; }
      else if(f[i]=='l' || f[i]=='L')               longer = true;
      }
    if(i>=f.size())
      break;
    const char c = f[i];
    if(c!='c' && c!='[' && c!='n')
      while(p<s.size() && space(s[p])) ++p;
    if(c=='n') {
      if(!skip) { mem.write<uint32_t>(mem.read<uint32_t>(args),uint32_t(p)); args += 4; }
      continue;
      }
    if(p>=s.size())
      return count==0 ? -1 : count;
    const std::string part = s.substr(p,width==0 ? std::string::npos : width);
    const char*       b    = part.c_str();
    char*             e    = nullptr;
    const auto        to   = [&]() { const ptr32_t a = mem.read<uint32_t>(args); args += 4; ++count; return a; };
    if(std::strchr("diuxXo",c)!=nullptr) {
      const int      base = c=='x' || c=='X' ? 16 : c=='o' ? 8 : c=='i' ? 0 : 10;
      const uint64_t v    = c=='d' || c=='i' ? uint64_t(std::strtoll(b,&e,base)) : std::strtoull(b,&e,base);
      if(e==b)
        return count;
      if(!skip) {
        const ptr32_t a = to();
        if(bytes==8)      mem.write<uint64_t>(a,v);
        else if(bytes==2) mem.write<uint16_t>(a,uint16_t(v));
        else if(bytes==1) mem.write<uint8_t>(a,uint8_t(v));
        else              mem.write<uint32_t>(a,uint32_t(v));
        }
      p += size_t(e-b);
      }
    else if(std::strchr("fFeEgG",c)!=nullptr) {
      const double v = std::strtod(b,&e);
      if(e==b)
        return count;
      if(!skip) {
        const ptr32_t a = to();
        if(longer) mem.write<double>(a,v); else mem.write<float>(a,float(v));
        }
      p += size_t(e-b);
      }
    else if(c=='s' || c=='c' || c=='[') {
      size_t n = 0;
      if(c=='c')
        n = std::min<size_t>(std::max<size_t>(width,1),part.size());
      else if(c=='s')
        while(n<part.size() && !space(part[n])) ++n;
      else {
        ++i;
        const bool no = i<f.size() && f[i]=='^';
        if(no)
          ++i;
        bool set[256] = {};
        for(bool first=true; i<f.size() && (first || f[i]!=']'); first=false, ++i) {
          if(i+2<f.size() && f[i+1]=='-' && f[i+2]!=']') {
            for(int k=uint8_t(f[i]); k<=int(uint8_t(f[i+2])); ++k) set[k] = true;
            i += 2;
            }
          else
            set[uint8_t(f[i])] = true;
          }
        while(n<part.size() && set[uint8_t(part[n])]!=no) ++n;
        if(n==0)
          return count;
        }
      if(!skip) {
        const ptr32_t a = to();
        // the functions with _s have the size of the place after it: it is not known here which one has called
        mem.copyIn(a,part.data(),uint32_t(n));
        if(c!='c')
          mem.write<uint8_t>(a+uint32_t(n),0);
        }
      p += n;
      }
    else
      throw Fault(std::string("the format %")+c+" of a scanf is not supported");
    }
  return count;
  }

/// 0: there is no such file in the folder of the game, 1: a file, 2: a folder
int Vm::kindOf(const std::string& path) const {
  if(!exists)
    return 0;
  std::string p = path;
  std::replace(p.begin(),p.end(),'/','\\');
  const bool full = upper(p.substr(0,10))=="C:\\GOTHIC\\";
  if(full)
    p.erase(0,10);
  else if(p.find(':')!=std::string::npos)
    return 0;
  // a program of Gothic runs in the folder System, some plugins give the path from the folder of the game
  for(const char* from:{full ? "" : "System\\",""}) {
    std::vector<std::string> parts;
    const std::string        all = from+p;
    bool                     ok  = true;
    for(size_t at=0; at<=all.size();) {
      const auto e = std::min(all.find('\\',at),all.size());
      const auto s = all.substr(at,e-at);
      at = e+1;
      if(s.empty() || s==".")
        continue;
      if(s!="..")
        parts.push_back(s);
      else if(parts.empty())
        ok = false;
      else
        parts.pop_back();
      }
    if(!ok)
      continue;
    if(const int k = parts.empty() ? 2 : exists(parts))
      return k;
    }
  return 0;
  }

void Vm::setupWindows3() {
  const auto constant = [](uint32_t v) { return [v](C&) { return v; }; };

  // --- numbers
  const auto sse = [this](const char* name, double (*f)(double)) {
    bind(name,0,[f](C& c) -> uint32_t { c.s.xmm[0].g[0] = f(c.s.xmm[0].g[0]); return c.s.r[C::EAX]; });
    };
  sse("_libm_sse2_acos_precise", std::acos);
  sse("_libm_sse2_asin_precise", std::asin);
  sse("_libm_sse2_tan_precise",  std::tan);
  sse("_libm_sse2_log10_precise",std::log10);
  bind("_libm_sse2_pow_precise",0,[](C& c) -> uint32_t { c.s.xmm[0].g[0] = std::pow(c.s.xmm[0].g[0],c.s.xmm[1].g[0]); return c.s.r[C::EAX]; });
  bind("_CIatan2",0,[](C& c) -> uint32_t { const double x = c.fpop(), y = c.fpop(); c.fpush(std::atan2(y,x)); return c.s.r[C::EAX]; });
  bind("_except1",0,[](C& c) -> uint32_t { c.fpush(arg64(c,4)); return 0; });       // (flags, operation, value, result, ...): the result
  bind("_fdtest",0,[this](C& c) -> uint32_t {
    switch(std::fpclassify(mem.read<float>(c.arg(0)))) {
      case FP_NAN:       return 2;
      case FP_INFINITE:  return 1;
      case FP_ZERO:      return 0;
      case FP_SUBNORMAL: return 0xFFFFFFFEu;
      default:           return 0xFFFFFFFFu;
      }
    });
  bind("modf",0,[this](C& c) -> uint32_t {
    double whole = 0;
    c.fpush(std::modf(arg64(c,0),&whole));
    mem.write<double>(c.arg(2),whole);
    return 0;
    });
  bind("qsort",0,[this](C& c) -> uint32_t {
    const ptr32_t  a = c.arg(0), less = c.arg(3);
    const uint32_t n = c.arg(1), size = c.arg(2);
    if(n<2 || size==0)
      return 0;
    if(uint64_t(n)*size>HeapSize)
      throw Fault("a wrong size of an array");
    // sorted by insertion with a search by halves: the plugin compares, a wrong comparison cannot do any harm
    std::vector<uint8_t>  all(n*size);
    std::vector<uint32_t> order;
    mem.copyOut(all.data(),a,uint32_t(all.size()));
    for(uint32_t i=0; i<n; ++i) {
      uint32_t lo = 0, hi = i;
      while(lo<hi) {
        const uint32_t m = (lo+hi)/2;
        if(int32_t(call(less,0,0,{a+order[m]*size,a+i*size}))<=0) lo = m+1; else hi = m;
        }
      order.insert(order.begin()+lo,i);
      }
    for(uint32_t i=0; i<n; ++i)
      mem.copyIn(a+i*size,all.data()+order[i]*size,size);
    return 0;
    });

  // --- texts
  bind("__stdio_common_vsprintf",0,[this](C& c) -> uint32_t {      // (options of 64 bits, buffer, size, format, locale, arguments)
    const auto     s    = format(c.arg(4),c.arg(6));
    const uint32_t size = c.arg(3), all = uint32_t(s.size());
    if(c.arg(2)==0 || size==0)
      return all;
    const uint32_t n = std::min(all,size-1);
    mem.copyIn(c.arg(2),s.data(),n);
    mem.write<uint8_t>(c.arg(2)+n,0);
    return n==all || (c.arg(0)&2)!=0 ? all : uint32_t(-1);         // 2: as snprintf of the standard, the length that was needed
    });
  bind("__stdio_common_vsscanf",0,[this](C& c) -> uint32_t {
    return uint32_t(scan(mem.cstr(c.arg(2),std::min<uint32_t>(c.arg(3),0x100000)),mem.cstr(c.arg(4)),c.arg(6)));
    });
  bind("mbstowcs_s",0,[this](C& c) -> uint32_t {                   // (length*, to, size, from, count)
    auto s = mem.cstr(c.arg(3));
    if(c.arg(4)!=0xFFFFFFFFu)
      s.resize(std::min<size_t>(s.size(),c.arg(4)));
    if(c.arg(1)!=0) {
      if(s.size()+1>c.arg(2)) {
        if(c.arg(2)!=0)
          mem.write<uint16_t>(c.arg(1),0);
        return 34;                                                 // ERANGE
        }
      writeWide(c.arg(1),s);
      }
    if(c.arg(0)!=0)
      mem.write<uint32_t>(c.arg(0),uint32_t(s.size()+1));
    return 0;
    });
  bind("wcscpy_s",0,[this](C& c) -> uint32_t {
    const auto s = wstr(c.arg(2));
    if(s.size()+1>c.arg(1))
      return 34;
    writeWide(c.arg(0),s);
    return 0;
    });
  bind("_wcsdup",0,[this](C& c) -> uint32_t {
    const auto    s = wstr(c.arg(0));
    const ptr32_t a = heap.alloc(uint32_t(s.size()+1)*2);
    if(a!=0)
      writeWide(a,s);
    return a;
    });
  // 1: the first is less, 2: the same, 3: greater. (flags, text, length, text, length), the flag 1: large and small letters are the same
  const auto compare = [this](C& c) -> uint32_t {
    const auto text = [&](uint32_t i) {
      if(int32_t(c.arg(i+1))<0)
        return wstr(c.arg(i));
      std::string s;
      for(uint32_t k=0; k<std::min<uint32_t>(c.arg(i+1),0x100000); ++k) {
        const auto w = mem.read<uint16_t>(c.arg(i)+k*2);
        s += w<256 ? char(w) : '?';
        }
      return s;
      };
    auto a = text(2), b = text(4);
    if((c.arg(1)&1)!=0) {
      a = upper(a);
      b = upper(b);
      }
    const int r = a.compare(b);
    return r<0 ? 1 : r>0 ? 3 : 2;
    };
  bind("CompareStringW", 24,compare);
  bind("CompareStringEx",36,compare);

  // --- the time
  const auto tm = [this](ptr32_t a) {
    std::tm t = {};
    int*    f[9] = {&t.tm_sec,&t.tm_min,&t.tm_hour,&t.tm_mday,&t.tm_mon,&t.tm_year,&t.tm_wday,&t.tm_yday,&t.tm_isdst};
    for(uint32_t i=0; i<9; ++i)
      *f[i] = mem.read<int32_t>(a+i*4);
    return t;
    };
  bind("strftime",0,[this,tm](C& c) -> uint32_t {
    auto       t = tm(c.arg(3));
    const auto f = mem.cstr(c.arg(2),1024);
    if(c.arg(1)==0 || f.empty())
      return 0;
    // a wrong date would read outside of the names of the days and months
    if(t.tm_sec<0 || t.tm_sec>60 || t.tm_min<0 || t.tm_min>59 || t.tm_hour<0 || t.tm_hour>23 || t.tm_mday<1 || t.tm_mday>31 ||
       t.tm_mon<0 || t.tm_mon>11 || t.tm_wday<0 || t.tm_wday>6 || t.tm_yday<0 || t.tm_yday>365 || t.tm_year<-1900 || t.tm_year>8099)
      return 0;
    std::string clean;
    for(size_t i=0; i<f.size(); ++i) {
      clean += f[i];
      if(f[i]!='%')
        continue;
      if(i+1<f.size() && f[i+1]=='#')                              // of Microsoft: without the zeros
        ++i;
      if(i+1>=f.size() || std::strchr("aAbBcCdDeFgGhHIjmMnprRStTuUVwWxXyYzZ%",f[i+1])==nullptr)
        return 0;
      clean += f[++i];
      }
    std::vector<char> b(clean.size()*32+64);
    const size_t      n = std::strftime(b.data(),b.size(),clean.c_str(),&t);
    if(n+1>c.arg(1))
      return 0;
    mem.copyIn(c.arg(0),b.data(),uint32_t(n));
    mem.write<uint8_t>(c.arg(0)+uint32_t(n),0);
    return uint32_t(n);
    });
  bind("_localtime64_s",0,[this](C& c) -> uint32_t {
    const std::time_t t = std::time_t(mem.read<int64_t>(c.arg(1)));
    const std::tm*    l = std::localtime(&t);
    if(l==nullptr)
      return 22;                                                   // EINVAL
    const int v[9] = {l->tm_sec,l->tm_min,l->tm_hour,l->tm_mday,l->tm_mon,l->tm_year,l->tm_wday,l->tm_yday,l->tm_isdst};
    for(uint32_t i=0; i<9; ++i)
      mem.write<int32_t>(c.arg(0)+i*4,v[i]);
    return 0;
    });
  bind("FileTimeToLocalFileTime",8,[this](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(1),mem.read<uint64_t>(c.arg(0))); return 1; });
  bind("FileTimeToSystemTime",8,[this](C& c) -> uint32_t {
    const uint64_t    v = mem.read<uint64_t>(c.arg(0));
    const std::time_t t = std::time_t(int64_t(v/10000000)-11644473600ll);
    const std::tm*    l = std::gmtime(&t);
    if(l==nullptr)
      return 0;
    const int d[8] = {l->tm_year+1900,l->tm_mon+1,l->tm_wday,l->tm_mday,l->tm_hour,l->tm_min,l->tm_sec,int(v/10000%1000)};
    for(uint32_t i=0; i<8; ++i)
      mem.write<uint16_t>(c.arg(1)+i*2,uint16_t(d[i]));
    return 1;
    });
  bind("GetDateFormatW",24,constant(0));
  bind("GetTimeFormatW",24,constant(0));

  // --- the computer
  bind("GlobalMemoryStatusEx",4,[this](C& c) -> uint32_t {         // {size, used %, all, free, all and free of the disk, all and free addresses, 0}
    const uint64_t v[7] = {0x80000000ull,0x40000000ull,0x100000000ull,0xC0000000ull,0x7FFE0000ull,0x40000000ull,0};
    mem.write<uint32_t>(c.arg(0)+4,50);
    mem.copyIn(c.arg(0)+8,v,sizeof(v));
    return 1;
    });
  bind("GetProcessMemoryInfo",12,[this](C& c) -> uint32_t {
    const std::vector<uint8_t> z(std::min<uint32_t>(c.arg(2),72),0);
    mem.copyIn(c.arg(1),z.data(),uint32_t(z.size()));
    if(z.size()>=4)
      mem.write<uint32_t>(c.arg(1),uint32_t(z.size()));
    return 1;
    });
  bind("GetModuleFileNameExW",16,[this](C& c) -> uint32_t {
    static const std::string exe = "C:\\Gothic\\System\\Gothic2.exe";
    if(c.arg(3)<=exe.size())
      return 0;
    writeWide(c.arg(2),exe);
    return uint32_t(exe.size());
    });
  // the title of the window of the game, as the one of the program of the player (New Balance looks for it in the window in the front)
  bind("GetWindowTextA",12,[this](C& c) -> uint32_t {
    const int32_t max = int32_t(c.arg(2));
    if(max<=0)
      return 0;
    std::string title = c.arg(0)==GameWindow ? (engine>=3 ? "Gothic II - 2.6 (fix)" : "Gothic - 1.08k_mod") : "";
    if(int32_t(title.size())>=max)
      title.resize(size_t(max-1));
    mem.copyIn(c.arg(1),title.c_str(),uint32_t(title.size()+1));
    return uint32_t(title.size());
    });
  bind("ReadConsoleW",20,constant(0));
  bind("_beginthreadex",0,[this](C&) { return nextHandle += 4; }); // a thread is never run
  bind("_invalid_parameter_noinfo",0,constant(0));
  bind("_errno",0,[this,at = ptr32_t(0)](C&) mutable { if(at==0) at = heap.alloc(16); return at; });
  bind("#20",0,constant(0));                                       // Vdfs32g.dll
  bind("#21",0,constant(0));

  // GDI+ saves screenshots with it: it starts, but there is no picture
  bind("GdiplusStartup",12,[this](C& c) -> uint32_t { mem.write<uint32_t>(c.arg(0),1); return 0; });
  bind("GdiplusShutdown",4,constant(0));
  bind("GdipAlloc",4,[this](C& c) { return heap.alloc(c.arg(0)); });
  bind("GdipFree", 4,[this](C& c) -> uint32_t { heap.free(c.arg(0)); return 0; });
  bind("GdipGetImageEncodersSize",8,[this](C& c) -> uint32_t { mem.write<uint32_t>(c.arg(0),0); mem.write<uint32_t>(c.arg(1),0); return 0; });
  bind("GdipGetImageEncoders",12,constant(1));
  bind("GdipCloneImage",8,constant(1));
  bind("GdipDisposeImage",4,constant(0));
  bind("GdipCreateBitmapFromHBITMAP",12,constant(1));
  bind("GdipSaveImageToFile",16,constant(1));

  // --- files
  // what is in the folder of the game is told as it is: a modification looks for its archives before it starts
  const auto attributes = [this](const std::string& path) -> uint32_t {
    const int k = kindOf(path);
    lastError   = k==0 ? 2 : 0;
    return k==0 ? 0xFFFFFFFFu : k==2 ? 0x10u : 0x80u;
    };
  bind("GetFileAttributesA",4,[this,attributes](C& c) { return attributes(mem.cstr(c.arg(0),1024)); });
  bind("GetFileAttributesW",4,[this,attributes](C& c) { return attributes(wstr(c.arg(0),1024)); });
  bind("PathFileExistsA",4,[this](C& c) -> uint32_t { return kindOf(mem.cstr(c.arg(0),1024))!=0 ? 1 : 0; });
  bind("_access", 0,[this](C& c) -> uint32_t { return kindOf(mem.cstr(c.arg(0),1024))!=0 ? 0 : 0xFFFFFFFFu; });
  bind("_waccess",0,[this](C& c) -> uint32_t { return kindOf(wstr(c.arg(0),1024))!=0 ? 0 : 0xFFFFFFFFu; });
  const auto more = [this,attributes](C& c, const std::string& path) -> uint32_t {      // {attributes, three times, size}: the size is not known
    const uint32_t a = attributes(path);
    if(a==0xFFFFFFFFu)
      return 0;
    const std::vector<uint8_t> z(36,0);
    mem.copyIn(c.arg(2),z.data(),uint32_t(z.size()));
    mem.write<uint32_t>(c.arg(2),a);
    return 1;
    };
  bind("GetFileAttributesExA",12,[this,more](C& c) { return more(c,mem.cstr(c.arg(0),1024)); });
  bind("GetFileAttributesExW",12,[this,more](C& c) { return more(c,wstr(c.arg(0),1024)); });
  const auto file = [this](uint32_t h) -> File* { auto it = files.find(h); return it==files.end() ? nullptr : &it->second; };
  bind("fopen_s",0,[this](C& c) -> uint32_t {
    const auto h = openFile(mem.cstr(c.arg(1),1024),mem.cstr(c.arg(2),16).find_first_of("wa+")!=std::string::npos);
    mem.write<uint32_t>(c.arg(0),h);
    return h==0 ? 2 : 0;                                           // ENOENT
    });
  const auto next = [file](uint32_t h) -> uint32_t {
    auto* f = file(h);
    if(f==nullptr)
      return 0xFFFFFFFFu;
    if(f->pos>=f->data.size()) {
      f->eof = true;
      return 0xFFFFFFFFu;
      }
    return uint8_t(f->data[f->pos++]);
    };
  const auto back = [file](uint32_t ch, uint32_t h) -> uint32_t {
    auto* f = file(h);
    if(f==nullptr || f->pos==0)
      return 0xFFFFFFFFu;
    --f->pos;
    f->eof = false;
    return ch;
    };
  bind("fgetc",  0,[next](C& c) { return next(c.arg(0)); });
  bind("fgetwc", 0,[next](C& c) { return next(c.arg(0))&0xFFFF; });
  bind("ungetc", 0,[back](C& c) { return back(c.arg(0),c.arg(1)); });
  bind("ungetwc",0,[back](C& c) { return back(c.arg(0),c.arg(1))&0xFFFF; });
  bind("fputc",  0,[](C& c) { return c.arg(0)&0xFF;   });
  bind("fputwc", 0,[](C& c) { return c.arg(0)&0xFFFF; });
  bind("fgets",  0,[this,next](C& c) -> uint32_t {
    std::string s;
    while(int32_t(s.size())+1<int32_t(c.arg(1))) {
      const uint32_t ch = next(c.arg(2));
      if(ch>255)
        break;
      s += char(ch);
      if(ch=='\n')
        break;
      }
    if(s.empty())
      return 0;
    mem.copyIn(c.arg(0),s.data(),uint32_t(s.size()));
    mem.write<uint8_t>(c.arg(0)+uint32_t(s.size()),0);
    return c.arg(0);
    });
  bind("_fseeki64",0,[this,file](C& c) -> uint32_t {               // (file, offset of 64 bits, from)
    auto* f = file(c.arg(0));
    if(f==nullptr)
      return 0xFFFFFFFFu;
    const int64_t to   = mem.read<int64_t>(c.s.r[C::ESP]+8);
    const int64_t size = int64_t(f->data.size());
    const int64_t base = c.arg(3)==1 ? int64_t(f->pos) : c.arg(3)==2 ? size : 0;
    if(to<-base || to>INT32_MAX)
      return 0xFFFFFFFFu;
    f->pos = size_t(std::min(base+to,size));
    f->eof = false;
    return 0;
    });
  bind("fgetpos",0,[this,file](C& c) -> uint32_t { auto* f = file(c.arg(0)); if(f==nullptr) return 1; mem.write<uint64_t>(c.arg(1),f->pos); return 0; });
  bind("fsetpos",0,[this,file](C& c) -> uint32_t {
    auto* f = file(c.arg(0));
    if(f==nullptr)
      return 1;
    f->pos = size_t(std::min<uint64_t>(mem.read<uint64_t>(c.arg(1)),f->data.size()));
    f->eof = false;
    return 0;
    });
  // a stream of C++ reads from the buffer of the FILE when there is something in it: always empty, so it asks fgetc
  bind("_get_stream_buffer_pointers",0,[this,at = ptr32_t(0)](C& c) mutable -> uint32_t {
    if(at==0)
      at = heap.alloc(16);
    for(uint32_t i=0; i<3; ++i)
      if(c.arg(1+i)!=0)
        mem.write<uint32_t>(c.arg(1+i),at+i*4);
    return 0;
    });
  bind("GetFileSizeEx",8,[this,file](C& c) -> uint32_t { auto* f = file(c.arg(0)); if(f==nullptr) return 0; mem.write<uint64_t>(c.arg(1),f->data.size()); return 1; });
  }
