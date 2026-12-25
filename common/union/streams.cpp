#include "unionvm.h"

#include <cctype>
#include <cmath>
#include <cstdlib>

using namespace Union;

/// The streams of the C++ library (msvcp140.dll of 32 bits): a stringstream of a plugin is made in the plugin, but its base classes
/// are in the library. Only `char`: the texts of the settings go through them. The offsets are the ones of Visual C++ 2015-2022.

using C = X86Cpu;

namespace {

// std::streambuf
constexpr uint32_t GetFirst = 0x04, PutFirst = 0x08, GetFirstP = 0x0C, PutFirstP = 0x10, GetNext = 0x14, PutNext = 0x18, GetNextP = 0x1C, PutNextP = 0x20,
                   GetCount = 0x24, PutCount = 0x28, GetCountP = 0x2C, PutCountP = 0x30, BufLocale = 0x34;
// its virtual functions
enum Virtual : uint32_t { Overflow = 3, Underflow = 6, Uflow = 7, Xsgetn = 8, Xsputn = 9, Sync = 13 };
// std::ios
constexpr uint32_t State = 0x0C, Except = 0x10, Flags = 0x14, Precision = 0x18, Width = 0x20, Array = 0x28, Calls = 0x2C, Locale = 0x30, Buffer = 0x38, Tied = 0x3C, Fill = 0x40;
constexpr uint32_t Eof = 1, Fail = 2, Bad = 4;
constexpr uint32_t SkipSpace = 0x1, Upper = 0x4, ShowPos = 0x20, Left = 0x40, Octal = 0x400, Hex = 0x800, Scientific = 0x1000, Fixed = 0x2000, BoolText = 0x4000;
constexpr uint32_t End = uint32_t(-1);

}

void Vm::setupStreams() {
  // the ios of an istream or of an ostream is a virtual base: its place is in the table that the object begins with
  const auto ios = [this](ptr32_t stream) { return stream+mem.read<uint32_t>(mem.read<uint32_t>(stream)+4); };
  const auto virtualCall = [this](ptr32_t object, uint32_t n, std::vector<uint32_t> args) {
    return call(mem.read<uint32_t>(mem.read<uint32_t>(object)+n*4),object,0,args);
    };
  const auto setState = [this](ptr32_t i, uint32_t bits) {
    const uint32_t s = (mem.read<uint32_t>(i+State)|bits|(mem.read<uint32_t>(i+Buffer)==0 ? Bad : 0))&0x17;
    mem.write<uint32_t>(i+State,s);
    if((s&mem.read<uint32_t>(i+Except))!=0)
      throw Fault("an error of a stream of the plugin");
    };
  const auto init = [this,setState](ptr32_t i, ptr32_t buffer) {
    mem.write<uint32_t>(i+State,0);
    mem.write<uint32_t>(i+Except,0);
    mem.write<uint32_t>(i+Flags,0x201);                    // skipws, dec
    mem.write<uint64_t>(i+Precision,6);
    mem.write<uint64_t>(i+Width,0);
    mem.write<uint32_t>(i+Array,0);
    mem.write<uint32_t>(i+Calls,0);
    mem.write<uint32_t>(i+Locale,0);
    mem.write<uint32_t>(i+Buffer,buffer);
    mem.write<uint32_t>(i+Tied,0);
    mem.write<uint8_t> (i+Fill,' ');
    if(buffer==0)
      setState(i,Bad);
    };

  // --- the buffer
  const auto available = [this](ptr32_t b, uint32_t next, uint32_t count) -> int32_t {
    return mem.read<uint32_t>(mem.read<uint32_t>(b+next))==0 ? 0 : mem.read<int32_t>(mem.read<uint32_t>(b+count));
    };
  // the place of the next character, and the one after it is the next
  const auto step = [this](ptr32_t b, uint32_t next, uint32_t count) {
    const ptr32_t n = mem.read<uint32_t>(b+next), k = mem.read<uint32_t>(b+count), at = mem.read<uint32_t>(n);
    mem.write<uint32_t>(n,at+1);
    mem.write<int32_t> (k,mem.read<int32_t>(k)-1);
    return at;
    };
  const auto get = [this,available,virtualCall](ptr32_t b) -> uint32_t {
    return available(b,GetNextP,GetCountP)>0 ? mem.read<uint8_t>(mem.read<uint32_t>(mem.read<uint32_t>(b+GetNextP))) : virtualCall(b,Underflow,{});
    };
  const auto bump = [this,available,virtualCall,step](ptr32_t b) -> uint32_t {
    return available(b,GetNextP,GetCountP)>0 ? mem.read<uint8_t>(step(b,GetNextP,GetCountP)) : virtualCall(b,Uflow,{});
    };
  const auto put = [this,available,virtualCall,step](ptr32_t b, uint8_t ch) -> uint32_t {
    if(available(b,PutNextP,PutCountP)<=0)
      return virtualCall(b,Overflow,{ch});
    mem.write<uint8_t>(step(b,PutNextP,PutCountP),ch);
    return ch;
    };

  for(auto* name:{"??0?$basic_streambuf@DU?$char_traits@D@std@@@std@@IAE@XZ","?_Init@?$basic_streambuf@DU?$char_traits@D@std@@@std@@IAEXXZ"})
  bind(name,0,[this](C& c) {
    const ptr32_t b = c.s.r[C::ECX];
    for(uint32_t i=GetFirst; i<=BufLocale; i+=4)
      mem.write<uint32_t>(b+i,0);
    const std::pair<uint32_t,uint32_t> own[] = {{GetFirstP,GetFirst},{PutFirstP,PutFirst},{GetNextP,GetNext},{PutNextP,PutNext},{GetCountP,GetCount},{PutCountP,PutCount}};
    for(auto [p,v]:own)
      mem.write<uint32_t>(b+p,b+v);
    return b;
    });
  const auto constant = [](uint32_t v) { return [v](C&) { return v; }; };
  bind("??1?$basic_streambuf@DU?$char_traits@D@std@@@std@@UAE@XZ",0,constant(0));
  bind("?_Lock@?$basic_streambuf@DU?$char_traits@D@std@@@std@@UAEXXZ",0,constant(0));
  bind("?_Unlock@?$basic_streambuf@DU?$char_traits@D@std@@@std@@UAEXXZ",0,constant(0));
  bind("?imbue@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAEXABVlocale@2@@Z",4,constant(0));
  bind("?sync@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAEHXZ",0,constant(0));
  bind("?setbuf@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAEPAV12@PAD_J@Z",12,[](C& c) { return c.s.r[C::ECX]; });
  bind("?showmanyc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAE_JXZ",0,[](C& c) { c.s.r[C::EDX] = 0; return 0u; });
  bind("?_Pninc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@IAEPADXZ",0,[step](C& c) { return step(c.s.r[C::ECX],PutNextP,PutCountP); });
  bind("?sgetc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QAEHXZ",0,[get](C& c) { return get(c.s.r[C::ECX]); });
  bind("?sbumpc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QAEHXZ",0,[bump](C& c) { return bump(c.s.r[C::ECX]); });
  bind("?snextc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QAEHXZ",0,[get,bump](C& c) { const ptr32_t b = c.s.r[C::ECX]; return bump(b)==End ? End : get(b); });
  bind("?sputc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QAEHD@Z",4,[put](C& c) { return put(c.s.r[C::ECX],uint8_t(c.arg(0))); });
  bind("?uflow@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAEHXZ",0,[this,virtualCall,step](C& c) {
    const ptr32_t b = c.s.r[C::ECX];
    return virtualCall(b,Underflow,{})==End ? End : uint32_t(mem.read<uint8_t>(step(b,GetNextP,GetCountP)));
    });
  // (text, count of 64 bits): the count that was done, of 64 bits
  bind("?sputn@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QAE_JPBD_J@Z",12,[virtualCall](C& c) {
    c.s.r[C::EDX] = 0;
    return virtualCall(c.s.r[C::ECX],Xsputn,{c.arg(0),c.arg(1),c.arg(2)});
    });
  bind("?xsputn@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAE_JPBD_J@Z",12,[this,put](C& c) {
    const ptr32_t b = c.s.r[C::ECX], from = c.arg(0);
    const uint32_t n = c.arg(1);
    uint32_t i = 0;
    while(i<n && put(b,mem.read<uint8_t>(from+i))!=End)
      ++i;
    c.s.r[C::EDX] = 0;
    return i;
    });
  bind("?xsgetn@?$basic_streambuf@DU?$char_traits@D@std@@@std@@MAE_JPAD_J@Z",12,[this,bump](C& c) {
    const ptr32_t b = c.s.r[C::ECX], to = c.arg(0);
    const uint32_t n = c.arg(1);
    uint32_t i = 0;
    for(; i<n; ++i) {
      const uint32_t v = bump(b);
      if(v==End)
        break;
      mem.write<uint8_t>(to+i,uint8_t(v));
      }
    c.s.r[C::EDX] = 0;
    return i;
    });

  // --- ios, istream, ostream
  bind("??0?$basic_ios@DU?$char_traits@D@std@@@std@@IAE@XZ",0,[](C& c) { return c.s.r[C::ECX]; });
  bind("??1?$basic_iostream@DU?$char_traits@D@std@@@std@@UAE@XZ",0,constant(0));
  for(auto* n:{"??1?$basic_ios@DU?$char_traits@D@std@@@std@@UAE@XZ","??1?$basic_istream@DU?$char_traits@D@std@@@std@@UAE@XZ","??1?$basic_ostream@DU?$char_traits@D@std@@@std@@UAE@XZ"})
    bind(n,0,constant(0));
  // (buffer, isstd, the object is not a base)
  bind("??0?$basic_istream@DU?$char_traits@D@std@@@std@@QAE@PAV?$basic_streambuf@DU?$char_traits@D@std@@@1@_N@Z",12,[this,ios,init](C& c) {
    const ptr32_t s = c.s.r[C::ECX];
    if(c.arg(2)!=0)
      throw Fault("a stream of the plugin is made in a way that is not known");
    mem.write<uint64_t>(s+8,0);                            // the count of the characters
    init(ios(s),c.arg(0));
    return s;
    });
  bind("??0?$basic_ostream@DU?$char_traits@D@std@@@std@@QAE@PAV?$basic_streambuf@DU?$char_traits@D@std@@@1@_N@Z",12,[ios,init](C& c) {
    const ptr32_t s = c.s.r[C::ECX];
    if(c.arg(2)!=0)
      throw Fault("a stream of the plugin is made in a way that is not known");
    init(ios(s),c.arg(0));
    return s;
    });
  // an iostream: the istream at its begin, the ostream after it, one ios for both. (buffer, the object is not a base)
  bind("??0?$basic_iostream@DU?$char_traits@D@std@@@std@@QAE@PAV?$basic_streambuf@DU?$char_traits@D@std@@@1@@Z",8,[this,ios,init](C& c) {
    const ptr32_t s = c.s.r[C::ECX];
    if(c.arg(1)!=0)
      throw Fault("a stream of the plugin is made in a way that is not known");
    mem.write<uint64_t>(s+8,0);
    init(ios(s),c.arg(0));
    return s;
    });
  bind("?setstate@?$basic_ios@DU?$char_traits@D@std@@@std@@QAEXH_N@Z",8,[setState](C& c) { setState(c.s.r[C::ECX],c.arg(0)); return 0u; });
  bind("?clear@?$basic_ios@DU?$char_traits@D@std@@@std@@QAEXH_N@Z",8,[this,setState](C& c) { mem.write<uint32_t>(c.s.r[C::ECX]+State,0); setState(c.s.r[C::ECX],c.arg(0)); return 0u; });
  bind("?widen@?$basic_ios@DU?$char_traits@D@std@@@std@@QBEDD@Z",4,[](C& c) { return c.arg(0)&0xFF; });
  bind("?uncaught_exception@std@@YA_NXZ",0,constant(0));
  bind("?flush@?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV12@XZ",0,[this,ios,virtualCall](C& c) {
    if(const auto b = mem.read<uint32_t>(ios(c.s.r[C::ECX])+Buffer))
      virtualCall(b,Sync,{});
    return c.s.r[C::ECX];
    });
  bind("?_Osfx@?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEXXZ",0,constant(0));

  const auto skipSpace = [get,bump](ptr32_t b) {
    for(uint32_t v=get(b); v!=End && std::isspace(int(v)); v=get(b))
      bump(b);
    return get(b)!=End;
    };
  // the begin of a reading: false when there is nothing to read
  const auto prefix = [this,skipSpace,setState](ptr32_t i, bool raw) {
    if(mem.read<uint32_t>(i+State)!=0) {
      setState(i,Fail);
      return false;
      }
    if(!raw && (mem.read<uint32_t>(i+Flags)&SkipSpace)!=0 && !skipSpace(mem.read<uint32_t>(i+Buffer))) {
      setState(i,Fail|Eof);
      return false;
      }
    return true;
    };
  bind("?_Ipfx@?$basic_istream@DU?$char_traits@D@std@@@std@@QAE_N_N@Z",4,[ios,prefix](C& c) -> uint32_t { return prefix(ios(c.s.r[C::ECX]),(c.arg(0)&0xFF)!=0) ? 1 : 0; });

  // a number of the text, "" when there is none
  const auto word = [this,ios,prefix,get,bump,setState](ptr32_t s, bool real) {
    const ptr32_t i = ios(s);
    std::string   t;
    if(!prefix(i,false))
      return t;
    const ptr32_t b    = mem.read<uint32_t>(i+Buffer);
    const bool    hex  = !real && (mem.read<uint32_t>(i+Flags)&Hex)!=0;
    uint32_t      v    = get(b);
    bool          dot  = false, power = false;
    for(; v!=End && t.size()<64; v=get(b)) {
      const char ch    = char(v);
      const bool after = t.empty() || (power && (t.back()=='e' || t.back()=='E'));
      if(std::isdigit(int(v)) || (after && (ch=='-' || ch=='+')) || (hex && std::isxdigit(int(v))))
        t += ch;
      else if(real && ch=='.' && !dot && !power) {
        dot = true;
        t  += ch;
        }
      else if(real && (ch=='e' || ch=='E') && !power && !t.empty()) {
        power = true;
        t    += ch;
        }
      else
        break;
      bump(b);
      }
    if(v==End)
      setState(i,Eof);
    if(t.empty() || t=="-" || t=="+" || t==".") {
      setState(i,Fail);
      t.clear();
      }
    return t;
    };
  bind("??5?$basic_istream@DU?$char_traits@D@std@@@std@@QAEAAV01@AAH@Z",4,[this,word,ios](C& c) {
    const ptr32_t s = c.s.r[C::ECX], to = c.arg(0);
    const bool    hex = (mem.read<uint32_t>(ios(s)+Flags)&Hex)!=0;
    const auto    t = word(s,false);
    mem.write<int32_t>(to,t.empty() ? 0 : int32_t(std::strtol(t.c_str(),nullptr,hex ? 16 : 10)));
    return s;
    });
  bind("??5?$basic_istream@DU?$char_traits@D@std@@@std@@QAEAAV01@AAM@Z",4,[this,word](C& c) {
    const ptr32_t s = c.s.r[C::ECX], to = c.arg(0);
    const auto    t = word(s,true);
    mem.write<float>(to,t.empty() ? 0.f : float(std::strtod(t.c_str(),nullptr)));
    return s;
    });
  bind("??5?$basic_istream@DU?$char_traits@D@std@@@std@@QAEAAV01@AA_N@Z",4,[this,word,ios,prefix,get,bump,setState](C& c) {
    const ptr32_t s = c.s.r[C::ECX], to = c.arg(0), i = ios(s);
    if((mem.read<uint32_t>(i+Flags)&BoolText)==0) {
      const auto t = word(s,false);
      const long v = std::strtol(t.c_str(),nullptr,10);
      mem.write<uint8_t>(to,v!=0 ? 1 : 0);
      if(!t.empty() && v!=0 && v!=1)
        setState(i,Fail);
      return s;
      }
    std::string t;
    if(prefix(i,false)) {
      const ptr32_t b = mem.read<uint32_t>(i+Buffer);
      for(uint32_t v=get(b); v!=End && std::isalpha(int(v)) && t.size()<8; v=get(b))
        t += char(bump(b));
      if(t!="true" && t!="false")
        setState(i,Fail);
      }
    mem.write<uint8_t>(to,t=="true" ? 1 : 0);
    return s;
    });

  const auto write = [this,ios,put,setState](ptr32_t s, const std::string& t) {
    const ptr32_t i = ios(s);
    if(mem.read<uint32_t>(i+State)!=0)
      return;
    const ptr32_t b     = mem.read<uint32_t>(i+Buffer);
    const auto    width = mem.read<uint32_t>(i+Width);
    const bool    left  = (mem.read<uint32_t>(i+Flags)&Left)!=0;
    const std::string pad(width>t.size() && width<4096 ? width-t.size() : 0,char(mem.read<uint8_t>(i+Fill)));
    mem.write<uint64_t>(i+Width,0);
    for(char ch:left ? t+pad : pad+t)
      if(put(b,uint8_t(ch))==End) {
        setState(i,Bad);
        return;
        }
    };
  // the other numbers without a sign, one of 16 bits, and a double
  for(auto* n:{"??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@I@Z","??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@K@Z","??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@G@Z"})
    bind(n,4,[this,write,ios,small = n[std::string(n).size()-3]=='G'](C& c) {
      const ptr32_t s = c.s.r[C::ECX];
      char t[32];
      std::snprintf(t,sizeof(t),(mem.read<uint32_t>(ios(s)+Flags)&Hex)!=0 ? "%x" : "%u",small ? c.arg(0)&0xFFFF : c.arg(0));
      write(s,t);
      return s;
      });
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@N@Z",8,[this,write,ios](C& c) {
    const ptr32_t  s = c.s.r[C::ECX], i = ios(s);
    const uint32_t f = mem.read<uint32_t>(i+Flags);
    char t[400];
    std::snprintf(t,sizeof(t),(f&Fixed)!=0 ? "%.*f" : (f&Scientific)!=0 ? "%.*e" : "%.*g",int(std::min<uint32_t>(mem.read<uint32_t>(i+Precision),20)),mem.read<double>(c.s.r[C::ESP]+4));
    write(s,t);
    return s;
    });
  // endl, hex and the like: a function that gets the stream, or its ios
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@P6AAAV01@AAV01@@Z@Z",4,[this](C& c) { call(c.arg(0),0,0,{c.s.r[C::ECX]}); return c.s.r[C::ECX]; });
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@P6AAAVios_base@1@AAV21@@Z@Z",4,[this,ios](C& c) { call(c.arg(0),0,0,{ios(c.s.r[C::ECX])}); return c.s.r[C::ECX]; });
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@PAV?$basic_streambuf@DU?$char_traits@D@std@@@1@@Z",4,[this,ios,get,bump,put](C& c) {
    const ptr32_t s = c.s.r[C::ECX], from = c.arg(0), to = mem.read<uint32_t>(ios(s)+Buffer);
    if(from!=0 && to!=0)
      while(get(from)!=End && put(to,uint8_t(bump(from)))!=End)
        ;
    return s;
    });
  bind("?put@?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV12@D@Z",4,[write](C& c) { write(c.s.r[C::ECX],std::string(1,char(c.arg(0)))); return c.s.r[C::ECX]; });
  bind("?read@?$basic_istream@DU?$char_traits@D@std@@@std@@QAEAAV12@PAD_J@Z",12,[this,ios,prefix,setState,virtualCall](C& c) {
    const ptr32_t s = c.s.r[C::ECX], i = ios(s);
    if(prefix(i,true)) {
      const uint32_t n = virtualCall(mem.read<uint32_t>(i+Buffer),Xsgetn,{c.arg(0),c.arg(1),c.arg(2)});
      mem.write<uint64_t>(s+8,n);
      if(n!=c.arg(1))
        setState(i,Eof|Fail);
      }
    return s;
    });
  // {pointer to a function (ios, number of 64 bits), pad, number}: what setw and setprecision give, the function is a trap
  const auto manipulator = [this](const char* name, const char* inner, uint32_t field) {
    bind(inner,0,[this,field](C& c) -> uint32_t { mem.write<uint64_t>(c.arg(0)+field,uint64_t(c.arg(1))|(uint64_t(c.arg(2))<<32)); return 0; });
    bind(name,0,[this,at = std::string(inner)](C& c) -> uint32_t {
      mem.write<uint32_t>(c.arg(0),importOf("HOST",at));
      mem.write<uint32_t>(c.arg(0)+8,c.arg(1));
      mem.write<uint32_t>(c.arg(0)+12,c.arg(2));
      return c.arg(0);
      });
    };
  manipulator("?setw@std@@YA?AU?$_Smanip@_J@1@_J@Z",        "std::setw",        Width);
  manipulator("?setprecision@std@@YA?AU?$_Smanip@_J@1@_J@Z","std::setprecision",Precision);
  // the letters of a file are the letters of the text
  bind("?always_noconv@codecvt_base@std@@QBE_NXZ",0,constant(1));
  bind("?_Getcat@?$codecvt@DDU_Mbstatet@@@std@@SAIPAPBVfacet@locale@2@PBV42@@Z",0,[this,at = std::make_shared<ptr32_t>(0)](C& c) -> uint32_t {
    if(c.arg(0)==0)
      return 2;
    if(*at==0) {
      // nothing is inside: its functions are the ones of this list. The table is for the count of the references
      const ptr32_t table = heap.alloc(256), nothing = importOf("MSVCP140.DLL","?_Incref@facet@locale@std@@QAEXXZ");
      for(uint32_t i=0; i<64; ++i)
        mem.write<uint32_t>(table+i*4,nothing);
      *at = heap.alloc(64);
      mem.write<uint32_t>(*at,table);
      mem.write<uint32_t>(*at+4,0x1000);
      }
    mem.write<uint32_t>(c.arg(0),*at);
    return 2;
    });
  for(auto* n:{"?in@?$codecvt@DDU_Mbstatet@@@std@@QBEHAAU_Mbstatet@@PBD1AAPBDPAD3AAPAD@Z","?out@?$codecvt@DDU_Mbstatet@@@std@@QBEHAAU_Mbstatet@@PBD1AAPBDPAD3AAPAD@Z"})
    bind(n,28,constant(3));
  bind("?unshift@?$codecvt@DDU_Mbstatet@@@std@@QBEHAAU_Mbstatet@@PAD1AAPAD@Z",16,constant(3));
  bind("?getloc@?$basic_streambuf@DU?$char_traits@D@std@@@std@@QBE?AVlocale@2@XZ",4,[this](C& c) {
    mem.write<uint32_t>(c.arg(0),0);
    mem.write<uint32_t>(c.arg(0)+4,windows["?_Init@locale@std@@CAPAV_Locimp@12@XZ"].fn(c));
    return c.arg(0);
    });
  bind("??Bid@locale@std@@QAEIXZ",0,constant(1));
  // a file through a stream: 2 is ios_base::out
  bind("?_Fiopen@std@@YAPAU_iobuf@@PBDHH@Z", 0,[this](C& c) { return openFile(mem.cstr(c.arg(0),1024),(c.arg(1)&2)!=0); });
  bind("?_Fiopen@std@@YAPAU_iobuf@@PB_WHH@Z",0,[this](C& c) { return openFile(wstr(c.arg(0),1024),(c.arg(1)&2)!=0); });
  // a place in a stream is {offset of 64 bits, place of a file, state}
  bind("?tellg@?$basic_istream@DU?$char_traits@D@std@@@std@@QAE?AV?$fpos@U_Mbstatet@@@2@XZ",4,[this](C& c) {
    mem.write<uint64_t>(c.arg(0),uint64_t(-1)); mem.write<uint64_t>(c.arg(0)+8,0); mem.write<uint64_t>(c.arg(0)+16,0);
    return c.arg(0);
    });
  bind("?seekg@?$basic_istream@DU?$char_traits@D@std@@@std@@QAEAAV12@_JH@Z",12,[](C& c) { return c.s.r[C::ECX]; });
  bind("?_Xinvalid_argument@std@@YAXPBD@Z",0,[](C&) -> uint32_t { throw Fault("the plugin has given a wrong value"); });

  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@H@Z",4,[this,write,ios](C& c) {
    const ptr32_t  s = c.s.r[C::ECX];
    const uint32_t f = mem.read<uint32_t>(ios(s)+Flags), v = c.arg(0);
    char t[32];
    if((f&Hex)!=0)
      std::snprintf(t,sizeof(t),(f&Upper)!=0 ? "%X" : "%x",v);
    else if((f&Octal)!=0)
      std::snprintf(t,sizeof(t),"%o",v);
    else
      std::snprintf(t,sizeof(t),(f&ShowPos)!=0 ? "%+d" : "%d",int(v));
    write(s,t);
    return s;
    });
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@M@Z",4,[this,write,ios](C& c) {
    const ptr32_t  s = c.s.r[C::ECX], i = ios(s);
    const uint32_t f = mem.read<uint32_t>(i+Flags);
    const int      p = int(std::min<uint32_t>(mem.read<uint32_t>(i+Precision),20));
    const double   v = double(mem.read<float>(c.s.r[C::ESP]+4));
    char t[80];
    std::snprintf(t,sizeof(t),(f&Fixed)!=0 ? "%.*f" : (f&Scientific)!=0 ? "%.*e" : "%.*g",p,v);
    write(s,t);
    return s;
    });
  bind("??6?$basic_ostream@DU?$char_traits@D@std@@@std@@QAEAAV01@_N@Z",4,[this,write,ios](C& c) {
    const ptr32_t s = c.s.r[C::ECX];
    const bool    v = (c.arg(0)&0xFF)!=0;
    write(s,(mem.read<uint32_t>(ios(s)+Flags)&BoolText)!=0 ? (v ? "true" : "false") : (v ? "1" : "0"));
    return s;
    });
  }
