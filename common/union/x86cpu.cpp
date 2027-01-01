#include "x86cpu.h"

#include <algorithm>
#include <bit>
#include <cmath>
#include <limits>
#include <type_traits>

using namespace Union;

void X86Cpu::unknown(const char* what) const {
  std::string s = std::string("unknown instruction (")+what+") at "+hex(begin)+":";
  for(uint32_t i=0; i<8 && mem.isMapped(begin+i); ++i) {
    char b[8];
    std::snprintf(b,sizeof(b)," %02X",mem.read<uint8_t>(begin+i));
    s += b;
    }
  throw Fault(s);
  }

template<class T>
T X86Cpu::getReg(uint8_t i) const {
  if constexpr(sizeof(T)==1)
    return T(i<4 ? s.r[i] : s.r[i-4]>>8);
  else
    return T(s.r[i]);
  }

template<class T>
void X86Cpu::setReg(uint8_t i, T v) {
  if constexpr(sizeof(T)==1) {
    if(i<4)
      s.r[i]   = (s.r[i]&~0xFFu)|v;
    else
      s.r[i-4] = (s.r[i-4]&~0xFF00u)|(uint32_t(v)<<8);
    }
  else if constexpr(sizeof(T)==2)
    s.r[i] = (s.r[i]&0xFFFF0000u)|v;
  else
    s.r[i] = v;
  }

template<class T>
UNION_INLINE void X86Cpu::szp(T v) {
  s.zf = v==0;
  s.sf = (v>>(sizeof(T)*8-1))&1;
  s.pb = uint8_t(v);
  }

template<class T>
UNION_INLINE T X86Cpu::aluNow(uint8_t op, T a, T b) {
  constexpr uint32_t sh = sizeof(T)*8-1;
  T r = 0;
  switch(op) {
    case 0: case 2: {                         // add, adc
      const uint64_t c = (op==2 && s.cf) ? 1 : 0;
      const uint64_t w = uint64_t(a)+uint64_t(b)+c;
      r    = T(w);
      s.cf = (w>>(sizeof(T)*8))&1;
      s.of = (T((a^r)&(b^r))>>sh)&1;
      s.af = ((a^b^r)>>4)&1;
      break;
      }
    case 3: case 5: case 7: {                 // sbb, sub, cmp
      const uint64_t c = (op==3 && s.cf) ? 1 : 0;
      const uint64_t w = uint64_t(a)-uint64_t(b)-c;
      r    = T(w);
      s.cf = uint64_t(a)<uint64_t(b)+c;
      s.of = (T((a^b)&(a^r))>>sh)&1;
      s.af = ((a^b^r)>>4)&1;
      break;
      }
    case 1: r = T(a|b); s.cf = s.of = s.af = false; break;
    case 4: r = T(a&b); s.cf = s.of = s.af = false; break;
    case 6: r = T(a^b); s.cf = s.of = s.af = false; break;
    }
  szp<T>(r);
  return r;
  }

template<class T>
T X86Cpu::alu(uint8_t op, T a, T b) {
  return aluNow<T>(op,a,b);
  }

UNION_INLINE bool X86Cpu::cond(uint8_t c) const {
  bool r = false;
  switch(c>>1) {
    case 0: r = s.of; break;
    case 1: r = s.cf; break;
    case 2: r = s.zf; break;
    case 3: r = s.cf || s.zf; break;
    case 4: r = s.sf; break;
    case 5: r = s.pf(); break;
    case 6: r = s.sf!=s.of; break;
    case 7: r = s.zf || s.sf!=s.of; break;
    }
  return (c&1) ? !r : r;
  }

/// The instructions that are nearly everything in the code of a compiler, 32 bits and without a prefix. `p` is the instruction and
/// at least 16 bytes. false: nothing was done, step() does it
UNION_INLINE bool X86Cpu::quick(const uint8_t* p) {
  const auto u32 = [](const uint8_t* a) UNION_INLINE_L { uint32_t v; std::memcpy(&v,a,4); return v; };
  const auto s8  = [](const uint8_t* a) UNION_INLINE_L { return uint32_t(int32_t(int8_t(*a))); };
  // modrm at q, the address in `ea`, q is after it
  const uint8_t* q  = p+1;
  uint32_t       ea = 0;
  uint8_t        mod = 0, reg = 0, rm = 0;
  const auto decode = [&]() UNION_INLINE_L {
    const uint8_t b = *q++;
    mod = b>>6;
    reg = (b>>3)&7;
    rm  = b&7;
    if(mod==3)
      return;
    if(rm==4) {
      const uint8_t sib = *q++;
      const uint8_t idx = (sib>>3)&7, base = sib&7;
      if(base==5 && mod==0) { ea = u32(q); q += 4; }
      else                    ea = s.r[base];
      if(idx!=4)
        ea += s.r[idx]<<(sib>>6);
      }
    else if(rm==5 && mod==0) { ea = u32(q); q += 4; }
    else                       ea = s.r[rm];
    if(mod==1)      { ea += s8(q); ++q; }
    else if(mod==2) { ea += u32(q); q += 4; }
    };
  const ptr32_t from = s.eip;
  // eip is after the instruction before the memory is touched, as in step(): a fault tells the same place
  const auto done = [&]() UNION_INLINE_L { s.eip = from+uint32_t(q-p); };
  const auto load = [&]() UNION_INLINE_L { return mod==3 ? s.r[rm] : mem.read<uint32_t>(ea); };

  const uint8_t op = p[0];
  begin = from;
  switch(op) {
    case 0x8B: decode(); done(); s.r[reg] = load(); return true;
    case 0x89: decode(); done(); if(mod==3) s.r[rm] = s.r[reg]; else mem.write<uint32_t>(ea,s.r[reg]); return true;
    case 0x8D: decode(); done(); s.r[reg] = ea; return true;
    case 0x8A: {
      decode(); done();
      setReg<uint8_t>(reg,mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea));
      return true;
      }
    case 0x88: {
      decode(); done();
      if(mod==3) setReg<uint8_t>(rm,getReg<uint8_t>(reg)); else mem.write<uint8_t>(ea,getReg<uint8_t>(reg));
      return true;
      }
    case 0x50: case 0x51: case 0x52: case 0x53: case 0x54: case 0x55: case 0x56: case 0x57: {
      const uint32_t v = s.r[op&7];
      s.eip = from+1;
      push(v);
      return true;
      }
    case 0x58: case 0x59: case 0x5A: case 0x5B: case 0x5C: case 0x5D: case 0x5E: case 0x5F: {
      s.eip = from+1;
      const uint32_t v = pop();
      s.r[op&7] = v;
      return true;
      }
    case 0x03: case 0x0B: case 0x23: case 0x2B: case 0x33: decode(); done(); s.r[reg] = aluNow<uint32_t>(op>>3,s.r[reg],load()); return true;
    case 0x3B: decode(); done(); aluNow<uint32_t>(7,s.r[reg],load()); return true;
    case 0x39: decode(); done(); aluNow<uint32_t>(7,load(),s.r[reg]); return true;
    case 0x85: decode(); done(); aluNow<uint32_t>(4,load(),s.r[reg]); return true;
    case 0x84: decode(); done(); aluNow<uint8_t>(4,mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea),getReg<uint8_t>(reg)); return true;
    case 0x83: {
      decode();
      const uint32_t i = s8(q);
      ++q;
      done();
      const uint32_t r = aluNow<uint32_t>(reg,load(),i);
      if(reg!=7) {
        if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
        }
      return true;
      }
    case 0xC7: {
      decode();
      if(reg!=0)
        return false;
      const uint32_t i = u32(q);
      q += 4;
      done();
      if(mod==3) s.r[rm] = i; else mem.write<uint32_t>(ea,i);
      return true;
      }
    case 0x40: case 0x41: case 0x42: case 0x43: case 0x44: case 0x45: case 0x46: case 0x47:
    case 0x48: case 0x49: case 0x4A: case 0x4B: case 0x4C: case 0x4D: case 0x4E: case 0x4F: {
      const bool c = s.cf;
      s.r[op&7] = aluNow<uint32_t>(op<0x48 ? 0 : 5,s.r[op&7],1);
      s.cf  = c;
      s.eip = from+1;
      return true;
      }
    case 0xB8: case 0xB9: case 0xBA: case 0xBB: case 0xBC: case 0xBD: case 0xBE: case 0xBF: s.r[op&7] = u32(p+1); s.eip = from+5; return true;
    case 0x68: s.eip = from+5; push(u32(p+1)); return true;
    case 0x6A: s.eip = from+2; push(s8(p+1));  return true;
    case 0x70: case 0x71: case 0x72: case 0x73: case 0x74: case 0x75: case 0x76: case 0x77:
    case 0x78: case 0x79: case 0x7A: case 0x7B: case 0x7C: case 0x7D: case 0x7E: case 0x7F:
      s.eip = from+2+(cond(op&15) ? s8(p+1) : 0);
      return true;
    case 0xEB: s.eip = from+2+s8(p+1); return true;
    case 0xE8: s.eip = from+5; branch(from+5+u32(p+1),true);  return true;
    case 0xE9: s.eip = from+5; branch(from+5+u32(p+1),false); return true;
    case 0xC3: ret(0); return true;
    case 0x0F: {
      const uint8_t o2 = p[1];
      if(o2>=0x80 && o2<=0x8F) {
        s.eip = from+6+(cond(o2&15) ? u32(p+2) : 0);
        return true;
        }
      if(o2==0xB6 || o2==0xB7) {
        ++q;
        decode();
        done();
        if(o2==0xB6) s.r[reg] = mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea);
        else         s.r[reg] = mod==3 ? (s.r[rm]&0xFFFF)    : mem.read<uint16_t>(ea);
        return true;
        }
      ++q;
      if(o2>=0x90 && o2<=0x9F) {                // setcc
        decode(); done();
        const uint8_t v = cond(o2&15) ? 1 : 0;
        if(mod==3) setReg<uint8_t>(rm,v); else mem.write<uint8_t>(ea,v);
        return true;
        }
      if(o2>=0x40 && o2<=0x4F) {                // cmovcc reads its memory always
        decode(); done();
        const uint32_t v = load();
        if(cond(o2&15))
          s.r[reg] = v;
        return true;
        }
      switch(o2) {
        case 0xBE: decode(); done(); s.r[reg] = uint32_t(int32_t(int8_t(mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea)))); return true;
        case 0xBF: decode(); done(); s.r[reg] = uint32_t(int32_t(int16_t(mod==3 ? uint16_t(s.r[rm])   : mem.read<uint16_t>(ea)))); return true;
        case 0xAF: {
          decode(); done();
          const int64_t w = int64_t(int32_t(s.r[reg]))*int32_t(load());
          s.r[reg] = uint32_t(w);
          s.cf = s.of = w!=int32_t(w);
          return true;
          }
        case 0x1F: decode(); done(); return true;
        case 0x10: case 0x28: decode(); done(); s.xmm[reg] = mod==3 ? s.xmm[rm] : mem.read<Xmm>(ea); return true;
        case 0x11: case 0x29: decode(); done(); if(mod==3) s.xmm[rm] = s.xmm[reg]; else mem.write<Xmm>(ea,s.xmm[reg]); return true;
        case 0x57: {
          decode(); done();
          const Xmm v = mod==3 ? s.xmm[rm] : mem.read<Xmm>(ea);
          s.xmm[reg].q[0] ^= v.q[0];
          s.xmm[reg].q[1] ^= v.q[1];
          return true;
          }
        default: return false;
        }
      }
    case 0x01: case 0x09: case 0x21: case 0x29: case 0x31: {
      decode(); done();
      const uint32_t r = aluNow<uint32_t>(op>>3,load(),s.r[reg]);
      if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
      return true;
      }
    case 0x38: decode(); done(); aluNow<uint8_t>(7,mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea),getReg<uint8_t>(reg)); return true;
    case 0x3A: decode(); done(); aluNow<uint8_t>(7,getReg<uint8_t>(reg),mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea)); return true;
    case 0x32: { decode(); done(); const uint8_t r = aluNow<uint8_t>(6,getReg<uint8_t>(reg),mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea)); setReg<uint8_t>(reg,r); return true; }
    case 0x05: case 0x0D: case 0x25: case 0x2D: case 0x35: s.eip = from+5; s.r[EAX] = aluNow<uint32_t>(op>>3,s.r[EAX],u32(p+1)); return true;
    case 0x3D: s.eip = from+5; aluNow<uint32_t>(7,s.r[EAX],u32(p+1));             return true;
    case 0xA9: s.eip = from+5; aluNow<uint32_t>(4,s.r[EAX],u32(p+1));             return true;
    case 0x3C: s.eip = from+2; aluNow<uint8_t>(7,uint8_t(s.r[EAX]),p[1]);         return true;
    case 0xA8: s.eip = from+2; aluNow<uint8_t>(4,uint8_t(s.r[EAX]),p[1]);         return true;
    case 0x81: {
      decode();
      const uint32_t i = u32(q);
      q += 4;
      done();
      const uint32_t r = aluNow<uint32_t>(reg,load(),i);
      if(reg!=7) {
        if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
        }
      return true;
      }
    case 0x80: {
      decode();
      const uint8_t i = *q++;
      done();
      const uint8_t r = aluNow<uint8_t>(reg,mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea),i);
      if(reg!=7) {
        if(mod==3) setReg<uint8_t>(rm,r); else mem.write<uint8_t>(ea,r);
        }
      return true;
      }
    case 0xC6: {
      decode();
      if(reg!=0)
        return false;
      const uint8_t i = *q++;
      done();
      if(mod==3) setReg<uint8_t>(rm,i); else mem.write<uint8_t>(ea,i);
      return true;
      }
    case 0xF6: {
      decode();
      if(reg!=0)
        return false;
      const uint8_t i = *q++;
      done();
      aluNow<uint8_t>(4,mod==3 ? getReg<uint8_t>(rm) : mem.read<uint8_t>(ea),i);
      return true;
      }
    case 0xF7: {
      decode();
      if(reg==0) {
        const uint32_t i = u32(q);
        q += 4;
        done();
        aluNow<uint32_t>(4,load(),i);
        return true;
        }
      if(reg!=2 && reg!=3)
        return false;
      done();
      const uint32_t r = reg==2 ? ~load() : aluNow<uint32_t>(5,0,load());
      if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
      return true;
      }
    case 0xC1: {
      decode();
      const uint8_t n = *q++;
      done();
      const uint32_t r = shift<uint32_t>(reg,load(),n);
      if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
      return true;
      }
    case 0x69: case 0x6B: {
      decode();
      const int64_t b = op==0x6B ? int64_t(int8_t(*q)) : int64_t(int32_t(u32(q)));
      q += op==0x6B ? 1 : 4;
      done();
      const int64_t w = int64_t(int32_t(load()))*b;
      s.r[reg] = uint32_t(w);
      s.cf = s.of = w!=int32_t(w);
      return true;
      }
    case 0xFF: {
      decode();
      if(reg==3 || reg==5 || reg==7)
        return false;
      done();
      const uint32_t v = load();
      switch(reg) {
        case 0: case 1: {
          const bool     c = s.cf;
          const uint32_t r = aluNow<uint32_t>(reg==0 ? 0 : 5,v,1);
          if(mod==3) s.r[rm] = r; else mem.write<uint32_t>(ea,r);
          s.cf = c;
          return true;
          }
        case 2:  branch(v,true);  return true;
        case 4:  branch(v,false); return true;
        default: push(v);         return true;
        }
      }
    case 0xA1: s.eip = from+5; s.r[EAX] = mem.read<uint32_t>(u32(p+1));           return true;
    case 0xA3: s.eip = from+5; mem.write<uint32_t>(u32(p+1),s.r[EAX]);            return true;
    case 0x90: s.eip = from+1;                                                    return true;
    case 0x99: s.eip = from+1; s.r[EDX] = (s.r[EAX]>>31) ? 0xFFFFFFFFu : 0;       return true;
    case 0xB0: case 0xB1: case 0xB2: case 0xB3: case 0xB4: case 0xB5: case 0xB6: case 0xB7: s.eip = from+2; setReg<uint8_t>(op&7,p[1]); return true;
    case 0xC2: s.eip = from+3; ret(uint32_t(p[1])|(uint32_t(p[2])<<8));           return true;
    case 0xC9: s.eip = from+1; s.r[ESP] = s.r[EBP]; s.r[EBP] = pop();             return true;
    case 0x64:                                  // the list of the handlers of C++, at the beginning and the end of a function
      if(p[1]==0xA1) { s.eip = from+6; s.r[EAX] = mem.read<uint32_t>(u32(p+2)+fsBase);  return true; }
      if(p[1]==0xA3) { s.eip = from+6; mem.write<uint32_t>(u32(p+2)+fsBase,s.r[EAX]);   return true; }
      if(p[1]==0x89 || p[1]==0x8B) {
        ++q;
        decode(); done();
        if(mod==3)
          s.r[p[1]==0x89 ? rm : reg] = s.r[p[1]==0x89 ? reg : rm];
        else if(p[1]==0x89)
          mem.write<uint32_t>(ea+fsBase,s.r[reg]);
        else
          s.r[reg] = mem.read<uint32_t>(ea+fsBase);
        return true;
        }
      return false;
    case 0xF3: {                                // the numbers with a point, as the compiler counts with them
      if(p[1]==0xC3) { s.eip = from+2; ret(0); return true; }
      if(p[1]!=0x0F)
        return false;
      q += 2;
      switch(p[2]) {
        case 0x10:
          decode(); done();
          if(mod==3) s.xmm[reg].d[0] = s.xmm[rm].d[0];
          else { const uint32_t v = mem.read<uint32_t>(ea); s.xmm[reg] = Xmm{}; s.xmm[reg].d[0] = v; }
          return true;
        case 0x11: decode(); done(); if(mod==3) s.xmm[rm].d[0] = s.xmm[reg].d[0]; else mem.write<uint32_t>(ea,s.xmm[reg].d[0]); return true;
        case 0x7E: { decode(); done(); const uint64_t v = mod==3 ? s.xmm[rm].q[0] : mem.read<uint64_t>(ea); s.xmm[reg].q[0] = v; s.xmm[reg].q[1] = 0; return true; }
        case 0x58: case 0x59: case 0x5C: case 0x5E: {
          decode(); done();
          const float b = mod==3 ? s.xmm[rm].f[0] : mem.read<float>(ea);
          float&      a = s.xmm[reg].f[0];
          a = p[2]==0x58 ? a+b : p[2]==0x59 ? a*b : p[2]==0x5C ? a-b : a/b;
          return true;
          }
        default: return false;
        }
      }
    case 0x66: {
      if(p[1]!=0x0F)
        return false;
      q += 2;
      switch(p[2]) {
        case 0x1F: decode(); done(); return true;
        case 0x6E: { decode(); done(); const uint32_t v = load(); s.xmm[reg] = Xmm{}; s.xmm[reg].d[0] = v; return true; }
        case 0xD6:
          decode(); done();
          if(mod==3) { s.xmm[rm].q[0] = s.xmm[reg].q[0]; s.xmm[rm].q[1] = 0; } else mem.write<uint64_t>(ea,s.xmm[reg].q[0]);
          return true;
        case 0xEF: {
          decode(); done();
          const Xmm v = mod==3 ? s.xmm[rm] : mem.read<Xmm>(ea);
          s.xmm[reg].q[0] ^= v.q[0];
          s.xmm[reg].q[1] ^= v.q[1];
          return true;
          }
        default: return false;
        }
      }
    default: return false;
    }
  }

void X86Cpu::run(ptr32_t stop, uint64_t budget) {
  // also when a Fault ends it
  struct Count {
    uint64_t&       all;
    const uint64_t& left;
    uint64_t        from;
    ~Count() { all += from-left; }
    } count{worked,budget,budget};
  while(s.eip!=stop) {
    if(budget==0)
      throw Fault("the plugin works too long, at "+hex(s.eip));
    --budget;
    const uint32_t off = s.eip&(GuestMem::PageSize-1);
    if((s.eip>>GuestMem::PageBits)!=codePage) {
      code     = mem.page(s.eip);
      codePage = code==nullptr ? uint32_t(-1) : s.eip>>GuestMem::PageBits;
      }
    if(code==nullptr || off>GuestMem::PageSize-16 || !quick(code+off))
      step();
    }
  }

X86Cpu::Modrm X86Cpu::modrm() {
  const uint8_t b = fetch<uint8_t>();
  Modrm m{uint8_t(b>>6),uint8_t((b>>3)&7),uint8_t(b&7),0};
  if(m.mod==3)
    return m;
  uint32_t a = 0;
  if(m.rm==4) {
    const uint8_t sib = fetch<uint8_t>();
    const uint8_t idx = (sib>>3)&7, base = sib&7;
    if(base==5 && m.mod==0)
      a = fetch<uint32_t>();
    else
      a = s.r[base];
    if(idx!=4)
      a += s.r[idx]<<(sib>>6);
    }
  else if(m.rm==5 && m.mod==0)
    a = fetch<uint32_t>();
  else
    a = s.r[m.rm];
  if(m.mod==1)
    a += uint32_t(int32_t(fetch<int8_t>()));
  else if(m.mod==2)
    a += fetch<uint32_t>();
  m.addr = a+segment;
  return m;
  }

template<class T>
T X86Cpu::shift(uint8_t op, T a, uint32_t n) {
  constexpr uint32_t bits = sizeof(T)*8;
  n &= 31;
  if(n==0)
    return a;
  const auto msb = [](T v) { return bool((v>>(bits-1))&1); };
  T r = a;
  switch(op) {
    case 0:                                   // rol
      r    = T((uint64_t(a)<<(n%bits))|(uint64_t(a)>>((bits-n%bits)%bits)));
      if(n%bits==0) r = a;
      s.cf = r&1;
      s.of = msb(r)!=s.cf;
      return r;
    case 1:                                   // ror
      r    = T((uint64_t(a)>>(n%bits))|(uint64_t(a)<<((bits-n%bits)%bits)));
      if(n%bits==0) r = a;
      s.cf = msb(r);
      s.of = msb(r)!=bool((r>>(bits-2))&1);
      return r;
    case 2:                                   // rcl
      for(uint32_t i=0; i<n%(bits+1); ++i) {
        const bool c = msb(r);
        r    = T((r<<1)|(s.cf ? 1 : 0));
        s.cf = c;
        }
      s.of = msb(r)!=s.cf;
      return r;
    case 3:                                   // rcr
      s.of = msb(r)!=s.cf;
      for(uint32_t i=0; i<n%(bits+1); ++i) {
        const bool c = r&1;
        r    = T((uint64_t(r)>>1)|(uint64_t(s.cf ? 1 : 0)<<(bits-1)));
        s.cf = c;
        }
      return r;
    case 4: case 6:                           // shl
      s.cf = n<=bits && ((uint64_t(a)<<n)>>bits)&1;
      r    = T(uint64_t(a)<<n);
      s.of = msb(r)!=s.cf;
      break;
    case 5:                                   // shr
      s.cf = (uint64_t(a)>>(n-1))&1;
      s.of = msb(a);
      r    = T(uint64_t(a)>>n);
      break;
    case 7: {                                 // sar
      const int64_t v = int64_t(std::make_signed_t<T>(a));
      s.cf = (v>>(n-1))&1;
      s.of = false;
      r    = T(v>>n);
      break;
      }
    }
  szp<T>(r);
  return r;
  }

uint32_t X86Cpu::eflags() const {
  return 0x202u|(s.cf?1u:0)|(s.pf()?4u:0)|(s.af?0x10u:0)|(s.zf?0x40u:0)|(s.sf?0x80u:0)|(s.df?0x400u:0)|(s.of?0x800u:0);
  }

void X86Cpu::setEflags(uint32_t f) {
  s.cf = f&1; s.pb = (f&4) ? 0 : 1; s.af = f&0x10; s.zf = f&0x40; s.sf = f&0x80; s.df = f&0x400; s.of = f&0x800;
  }

void X86Cpu::branch(ptr32_t to, bool call) {
  if(to-branchBase<branchSize && onBranch)
    onBranch(begin,to,call);
  if(call) {
    if(watched && parts.size()<PartDepth) {
      Part p;
      p.to   = to;
      p.back = s.eip;
      p.top  = s.top;
      p.tag  = s.tag;
      std::memcpy(p.r,s.r,sizeof(p.r));
      if(onPart(p))
        return;
      if(p.to!=0) {
        parts.push_back(p);
        partEnd = p.r[ESP]-4;
        }
      }
    push(s.eip);
    }
  s.eip = to;
  }

template<class T>
void X86Cpu::aluBlock(uint8_t form, uint8_t op) {
  T r = 0;
  switch(form) {
    case 0: { auto m = modrm(); r = alu<T>(op,getRm<T>(m),getReg<T>(m.reg)); if(op!=7) setRm<T>(m,r); break; }
    case 2: { auto m = modrm(); r = alu<T>(op,getReg<T>(m.reg),getRm<T>(m)); if(op!=7) setReg<T>(m.reg,r); break; }
    case 4: { const T i = fetch<T>(); r = alu<T>(op,getReg<T>(0),i); if(op!=7) setReg<T>(0,r); break; }
    }
  }

template<class T>
void X86Cpu::group3(const Modrm& m) {
  using S = std::make_signed_t<T>;
  constexpr uint32_t bits = sizeof(T)*8;
  switch(m.reg) {
    case 0: case 1: alu<T>(4,getRm<T>(m),fetch<T>()); return;
    case 2: setRm<T>(m,T(~getRm<T>(m))); return;
    case 3: setRm<T>(m,alu<T>(5,T(0),getRm<T>(m))); return;
    default: break;
    }
  const T v  = getRm<T>(m);
  uint64_t acc = 0;                           // edx:eax, dx:ax, ax
  if constexpr(sizeof(T)==1)
    acc = getReg<uint16_t>(EAX);
  else
    acc = (uint64_t(getReg<T>(EDX))<<bits)|getReg<T>(EAX);
  const auto store = [&](T lo, T hi) {
    if constexpr(sizeof(T)==1)
      setReg<uint16_t>(EAX,uint16_t(lo|(uint16_t(hi)<<8)));
    else {
      setReg<T>(EAX,lo);
      setReg<T>(EDX,hi);
      }
    };
  if(m.reg==4) {
    const uint64_t w = uint64_t(getReg<T>(EAX))*uint64_t(v);
    store(T(w),T(w>>bits));
    s.cf = s.of = T(w>>bits)!=0;
    }
  else if(m.reg==5) {
    const int64_t w = int64_t(S(getReg<T>(EAX)))*int64_t(S(v));
    store(T(w),T(uint64_t(w)>>bits));
    s.cf = s.of = w!=int64_t(S(T(w)));
    }
  else if(v==0)
    throw Fault("division by zero at "+hex(begin));
  else if(m.reg==6) {
    const uint64_t q = acc/v;
    if(q>std::numeric_limits<T>::max())
      throw Fault("overflow of a division at "+hex(begin));
    store(T(q),T(acc%v));
    }
  else {
    int64_t a = int64_t(acc);
    if constexpr(sizeof(T)==1) a = int16_t(acc);
    if constexpr(sizeof(T)==2) a = int32_t(acc);
    const int64_t d = int64_t(S(v));
    if(d==-1 && a==std::numeric_limits<int64_t>::min())
      throw Fault("overflow of a division at "+hex(begin));
    const int64_t q = a/d;
    if(q!=int64_t(S(T(q))))
      throw Fault("overflow of a division at "+hex(begin));
    store(T(q),T(a%d));
    }
  }

template<class T>
void X86Cpu::group5(const Modrm& m) {
  switch(m.reg) {
    case 0: { const bool c = s.cf; setRm<T>(m,alu<T>(0,getRm<T>(m),T(1))); s.cf = c; return; }
    case 1: { const bool c = s.cf; setRm<T>(m,alu<T>(5,getRm<T>(m),T(1))); s.cf = c; return; }
    default: break;
    }
  if constexpr(sizeof(T)==4) {
    switch(m.reg) {
      case 2: branch(getRm<uint32_t>(m),true);  return;
      case 4: branch(getRm<uint32_t>(m),false); return;
      case 6: push(getRm<uint32_t>(m));         return;
      default: break;
      }
    }
  unknown("group 5");
  }

template<class T>
void X86Cpu::strings(uint8_t op) {
  const uint32_t d = s.df ? uint32_t(-int32_t(sizeof(T))) : uint32_t(sizeof(T));
  auto& si = s.r[ESI];
  auto& di = s.r[EDI];
  const auto one = [&] {
    switch(op&0xFE) {
      case 0xA4: mem.write<T>(di,mem.read<T>(si+segment)); si+=d; di+=d; break;
      case 0xA6: alu<T>(7,mem.read<T>(si+segment),mem.read<T>(di)); si+=d; di+=d; break;
      case 0xAA: mem.write<T>(di,getReg<T>(EAX)); di+=d; break;
      case 0xAC: setReg<T>(EAX,mem.read<T>(si+segment)); si+=d; break;
      case 0xAE: alu<T>(7,getReg<T>(EAX),mem.read<T>(di)); di+=d; break;
      }
    };
  if(!repz && !repnz) {
    one();
    return;
    }
  const bool test = (op&0xFE)==0xA6 || (op&0xFE)==0xAE;
  if(const uint8_t k = op&0xFE; !s.df && (k==0xA4 || k==0xAA)) {
    // forward, a page of the two at a time: the same as one after the other when what is read is not what was just written
    while(s.r[ECX]!=0) {
      const uint32_t left  = GuestMem::PageSize-std::max(di&(GuestMem::PageSize-1),k==0xA4 ? (si+segment)&(GuestMem::PageSize-1) : 0u);
      const uint32_t count = std::min<uint32_t>(s.r[ECX],left/uint32_t(sizeof(T))), bytes = count*uint32_t(sizeof(T));
      const bool     apart = k==0xAA || di-(si+segment)>=bytes;
      if(count<4 || !apart || !mem.isMappedHere(di) || (k==0xA4 && !mem.isMappedHere(si+segment))) {
        one();
        --s.r[ECX];
        continue;
        }
      uint8_t buf[GuestMem::PageSize];
      if(k==0xA4) {
        mem.copyOut(buf,si+segment,bytes);
        si += bytes;
        }
      else {
        const T v = getReg<T>(EAX);
        for(uint32_t i=0; i<count; ++i)
          std::memcpy(buf+i*sizeof(T),&v,sizeof(T));
        }
      mem.copyIn(di,buf,bytes);
      di        += bytes;
      s.r[ECX]  -= count;
      }
    return;
    }
  while(s.r[ECX]!=0) {
    one();
    --s.r[ECX];
    if(test && s.zf!=repz)
      break;
    }
  }

/// the instructions that have a form of a byte and a form of a word: T is the size that the opcode and 66 have chosen
template<class T>
void X86Cpu::step8or32(uint8_t op) {
  switch(op) {
    case 0x69: case 0x6B: {
      const auto m = modrm();
      using S = std::make_signed_t<T>;
      const int64_t a = S(getRm<T>(m));
      const int64_t b = op==0x6B ? int64_t(fetch<int8_t>()) : int64_t(S(fetch<T>()));
      setReg<T>(m.reg,T(a*b));
      s.cf = s.of = a*b!=int64_t(S(T(a*b)));
      return;
      }
    case 0x80: case 0x81: case 0x83: {
      const auto m = modrm();
      const T    b = op==0x83 ? T(int32_t(fetch<int8_t>())) : fetch<T>();
      const T    r = alu<T>(m.reg,getRm<T>(m),b);
      if(m.reg!=7)
        setRm<T>(m,r);
      return;
      }
    case 0x84: case 0x85: { const auto m = modrm(); alu<T>(4,getRm<T>(m),getReg<T>(m.reg)); return; }
    case 0x86: case 0x87: { const auto m = modrm(); const T a = getRm<T>(m); setRm<T>(m,getReg<T>(m.reg)); setReg<T>(m.reg,a); return; }
    case 0x88: case 0x89: { const auto m = modrm(); setRm<T>(m,getReg<T>(m.reg)); return; }
    case 0x8A: case 0x8B: { const auto m = modrm(); setReg<T>(m.reg,getRm<T>(m)); return; }
    case 0xA0: case 0xA1: { const auto a = fetch<uint32_t>()+segment; setReg<T>(EAX,mem.read<T>(a)); return; }
    case 0xA2: case 0xA3: { const auto a = fetch<uint32_t>()+segment; mem.write<T>(a,getReg<T>(EAX)); return; }
    case 0xA8: case 0xA9: alu<T>(4,getReg<T>(EAX),fetch<T>()); return;
    case 0xC0: case 0xC1: { const auto m = modrm(); const uint8_t n = fetch<uint8_t>(); setRm<T>(m,shift<T>(m.reg,getRm<T>(m),n)); return; }
    case 0xD0: case 0xD1: { const auto m = modrm(); setRm<T>(m,shift<T>(m.reg,getRm<T>(m),1)); return; }
    case 0xD2: case 0xD3: { const auto m = modrm(); setRm<T>(m,shift<T>(m.reg,getRm<T>(m),s.r[ECX]&0xFF)); return; }
    case 0xC6: case 0xC7: { const auto m = modrm(); setRm<T>(m,fetch<T>()); return; }
    case 0xF6: case 0xF7: group3<T>(modrm()); return;
    case 0xFE: case 0xFF: group5<T>(modrm()); return;
    default: break;
    }
  strings<T>(op);
  }

void X86Cpu::step() {
  begin   = s.eip;
  segment = 0;
  p66 = repz = repnz = false;

  uint8_t op = 0;
  for(;;) {
    op = fetch<uint8_t>();
    if(op==0x66)      p66 = true;
    else if(op==0xF3) { repz  = true; repnz = false; }
    else if(op==0xF2) { repnz = true; repz  = false; }
    else if(op==0x64) segment = fsBase;
    else if(op==0xF0 || op==0x2E || op==0x3E || op==0x26 || op==0x36) continue;
    else break;
    if(s.eip-begin>14)
      unknown("prefixes");
    }

  if(op<0x40 && (op&7)<6) {
    const uint8_t form = op&6, k = (op>>3)&7;
    if((op&1)==0)  aluBlock<uint8_t >(form,k);
    else if(p66)   aluBlock<uint16_t>(form,k);
    else           aluBlock<uint32_t>(form,k);
    return;
    }
  const uint8_t lo = op&7;
  switch(op) {
    case 0x40: case 0x41: case 0x42: case 0x43: case 0x44: case 0x45: case 0x46: case 0x47:
    case 0x48: case 0x49: case 0x4A: case 0x4B: case 0x4C: case 0x4D: case 0x4E: case 0x4F: {
      const bool c = s.cf;
      const uint8_t k = op<0x48 ? 0 : 5;
      if(p66) setReg<uint16_t>(lo,alu<uint16_t>(k,getReg<uint16_t>(lo),1));
      else    s.r[lo] = alu<uint32_t>(k,s.r[lo],1);
      s.cf = c;
      return;
      }
    case 0x50: case 0x51: case 0x52: case 0x53: case 0x54: case 0x55: case 0x56: case 0x57:
      if(p66) unknown("push of 16 bits");
      { const uint32_t v = s.r[lo]; push(v); }
      return;
    case 0x58: case 0x59: case 0x5A: case 0x5B: case 0x5C: case 0x5D: case 0x5E: case 0x5F:
      if(p66) unknown("pop of 16 bits");
      { const uint32_t v = pop(); s.r[lo] = v; }
      return;
    case 0x60: { const uint32_t sp = s.r[ESP]; for(int i=0; i<8; ++i) push(i==ESP ? sp : s.r[i]); return; }
    case 0x61: for(int i=7; i>=0; --i) { const uint32_t v = pop(); if(i!=ESP) s.r[i] = v; } return;
    case 0x68: push(fetch<uint32_t>()); return;
    case 0x6A: push(uint32_t(int32_t(fetch<int8_t>()))); return;
    case 0x8D: { segment = 0; const auto m = modrm(); if(p66) setReg<uint16_t>(m.reg,uint16_t(m.addr)); else s.r[m.reg] = m.addr; return; }
    case 0x8F: { const uint32_t v = pop(); const auto m = modrm(); setRm<uint32_t>(m,v); return; }
    case 0x90: return;
    case 0x91: case 0x92: case 0x93: case 0x94: case 0x95: case 0x96: case 0x97:
      if(p66) { const auto a = getReg<uint16_t>(0); setReg<uint16_t>(0,getReg<uint16_t>(lo)); setReg<uint16_t>(lo,a); }
      else std::swap(s.r[0],s.r[lo]);
      return;
    case 0x98: if(p66) setReg<uint16_t>(EAX,uint16_t(int8_t(s.r[EAX]))); else s.r[EAX] = uint32_t(int32_t(int16_t(s.r[EAX]))); return;
    case 0x99: if(p66) setReg<uint16_t>(EDX,(s.r[EAX]&0x8000) ? 0xFFFF : 0); else s.r[EDX] = (s.r[EAX]>>31) ? 0xFFFFFFFFu : 0; return;
    case 0x9B: return;                        // fwait
    case 0x9C: push(eflags()); return;
    case 0x9D: setEflags(pop()); return;
    case 0x9E: { const uint32_t h = (s.r[EAX]>>8)&0xFF; setEflags((eflags()&~0xD5u)|(h&0xD5u)); return; }
    case 0x9F: setReg<uint8_t>(4,uint8_t(eflags())); return;
    case 0xB0: case 0xB1: case 0xB2: case 0xB3: case 0xB4: case 0xB5: case 0xB6: case 0xB7: setReg<uint8_t>(lo,fetch<uint8_t>()); return;
    case 0xB8: case 0xB9: case 0xBA: case 0xBB: case 0xBC: case 0xBD: case 0xBE: case 0xBF:
      if(p66) setReg<uint16_t>(lo,fetch<uint16_t>()); else s.r[lo] = fetch<uint32_t>();
      return;
    case 0xC2: ret(fetch<uint16_t>()); return;
    case 0xC3: ret(0); return;
    case 0xC9: s.r[ESP] = s.r[EBP]; s.r[EBP] = pop(); return;
    case 0xCC: throw Fault("breakpoint at "+hex(begin));
    case 0xCD: throw Fault("interrupt at "+hex(begin));
    case 0xE3: { const auto d = fetch<int8_t>(); if(s.r[ECX]==0) s.eip += uint32_t(int32_t(d)); return; }
    case 0xE8: { const auto d = fetch<uint32_t>(); branch(s.eip+d,true);  return; }
    case 0xE9: { const auto d = fetch<uint32_t>(); branch(s.eip+d,false); return; }
    case 0xEB: { const auto d = fetch<int8_t>();   s.eip += uint32_t(int32_t(d)); return; }
    case 0xF5: s.cf = !s.cf; return;
    case 0xF8: s.cf = false; return;
    case 0xF9: s.cf = true;  return;
    case 0xFC: s.df = false; return;
    case 0xFD: s.df = true;  return;
    case 0x0F: step0F(); return;
    default: break;
    }
  if(op>=0x70 && op<=0x7F) {
    const auto d = fetch<int8_t>();
    if(cond(op&15))
      s.eip += uint32_t(int32_t(d));
    return;
    }
  if(op>=0xD8 && op<=0xDF) {
    fpu(op);
    return;
    }
  const bool known = op==0x69 || op==0x6B || (op>=0x80 && op<=0x8B && op!=0x82) || (op>=0xA0 && op<=0xAF) ||
                     op==0xC0 || op==0xC1 || op==0xC6 || op==0xC7 || (op>=0xD0 && op<=0xD3) || op==0xF6 || op==0xF7 || op==0xFE || op==0xFF;
  if(!known)
    unknown("opcode");
  const bool byte = (op&1)==0 && op!=0x80 ? true : op==0x80;
  if(byte)     step8or32<uint8_t >(op);
  else if(p66) step8or32<uint16_t>(op);
  else         step8or32<uint32_t>(op);
  }

void X86Cpu::step0F() {
  const uint8_t op = fetch<uint8_t>();
  if(op>=0x80 && op<=0x8F) { const auto d = fetch<uint32_t>(); if(cond(op&15)) s.eip += d; return; }
  if(op>=0x90 && op<=0x9F) { const auto m = modrm(); setRm<uint8_t>(m,cond(op&15) ? 1 : 0); return; }
  if(op>=0x40 && op<=0x4F) {
    const auto m = modrm();
    if(p66) { const auto v = getRm<uint16_t>(m); if(cond(op&15)) setReg<uint16_t>(m.reg,v); }
    else    { const auto v = getRm<uint32_t>(m); if(cond(op&15)) s.r[m.reg] = v; }
    return;
    }
  if(op>=0xC8 && op<=0xCF) {
    const uint32_t v = s.r[op&7];
    s.r[op&7] = (v>>24)|((v>>8)&0xFF00)|((v<<8)&0xFF0000)|(v<<24);
    return;
    }
  switch(op) {
    case 0x0B: {
      auto it = traps.find(begin);
      if(it==traps.end())
        throw Fault("trap without an answer at "+hex(begin));
      const Trap f = it->second;              // the function may register others
      s.eip = begin;
      f(*this);
      if(s.eip==begin)
        throw Fault("a trap has not returned at "+hex(begin));
      return;
      }
    case 0x18: case 0x1F: modrm(); return;    // prefetch, nop
    case 0x31: s.r[EAX] = ++tsc; s.r[EDX] = 0; return;
    case 0xA2:                                // cpuid: a processor with SSE2 and nothing newer
      switch(s.r[EAX]) {
        case 0:  s.r[EAX] = 1; s.r[EBX] = 0x756E6547; s.r[EDX] = 0x49656E69; s.r[ECX] = 0x6C65746E; break;
        case 1:  s.r[EAX] = 0x6F0; s.r[EBX] = 0; s.r[ECX] = 0; s.r[EDX] = (1u<<0)|(1u<<4)|(1u<<8)|(1u<<15)|(1u<<25)|(1u<<26); break;
        default: s.r[EAX] = s.r[EBX] = s.r[ECX] = s.r[EDX] = 0; break;
        }
      return;
    case 0xAF: {
      const auto m = modrm();
      if(p66) { const int64_t w = int64_t(int16_t(s.r[m.reg]))*int16_t(getRm<uint16_t>(m)); setReg<uint16_t>(m.reg,uint16_t(w)); s.cf = s.of = w!=int16_t(w); }
      else    { const int64_t w = int64_t(int32_t(s.r[m.reg]))*int32_t(getRm<uint32_t>(m)); s.r[m.reg] = uint32_t(w); s.cf = s.of = w!=int32_t(w); }
      return;
      }
    case 0xB6: { const auto m = modrm(); const uint32_t v = getRm<uint8_t>(m);                    if(p66) setReg<uint16_t>(m.reg,uint16_t(v)); else s.r[m.reg] = v; return; }
    case 0xB7: { const auto m = modrm(); s.r[m.reg] = getRm<uint16_t>(m); return; }
    case 0xBE: { const auto m = modrm(); const uint32_t v = uint32_t(int32_t(int8_t(getRm<uint8_t>(m)))); if(p66) setReg<uint16_t>(m.reg,uint16_t(v)); else s.r[m.reg] = v; return; }
    case 0xBF: { const auto m = modrm(); s.r[m.reg] = uint32_t(int32_t(int16_t(getRm<uint16_t>(m)))); return; }
    case 0xA3: case 0xAB: case 0xB3: case 0xBB: case 0xBA: {
      if(p66) unknown("bits of 16");
      auto       m = modrm();
      const uint32_t n = op==0xBA ? fetch<uint8_t>() : s.r[m.reg];
      const uint8_t  k = op==0xBA ? m.reg&3 : uint8_t((op>>3)&3);
      if(m.mod!=3 && op!=0xBA)
        m.addr += uint32_t((int32_t(n)>>5)*4);
      const uint32_t v = getRm<uint32_t>(m), b = 1u<<(n&31);
      s.cf = (v&b)!=0;
      if(k==1) setRm<uint32_t>(m,v|b);
      if(k==2) setRm<uint32_t>(m,v&~b);
      if(k==3) setRm<uint32_t>(m,v^b);
      return;
      }
    case 0xBC: case 0xBD: {
      const auto m = modrm();
      const uint32_t v = p66 ? getRm<uint16_t>(m) : getRm<uint32_t>(m);
      s.zf = v==0;
      if(v!=0) {
        const uint32_t r = op==0xBC ? uint32_t(std::countr_zero(v)) : 31u-uint32_t(std::countl_zero(v));
        if(p66) setReg<uint16_t>(m.reg,uint16_t(r)); else s.r[m.reg] = r;
        }
      return;
      }
    case 0xA4: case 0xA5: case 0xAC: case 0xAD: {
      if(p66) unknown("shld of 16");
      const auto m = modrm();
      const uint32_t n = (op&1 ? s.r[ECX] : fetch<uint8_t>())&31;
      if(n==0) return;
      const uint32_t a = getRm<uint32_t>(m), b = s.r[m.reg];
      const bool     left = op<0xA8;
      const uint32_t r = left ? (a<<n)|(b>>(32-n)) : (a>>n)|(b<<(32-n));
      s.cf = left ? (a>>(32-n))&1 : (a>>(n-1))&1;
      s.of = ((a^r)>>31)&1;
      szp<uint32_t>(r);
      setRm<uint32_t>(m,r);
      return;
      }
    case 0xB0: { const auto m = modrm(); const auto a = getRm<uint8_t>(m); alu<uint8_t>(7,uint8_t(s.r[EAX]),a); if(s.zf) setRm<uint8_t>(m,getReg<uint8_t>(m.reg)); else setReg<uint8_t>(EAX,a); return; }
    case 0xB1: {
      if(p66) unknown("cmpxchg of 16");
      const auto m = modrm(); const auto a = getRm<uint32_t>(m);
      alu<uint32_t>(7,s.r[EAX],a);
      if(s.zf) setRm<uint32_t>(m,s.r[m.reg]); else s.r[EAX] = a;
      return;
      }
    case 0xC0: { const auto m = modrm(); const auto a = getRm<uint8_t>(m), b = getReg<uint8_t>(m.reg); const auto r = alu<uint8_t>(0,a,b); setReg<uint8_t>(m.reg,a); setRm<uint8_t>(m,r); return; }
    case 0xC1: {
      if(p66) unknown("xadd of 16");
      const auto m = modrm(); const auto a = getRm<uint32_t>(m), b = s.r[m.reg];
      const auto r = alu<uint32_t>(0,a,b); s.r[m.reg] = a; setRm<uint32_t>(m,r);
      return;
      }
    case 0xAE: {
      const auto m = modrm();
      if(m.mod==3 && m.reg>=5) return;        // fences
      if(m.reg==2) { s.mxcsr = getRm<uint32_t>(m); return; }
      if(m.reg==3) { setRm<uint32_t>(m,s.mxcsr); return; }
      unknown("0F AE");
      }
    case 0xC3: { const auto m = modrm(); setRm<uint32_t>(m,s.r[m.reg]); return; }  // movnti
    case 0xC7: {
      const auto m = modrm();
      if(m.reg!=1 || m.mod==3) unknown("0F C7");
      const uint64_t a = mem.read<uint64_t>(m.addr), e = (uint64_t(s.r[EDX])<<32)|s.r[EAX];
      s.zf = a==e;
      if(s.zf) mem.write<uint64_t>(m.addr,(uint64_t(s.r[ECX])<<32)|s.r[EBX]);
      else   { s.r[EAX] = uint32_t(a); s.r[EDX] = uint32_t(a>>32); }
      return;
      }
    default: break;
    }
  if(!sse(op))
    unknown("0F");
  }

// --- x87

double X86Cpu::roundFpu(double v) const {
  switch((s.cw>>10)&3) {
    case 0: return std::nearbyint(v);
    case 1: return std::floor(v);
    case 2: return std::ceil(v);
    }
  return std::trunc(v);
  }

double X86Cpu::readF80(ptr32_t a) const {
  const uint64_t m = mem.read<uint64_t>(a);
  const uint16_t e = mem.read<uint16_t>(a+8);
  const int      x = e&0x7FFF;
  double v = 0;
  if(x==0x7FFF)
    v = (m<<1)==0 ? std::numeric_limits<double>::infinity() : std::numeric_limits<double>::quiet_NaN();
  else if(m!=0)
    v = std::ldexp(double(m),x-16383-63);
  return (e&0x8000) ? -v : v;
  }

void X86Cpu::writeF80(ptr32_t a, double v) {
  uint64_t m = 0;
  uint16_t e = std::signbit(v) ? 0x8000 : 0;
  if(std::isnan(v))      { m = 0xC000000000000000ull; e |= 0x7FFF; }
  else if(std::isinf(v)) { m = 0x8000000000000000ull; e |= 0x7FFF; }
  else if(v!=0) {
    int x = 0;
    const double f = std::frexp(std::fabs(v),&x);
    m  = uint64_t(std::ldexp(f,64));
    e |= uint16_t(x+16382);
    }
  mem.write<uint64_t>(a,m);
  mem.write<uint16_t>(a+8,e);
  }

void X86Cpu::compareFloat(double a, double b) {
  if(std::isnan(a) || std::isnan(b)) s.cc = 0x4500;
  else if(a>b)  s.cc = 0;
  else if(a<b)  s.cc = 0x0100;
  else          s.cc = 0x4000;
  }

template<class I>
static I toInt(double v) {
  // the "integer indefinite" of the processor when it does not fit
  const double lim = std::ldexp(1.0,int(sizeof(I)*8-1));
  return v>=-lim && v<lim ? I(v) : std::numeric_limits<I>::min();
  }

void X86Cpu::fpu(uint8_t op) {
  const auto m = modrm();
  const auto arith = [](uint8_t k, double a, double b) {
    switch(k) {
      case 0: return a+b;
      case 1: return a*b;
      case 4: return a-b;
      case 5: return b-a;
      case 6: return a/b;
      default: return b/a;
      }
    };
  // the control word chooses the precision: with a float or a double the results are rounded as on the processor
  const auto prec = [&](double v) { return ((s.cw>>8)&3)==0 ? double(float(v)) : v; };

  if(m.mod!=3) {
    if((op&1)==0) {                           // D8, DA, DC, DE: arithmetic with the memory
      double b = 0;
      if(op==0xD8)      b = mem.read<float>(m.addr);
      else if(op==0xDA) b = mem.read<int32_t>(m.addr);
      else if(op==0xDC) b = mem.read<double>(m.addr);
      else              b = mem.read<int16_t>(m.addr);
      if(m.reg==2 || m.reg==3) {
        compareFloat(st(0),b);
        if(m.reg==3) fpop();
        }
      else
        st(0) = prec(arith(m.reg,st(0),b));
      return;
      }
    switch(op<<4|m.reg) {
      case 0xD90: fpush(mem.read<float>(m.addr)); return;
      case 0xD92: mem.write<float>(m.addr,float(st(0))); return;
      case 0xD93: mem.write<float>(m.addr,float(st(0))); fpop(); return;
      case 0xD95: s.cw = mem.read<uint16_t>(m.addr); return;
      case 0xD97: mem.write<uint16_t>(m.addr,s.cw); return;
      case 0xDB0: fpush(mem.read<int32_t>(m.addr)); return;
      case 0xDB1: mem.write<int32_t>(m.addr,toInt<int32_t>(std::trunc(st(0)))); fpop(); return;
      case 0xDB2: mem.write<int32_t>(m.addr,toInt<int32_t>(roundFpu(st(0)))); return;
      case 0xDB3: mem.write<int32_t>(m.addr,toInt<int32_t>(roundFpu(st(0)))); fpop(); return;
      case 0xDB5: fpush(readF80(m.addr)); return;
      case 0xDB7: writeF80(m.addr,st(0)); fpop(); return;
      case 0xDD0: fpush(mem.read<double>(m.addr)); return;
      case 0xDD1: mem.write<int64_t>(m.addr,toInt<int64_t>(std::trunc(st(0)))); fpop(); return;
      case 0xDD2: mem.write<double>(m.addr,st(0)); return;
      case 0xDD3: mem.write<double>(m.addr,st(0)); fpop(); return;
      case 0xDD7: mem.write<uint16_t>(m.addr,uint16_t(s.cc|(s.top<<11))); return;
      case 0xDF0: fpush(mem.read<int16_t>(m.addr)); return;
      case 0xDF1: mem.write<int16_t>(m.addr,toInt<int16_t>(std::trunc(st(0)))); fpop(); return;
      case 0xDF2: mem.write<int16_t>(m.addr,toInt<int16_t>(roundFpu(st(0)))); return;
      case 0xDF3: mem.write<int16_t>(m.addr,toInt<int16_t>(roundFpu(st(0)))); fpop(); return;
      case 0xDF5: fpush(double(mem.read<int64_t>(m.addr))); return;
      case 0xDF7: mem.write<int64_t>(m.addr,toInt<int64_t>(roundFpu(st(0)))); fpop(); return;
      default: unknown("x87 with memory");
      }
    }

  const uint8_t i = m.rm;
  switch(op) {
    case 0xD8:
      if(m.reg==2 || m.reg==3) { compareFloat(st(0),st(i)); if(m.reg==3) fpop(); }
      else st(0) = prec(arith(m.reg,st(0),st(i)));
      return;
    case 0xDC: case 0xDE:
      if(op==0xDE && m.reg==3 && i==1) { compareFloat(st(0),st(1)); fpop(); fpop(); return; }
      if(m.reg==2 || m.reg==3) unknown("x87 DC/DE");
      // the operands are st(i) and st(0); 4 is fsubr and 5 is fsub here
      st(i) = prec(arith(m.reg>=4 ? uint8_t(m.reg^1) : m.reg,st(i),st(0)));
      if(op==0xDE) fpop();
      return;
    case 0xD9:
      if(m.reg==0) { const double v = st(i); fpush(v); return; }
      if(m.reg==1) { std::swap(st(0),st(i)); return; }
      switch(0xC0|m.reg<<3|i) {
        case 0xD0: return;
        case 0xE0: st(0) = -st(0); return;
        case 0xE1: st(0) = std::fabs(st(0)); return;
        case 0xE4: compareFloat(st(0),0); return;
        case 0xE8: fpush(1); return;
        case 0xE9: fpush(3.32192809488736234787); return;
        case 0xEA: fpush(1.44269504088896340736); return;
        case 0xEB: fpush(3.14159265358979323846); return;
        case 0xEC: fpush(0.30102999566398119521); return;
        case 0xED: fpush(0.69314718055994530942); return;
        case 0xEE: fpush(0); return;
        case 0xF0: st(0) = std::exp2(st(0))-1; return;
        case 0xF1: { const double x = fpop(); st(0) = st(0)*std::log2(x); return; }
        case 0xF2: st(0) = std::tan(st(0)); fpush(1); s.cc &= uint16_t(~0x0400); return;
        case 0xF3: { const double x = fpop(); st(0) = std::atan2(st(0),x); return; }
        case 0xF8: st(0) = std::fmod(st(0),st(1)); s.cc = 0; return;
        case 0xF5: st(0) = std::remainder(st(0),st(1)); s.cc = 0; return;
        case 0xFA: st(0) = std::sqrt(st(0)); return;
        case 0xFB: { const double x = st(0); st(0) = std::sin(x); fpush(std::cos(x)); s.cc &= uint16_t(~0x0400); return; }
        case 0xFC: st(0) = roundFpu(st(0)); return;
        case 0xFD: st(0) = std::ldexp(st(0),int(st(1))); return;
        case 0xFE: st(0) = std::sin(st(0)); s.cc &= uint16_t(~0x0400); return;
        case 0xFF: st(0) = std::cos(st(0)); s.cc &= uint16_t(~0x0400); return;
        default: unknown("x87 D9");
        }
    case 0xDA: case 0xDB:
      if(op==0xDA && m.reg==5 && i==1) { compareFloat(st(0),st(1)); fpop(); fpop(); return; }
      if(op==0xDB && m.reg==4 && i==2) return;                              // fnclex
      if(op==0xDB && m.reg==4 && i==3) { s.cw = 0x037F; s.cc = 0; s.top = 0; s.tag = 0; return; }
      if(m.reg<4) {                           // fcmovcc
        const bool c = m.reg==0 ? s.cf : m.reg==1 ? s.zf : m.reg==2 ? (s.cf || s.zf) : s.pf();
        if(c==(op==0xDA)) st(0) = st(i);
        return;
        }
      if(op==0xDA) unknown("x87 DA");
      [[fallthrough]];
    case 0xDF:
      if(op==0xDF && m.reg==4 && i==0) { setReg<uint16_t>(EAX,uint16_t(s.cc|(s.top<<11))); return; }
      if(m.reg==5 || m.reg==6) {              // fucomi(p), fcomi(p)
        compareFloat(st(0),st(i));
        s.cf = s.cc&0x0100; s.pb = (s.cc&0x0400) ? 0 : 1; s.zf = s.cc&0x4000; s.of = s.sf = s.af = false;
        if(op==0xDF) fpop();
        return;
        }
      unknown("x87 DB/DF");
    case 0xDD:
      switch(m.reg) {
        case 0: s.tag &= uint8_t(~(1u<<((s.top+i)&7))); return;
        case 2: st(i) = st(0); return;
        case 3: st(i) = st(0); fpop(); return;
        case 4: compareFloat(st(0),st(i)); return;
        case 5: compareFloat(st(0),st(i)); fpop(); return;
        default: unknown("x87 DD");
        }
    default: unknown("x87");
    }
  }

// --- SSE, SSE2

X86Cpu::Xmm X86Cpu::rmXmm(const Modrm& m, uint32_t size) const {
  Xmm v = {};
  if(m.mod==3)
    v = s.xmm[m.rm];
  else
    mem.copyOut(&v,m.addr,size);
  return v;
  }

bool X86Cpu::sse(uint8_t op) {
  // the prefix chooses the form: ps (none), pd (66), ss (F3), sd (F2)
  const int  form = repz ? 2 : repnz ? 3 : p66 ? 1 : 0;
  const auto m    = modrm();
  auto&      d    = s.xmm[m.reg];
  const auto store = [&](const Xmm& v, uint32_t size) {
    if(m.mod==3) s.xmm[m.rm] = v; else mem.copyIn(m.addr,&v,size);
    };

  switch(op) {
    case 0x10: case 0x28: case 0x6F:
      if(op==0x6F && form==0) return false;   // MMX
      if(op==0x10 && form>=2) {
        const uint32_t n = form==2 ? 4 : 8;
        const Xmm v = rmXmm(m,n);
        if(m.mod==3) std::memcpy(&d,&v,n); else d = v;
        return true;
        }
      d = rmXmm(m,16);
      return true;
    case 0x11: case 0x29: case 0x2B: case 0x7F: case 0xE7:
      if((op==0x7F || op==0xE7) && form==0) return false;
      if(op==0x11 && form>=2) {
        const uint32_t n = form==2 ? 4 : 8;
        if(m.mod==3) std::memcpy(&s.xmm[m.rm],&d,n); else mem.copyIn(m.addr,&d,n);
        return true;
        }
      store(d,16);
      return true;
    case 0x12: if(form>=2) return false; d.q[0] = m.mod==3 ? s.xmm[m.rm].q[1] : mem.read<uint64_t>(m.addr); return true;
    case 0x16: if(form>=2) return false; d.q[1] = m.mod==3 ? s.xmm[m.rm].q[0] : mem.read<uint64_t>(m.addr); return true;
    case 0x13: if(form>=2 || m.mod==3) return false; mem.write<uint64_t>(m.addr,d.q[0]); return true;
    case 0x17: if(form>=2 || m.mod==3) return false; mem.write<uint64_t>(m.addr,d.q[1]); return true;
    case 0x14: { const Xmm v = rmXmm(m,16); if(form==1) d.q[1] = v.q[0]; else if(form==0) { const Xmm a = d; d.d[0]=a.d[0]; d.d[1]=v.d[0]; d.d[2]=a.d[1]; d.d[3]=v.d[1]; } else return false; return true; }
    case 0x15: { const Xmm v = rmXmm(m,16); if(form==1) { d.q[0] = d.q[1]; d.q[1] = v.q[1]; } else if(form==0) { const Xmm a = d; d.d[0]=a.d[2]; d.d[1]=v.d[2]; d.d[2]=a.d[3]; d.d[3]=v.d[3]; } else return false; return true; }
    case 0x2A:
      if(form==2) d.f[0] = float(int32_t(getRm<uint32_t>(m)));
      else if(form==3) d.g[0] = double(int32_t(getRm<uint32_t>(m)));
      else return false;
      return true;
    case 0x2C: case 0x2D: {
      if(form<2) return false;
      const Xmm    v = rmXmm(m,form==2 ? 4 : 8);
      const double a = form==2 ? double(v.f[0]) : v.g[0];
      s.r[m.reg] = uint32_t(toInt<int32_t>(op==0x2C ? std::trunc(a) : std::nearbyint(a)));
      return true;
      }
    case 0x2E: case 0x2F: {
      if(form>1) return false;
      const Xmm    v = rmXmm(m,form==0 ? 4 : 8);
      const double a = form==0 ? double(d.f[0]) : d.g[0], b = form==0 ? double(v.f[0]) : v.g[0];
      const bool   n = std::isnan(a) || std::isnan(b);
      s.zf = n || a==b; s.pb = n ? 0 : 1; s.cf = n || a<b; s.of = s.sf = s.af = false;
      return true;
      }
    case 0x50: {
      if(form>1 || m.mod!=3) return false;
      const auto& v = s.xmm[m.rm];
      uint32_t r = 0;
      if(form==0) for(int i=0; i<4; ++i) r |= (v.d[i]>>31)<<i;
      else        for(int i=0; i<2; ++i) r |= uint32_t(v.q[i]>>63)<<i;
      s.r[m.reg] = r;
      return true;
      }
    case 0x51: case 0x52: case 0x53: case 0x58: case 0x59: case 0x5C: case 0x5D: case 0x5E: case 0x5F: {
      const Xmm v = rmXmm(m,form<2 ? 16 : form==2 ? 4 : 8);
      const auto f = [op](auto a, auto b) -> decltype(a) {
        using T = decltype(a);
        switch(op) {
          case 0x51: return std::sqrt(b);
          case 0x52: return T(1)/std::sqrt(b);
          case 0x53: return T(1)/b;
          case 0x58: return a+b;
          case 0x59: return a*b;
          case 0x5C: return a-b;
          case 0x5D: return a<b ? a : b;
          case 0x5E: return a/b;
          default:   return a>b ? a : b;
          }
        };
      if((form&1)==0) for(int i=0; i<(form==0 ? 4 : 1); ++i) d.f[i] = f(d.f[i],v.f[i]);
      else            for(int i=0; i<(form==1 ? 2 : 1); ++i) d.g[i] = f(d.g[i],v.g[i]);
      return true;
      }
    case 0x54: { const Xmm v = rmXmm(m,16); for(int i=0; i<2; ++i) d.q[i] &= v.q[i];            return form<2; }
    case 0x55: { const Xmm v = rmXmm(m,16); for(int i=0; i<2; ++i) d.q[i]  = ~d.q[i]&v.q[i];    return form<2; }
    case 0x56: { const Xmm v = rmXmm(m,16); for(int i=0; i<2; ++i) d.q[i] |= v.q[i];            return form<2; }
    case 0x57: { const Xmm v = rmXmm(m,16); for(int i=0; i<2; ++i) d.q[i] ^= v.q[i];            return form<2; }
    case 0x5A: {
      const Xmm v = rmXmm(m,form==0 ? 8 : form==1 ? 16 : form==2 ? 4 : 8);
      if(form==0)      { d.g[0] = v.f[0]; d.g[1] = v.f[1]; }
      else if(form==1) { const float a = float(v.g[0]), b = float(v.g[1]); d.f[0] = a; d.f[1] = b; d.q[1] = 0; }
      else if(form==2) d.g[0] = v.f[0];
      else             d.f[0] = float(v.g[0]);
      return true;
      }
    case 0x5B: {
      const Xmm v = rmXmm(m,16);
      for(int i=0; i<4; ++i) {
        if(form==0)      d.f[i] = float(int32_t(v.d[i]));
        else if(form==1) d.d[i] = uint32_t(toInt<int32_t>(std::nearbyint(double(v.f[i]))));
        else if(form==2) d.d[i] = uint32_t(toInt<int32_t>(std::trunc(double(v.f[i]))));
        else return false;
        }
      return true;
      }
    case 0xE6: {
      const Xmm v = rmXmm(m,form==2 ? 8 : 16);
      if(form==2) { d.g[0] = int32_t(v.d[0]); d.g[1] = int32_t(v.d[1]); return true; }
      if(form==0) return false;
      for(int i=0; i<2; ++i)
        d.d[i] = uint32_t(toInt<int32_t>(form==1 ? std::trunc(v.g[i]) : std::nearbyint(v.g[i])));
      d.q[1] = 0;
      return true;
      }
    case 0x6E: if(form!=1) return false; { const uint32_t v = getRm<uint32_t>(m); d = Xmm{}; d.d[0] = v; } return true;
    case 0x7E:
      if(form==2) { const Xmm v = rmXmm(m,8); d.q[0] = v.q[0]; d.q[1] = 0; return true; }
      if(form!=1) return false;
      setRm<uint32_t>(m,d.d[0]);
      return true;
    case 0xD6:
      if(form!=1) return false;
      if(m.mod==3) { s.xmm[m.rm].q[0] = d.q[0]; s.xmm[m.rm].q[1] = 0; } else mem.write<uint64_t>(m.addr,d.q[0]);
      return true;
    case 0x70: {
      const Xmm     v = rmXmm(m,16);
      const uint8_t k = fetch<uint8_t>();
      if(form==0) return false;
      if(form==1) { for(int i=0; i<4; ++i) d.d[i] = v.d[(k>>(i*2))&3]; return true; }
      const int h = form==2 ? 4 : 0;          // pshufhw, pshuflw
      Xmm r = v;
      for(int i=0; i<4; ++i) r.w[h+i] = v.w[h+((k>>(i*2))&3)];
      d = r;
      return true;
      }
    case 0xC6: {
      const Xmm     v = rmXmm(m,16), a = d;
      const uint8_t k = fetch<uint8_t>();
      if(form==0)      { d.d[0] = a.d[k&3]; d.d[1] = a.d[(k>>2)&3]; d.d[2] = v.d[(k>>4)&3]; d.d[3] = v.d[(k>>6)&3]; }
      else if(form==1) { d.q[0] = a.q[k&1]; d.q[1] = v.q[(k>>1)&1]; }
      else return false;
      return true;
      }
    case 0xC2: {
      const Xmm     v = rmXmm(m,form<2 ? 16 : form==2 ? 4 : 8);
      const uint8_t k = fetch<uint8_t>();
      const auto f = [k](double a, double b) {
        const bool n = std::isnan(a) || std::isnan(b);
        bool r = false;
        switch(k&3) { case 0: r = a==b; break; case 1: r = a<b; break; case 2: r = a<=b; break; case 3: r = n; break; }
        return (k&4) ? !r : r;
        };
      if((form&1)==0) for(int i=0; i<(form==0 ? 4 : 1); ++i) d.d[i] = f(double(d.f[i]),double(v.f[i])) ? ~0u : 0u;
      else            for(int i=0; i<(form==1 ? 2 : 1); ++i) d.q[i] = f(d.g[i],v.g[i]) ? ~uint64_t(0) : 0;
      return true;
      }
    default: break;
    }

  if(form!=1)
    return false;                             // the rest are the integers of SSE2, their MMX forms are not used

  if(op==0x71 || op==0x72 || op==0x73) {      // shifts by a constant
    if(m.mod!=3) return false;
    auto&          v = s.xmm[m.rm];
    const uint32_t n = fetch<uint8_t>();
    if(op==0x73 && (m.reg==3 || m.reg==7)) {
      Xmm r = {};
      for(uint32_t i=0; i<16; ++i) {
        const uint32_t from = m.reg==3 ? i+n : i-n;
        if(from<16) r.b[i] = v.b[from];
        }
      v = r;
      return true;
      }
    if(op==0x71) for(auto& x:v.w) x = m.reg==2 ? uint16_t(n>15 ? 0 : x>>n) : m.reg==6 ? uint16_t(n>15 ? 0 : x<<n) : uint16_t(int16_t(x)>>std::min(n,15u));
    if(op==0x72) for(auto& x:v.d) x = m.reg==2 ? (n>31 ? 0 : x>>n) : m.reg==6 ? (n>31 ? 0 : x<<n) : uint32_t(int32_t(x)>>std::min(n,31u));
    if(op==0x73) for(auto& x:v.q) x = m.reg==2 ? (n>63 ? 0 : x>>n) : (n>63 ? 0 : x<<n);
    return true;
    }

  const Xmm v = rmXmm(m,16), a = d;
  const auto sat = [](int32_t x, int32_t lo, int32_t hi) { return x<lo ? lo : x>hi ? hi : x; };
  switch(op) {
    case 0x60: for(int i=0; i<8; ++i) { d.b[i*2] = a.b[i];   d.b[i*2+1] = v.b[i];   } return true;
    case 0x61: for(int i=0; i<4; ++i) { d.w[i*2] = a.w[i];   d.w[i*2+1] = v.w[i];   } return true;
    case 0x62: for(int i=0; i<2; ++i) { d.d[i*2] = a.d[i];   d.d[i*2+1] = v.d[i];   } return true;
    case 0x68: for(int i=0; i<8; ++i) { d.b[i*2] = a.b[i+8]; d.b[i*2+1] = v.b[i+8]; } return true;
    case 0x69: for(int i=0; i<4; ++i) { d.w[i*2] = a.w[i+4]; d.w[i*2+1] = v.w[i+4]; } return true;
    case 0x6A: for(int i=0; i<2; ++i) { d.d[i*2] = a.d[i+2]; d.d[i*2+1] = v.d[i+2]; } return true;
    case 0x6C: d.q[1] = v.q[0]; return true;
    case 0x6D: d.q[0] = a.q[1]; d.q[1] = v.q[1]; return true;
    case 0x63: for(int i=0; i<8; ++i) { d.b[i] = uint8_t(sat(int16_t(a.w[i]),-128,127)); d.b[i+8] = uint8_t(sat(int16_t(v.w[i]),-128,127)); } return true;
    case 0x67: for(int i=0; i<8; ++i) { d.b[i] = uint8_t(sat(int16_t(a.w[i]),0,255));    d.b[i+8] = uint8_t(sat(int16_t(v.w[i]),0,255));    } return true;
    case 0x6B: for(int i=0; i<4; ++i) { d.w[i] = uint16_t(sat(int32_t(a.d[i]),-32768,32767)); d.w[i+4] = uint16_t(sat(int32_t(v.d[i]),-32768,32767)); } return true;
    case 0x64: for(int i=0; i<16; ++i) d.b[i] = int8_t(a.b[i])>int8_t(v.b[i])   ? 0xFF : 0; return true;
    case 0x65: for(int i=0; i<8;  ++i) d.w[i] = int16_t(a.w[i])>int16_t(v.w[i]) ? 0xFFFF : 0; return true;
    case 0x66: for(int i=0; i<4;  ++i) d.d[i] = int32_t(a.d[i])>int32_t(v.d[i]) ? ~0u : 0; return true;
    case 0x74: for(int i=0; i<16; ++i) d.b[i] = a.b[i]==v.b[i] ? 0xFF : 0; return true;
    case 0x75: for(int i=0; i<8;  ++i) d.w[i] = a.w[i]==v.w[i] ? 0xFFFF : 0; return true;
    case 0x76: for(int i=0; i<4;  ++i) d.d[i] = a.d[i]==v.d[i] ? ~0u : 0; return true;
    case 0xD4: for(int i=0; i<2;  ++i) d.q[i] = a.q[i]+v.q[i]; return true;
    case 0xFB: for(int i=0; i<2;  ++i) d.q[i] = a.q[i]-v.q[i]; return true;
    case 0xFC: for(int i=0; i<16; ++i) d.b[i] = uint8_t(a.b[i]+v.b[i]); return true;
    case 0xFD: for(int i=0; i<8;  ++i) d.w[i] = uint16_t(a.w[i]+v.w[i]); return true;
    case 0xFE: for(int i=0; i<4;  ++i) d.d[i] = a.d[i]+v.d[i]; return true;
    case 0xF8: for(int i=0; i<16; ++i) d.b[i] = uint8_t(a.b[i]-v.b[i]); return true;
    case 0xF9: for(int i=0; i<8;  ++i) d.w[i] = uint16_t(a.w[i]-v.w[i]); return true;
    case 0xFA: for(int i=0; i<4;  ++i) d.d[i] = a.d[i]-v.d[i]; return true;
    case 0xF4: for(int i=0; i<2;  ++i) d.q[i] = uint64_t(a.d[i*2])*v.d[i*2]; return true;
    case 0xD5: for(int i=0; i<8;  ++i) d.w[i] = uint16_t(uint32_t(a.w[i])*v.w[i]); return true;
    case 0xDB: for(int i=0; i<2;  ++i) d.q[i] = a.q[i]&v.q[i]; return true;
    case 0xDF: for(int i=0; i<2;  ++i) d.q[i] = ~a.q[i]&v.q[i]; return true;
    case 0xEB: for(int i=0; i<2;  ++i) d.q[i] = a.q[i]|v.q[i]; return true;
    case 0xEF: for(int i=0; i<2;  ++i) d.q[i] = a.q[i]^v.q[i]; return true;
    case 0xDA: for(int i=0; i<16; ++i) d.b[i] = std::min(a.b[i],v.b[i]); return true;
    case 0xDE: for(int i=0; i<16; ++i) d.b[i] = std::max(a.b[i],v.b[i]); return true;
    case 0xD7: { if(m.mod!=3) return false; uint32_t r = 0; for(int i=0; i<16; ++i) r |= uint32_t(v.b[i]>>7)<<i; s.r[m.reg] = r; return true; }
    case 0xD2: for(auto& x:d.d) x = v.q[0]>31 ? 0 : x>>v.q[0]; return true;
    case 0xD3: for(auto& x:d.q) x = v.q[0]>63 ? 0 : x>>v.q[0]; return true;
    case 0xF2: for(auto& x:d.d) x = v.q[0]>31 ? 0 : x<<v.q[0]; return true;
    case 0xF3: for(auto& x:d.q) x = v.q[0]>63 ? 0 : x<<v.q[0]; return true;
    default: return false;
    }
  }
