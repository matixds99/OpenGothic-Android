#include "wavfile.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#if defined(__GNUC__) || defined(__clang__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#endif
#define DR_MP3_NO_STDIO        // the code is in mp3music.cpp
#include <dr_mp3.h>
#if defined(__GNUC__) || defined(__clang__)
#pragma GCC diagnostic pop
#endif

enum : uint16_t { PCM=1, MS_ADPCM=2, FLOAT=3, ALAW=6, MULAW=7, IMA_ADPCM=0x11, MPEG=0x50, MP3=0x55, EXTENSIBLE=0xFFFE };

struct Format {
  uint16_t tag = 0, channels = 0;
  uint32_t rate = 0;
  uint16_t align = 0, bits = 0;
  };

static uint16_t u16(const uint8_t* p) { return uint16_t(p[0]|(p[1]<<8)); }
static uint32_t u32(const uint8_t* p) { return uint32_t(p[0])|(uint32_t(p[1])<<8)|(uint32_t(p[2])<<16)|(uint32_t(p[3])<<24); }

static void put(std::vector<uint8_t>& out, uint32_t v, int bytes) {
  for(int i=0; i<bytes; ++i)
    out.push_back(uint8_t(v>>(8*i)));
  }

static void put(std::vector<uint8_t>& out, const char* id) {
  out.insert(out.end(),id,id+4);
  }

static std::vector<uint8_t> write(uint16_t tag, uint16_t channels, uint32_t rate, uint16_t align, uint16_t bits, const uint8_t* data, size_t size) {
  std::vector<uint8_t> out;
  out.reserve(size+45);
  put(out,"RIFF");
  put(out,uint32_t(36+size+size%2),4);
  put(out,"WAVE");
  put(out,"fmt ");
  put(out,16,4);
  put(out,tag,2);
  put(out,channels,2);
  put(out,rate,4);
  put(out,rate*align,4);
  put(out,align,2);
  put(out,bits,2);
  put(out,"data");
  put(out,uint32_t(size),4);
  out.insert(out.end(),data,data+size);
  if(size%2!=0)
    out.push_back(0);
  return out;
  }

static std::vector<uint8_t> write16(uint16_t channels, uint32_t rate, const std::vector<int16_t>& pcm) {
  std::vector<uint8_t> raw;
  raw.reserve(pcm.size()*2);
  for(auto s:pcm)
    put(raw,uint16_t(s),2);
  return write(PCM,channels,rate,uint16_t(channels*2),16,raw.data(),raw.size());
  }

static std::vector<uint8_t> fromMp3(const uint8_t* data, size_t size) {
  drmp3_config cfg    = {};
  drmp3_uint64 frames = 0;
  drmp3_int16* pcm    = drmp3_open_memory_and_read_pcm_frames_s16(data,size,&cfg,&frames,nullptr);
  if(pcm==nullptr)
    return {};
  std::vector<int16_t> s;
  if((cfg.channels==1 || cfg.channels==2) && cfg.sampleRate>0)
    s.assign(pcm,pcm+size_t(frames)*cfg.channels);
  drmp3_free(pcm,nullptr);
  if(s.empty())
    return {};
  return write16(uint16_t(cfg.channels),cfg.sampleRate,s);
  }

/// one sample, whatever it is made of
static int16_t sampleOf(const uint8_t* p, uint16_t tag, uint16_t bits) {
  if(tag==FLOAT) {
    double v = 0;
    if(bits==64) {
      std::memcpy(&v,p,8);
      } else {
      float f = 0;
      std::memcpy(&f,p,4);
      v = double(f);
      }
    if(!std::isfinite(v))
      return 0;
    return int16_t(std::lround(std::clamp(v,-1.0,1.0)*32767.0));
    }
  if(tag==ALAW) {
    const int v = p[0]^0x55, e = (v>>4)&7, m = ((v&15)<<4)+(e==0 ? 8 : 0x108);
    const int r = e>1 ? m<<(e-1) : m;
    return int16_t((v&0x80)!=0 ? r : -r);
    }
  if(tag==MULAW) {
    const int v = uint8_t(~p[0]), r = ((((v&15)<<3)+0x84)<<((v>>4)&7))-0x84;
    return int16_t((v&0x80)!=0 ? -r : r);
    }
  if(bits==8)
    return int16_t((int(p[0])-128)*256);
  return int16_t(u16(p+bits/8-2));       // the two high bytes
  }

static int16_t clip(int v) { return int16_t(std::clamp(v,-32768,32767)); }

/// ADPCM of Microsoft: blocks with the two first samples in the head, then 4 bits a sample
static std::vector<int16_t> msAdpcm(const Format& f, const uint8_t* data, size_t size) {
  static const int adapt[16] = {230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230};
  static const int c1[7]     = {256,512,0,192,240,460,392}, c2[7] = {0,-256,0,64,0,-208,-232};
  const size_t         ch = f.channels, head = 7*ch;
  std::vector<int16_t> out;
  for(size_t at=0; at+head<=size; at+=f.align) {
    const uint8_t* b   = data+at;
    const size_t   len = std::min<size_t>(f.align,size-at);
    int            k[2]={}, delta[2]={}, s1[2]={}, s2[2]={};
    for(size_t c=0; c<ch; ++c) {
      k[c]     = std::min<int>(b[c],6);
      delta[c] = int16_t(u16(b+ch+2*c));
      s1[c]    = int16_t(u16(b+3*ch+2*c));
      s2[c]    = int16_t(u16(b+5*ch+2*c));
      }
    for(size_t c=0; c<ch; ++c)
      out.push_back(int16_t(s2[c]));
    for(size_t c=0; c<ch; ++c)
      out.push_back(int16_t(s1[c]));
    for(size_t i=0; i<(len-head)*2; ++i) {
      const size_t c = i%ch;
      const int    n = i%2==0 ? b[head+i/2]>>4 : b[head+i/2]&15;
      const int    v = clip((s1[c]*c1[k[c]]+s2[c]*c2[k[c]])/256+(n>=8 ? n-16 : n)*delta[c]);
      s2[c]    = s1[c];
      s1[c]    = v;
      delta[c] = std::clamp(adapt[n]*delta[c]/256,16,1<<20);
      out.push_back(int16_t(v));
      }
    }
  return out;
  }

/// ADPCM of IMA with two channels: 4 bytes of the left one, 4 bytes of the right one. The engine makes one channel of them
static std::vector<int16_t> imaStereo(const Format& f, const uint8_t* data, size_t size) {
  static const int next[8] = {-1,-1,-1,-1,2,4,6,8};
  static const int steps[89] = {
    7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,
    544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,
    10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767};
  std::vector<int16_t> out;
  for(size_t at=0; at+8<=size; at+=f.align) {
    const uint8_t* b     = data+at;
    const size_t   parts = (std::min<size_t>(f.align,size-at)-8)/8;
    const size_t   from  = out.size();
    out.resize(from+2*(1+parts*8));
    for(size_t c=0; c<2; ++c) {
      int v   = int16_t(u16(b+4*c));
      int idx = std::min<int>(b[4*c+2],88);
      out[from+c] = int16_t(v);
      for(size_t i=0; i<parts*8; ++i) {
        const uint8_t byte = b[8+(i/8)*8+4*c+(i%8)/2];
        const int     n    = i%2==0 ? byte&15 : byte>>4, step = steps[idx];
        int           d    = step>>3;
        if(n&1) d += step>>2;
        if(n&2) d += step>>1;
        if(n&4) d += step;
        v   = clip((n&8) ? v-d : v+d);
        idx = std::clamp(idx+next[n&7],0,88);
        out[from+2*(1+i)+c] = int16_t(v);
        }
      }
    }
  return out;
  }

bool WavFile::misread(const std::vector<uint8_t>& file) {
  if(file.size()<22 || std::memcmp(file.data(),"RIFF",4)!=0 || std::memcmp(file.data()+12,"fmt ",4)!=0)
    return false;
  const uint16_t tag = u16(file.data()+20);
  return tag==MS_ADPCM || tag==ALAW || tag==MULAW;
  }

std::vector<uint8_t> WavFile::plain(const std::vector<uint8_t>& file, std::string& what) {
  if(file.size()>=3 && (std::memcmp(file.data(),"ID3",3)==0 || (file[0]==0xFF && (file[1]&0xE0)==0xE0))) {
    what = "MP3";
    return fromMp3(file.data(),file.size());
    }
  if(file.size()<12 || std::memcmp(file.data(),"RIFF",4)!=0 || std::memcmp(file.data()+8,"WAVE",4)!=0) {
    what = "not a WAV file, "+std::to_string(file.size())+" bytes";
    return {};
    }

  Format         fmt;
  const uint8_t* data = nullptr;
  size_t         size = 0;
  for(size_t at=12; at+8<=file.size();) {
    const uint8_t* head = file.data()+at;
    const size_t   left = file.size()-at-8;
    const size_t   len  = std::min<size_t>(u32(head+4),left);      // a length that goes over the end is cut
    if(std::memcmp(head,"fmt ",4)==0 && len>=16) {
      const uint8_t* f = head+8;
      fmt.tag      = u16(f);
      fmt.channels = u16(f+2);
      fmt.rate     = u32(f+4);
      fmt.align    = u16(f+12);
      fmt.bits     = u16(f+14);
      if(fmt.tag==EXTENSIBLE && len>=26)
        fmt.tag = u16(f+24);
      }
    else if(std::memcmp(head,"data",4)==0 && data==nullptr) {
      data = head+8;
      size = len;
      }
    at += 8+len+len%2;
    }

  what = "format "+std::to_string(fmt.tag)+", "+std::to_string(fmt.bits)+" bits, "+std::to_string(fmt.channels)+" channels, "+std::to_string(fmt.rate)+" Hz, "+
         std::to_string(size)+" bytes of sound";
  if(data==nullptr || size==0 || fmt.channels==0 || fmt.rate==0)
    return {};

  if(fmt.tag==MP3 || fmt.tag==MPEG)
    return fromMp3(data,size);

  if(fmt.tag==MS_ADPCM && fmt.bits==4 && fmt.channels<=2 && fmt.align>7*fmt.channels) {
    const auto s = msAdpcm(fmt,data,size);
    return s.empty() ? std::vector<uint8_t>() : write16(fmt.channels,fmt.rate,s);
    }

  if(fmt.tag==IMA_ADPCM && fmt.bits==4 && fmt.channels==2 && fmt.align>8) {
    const auto s = imaStereo(fmt,data,size);
    return s.empty() ? std::vector<uint8_t>() : write16(2,fmt.rate,s);
    }

  if(fmt.tag==IMA_ADPCM && fmt.bits==4 && fmt.channels<=2 && fmt.align>4*fmt.channels) {
    size -= size%fmt.align;
    if(size==0)
      return {};
    return write(fmt.tag,fmt.channels,fmt.rate,fmt.align,fmt.bits,data,size);
    }

  const bool pcm = fmt.tag==PCM   && (fmt.bits==8 || fmt.bits==16 || fmt.bits==24 || fmt.bits==32);
  const bool flt = fmt.tag==FLOAT && (fmt.bits==32 || fmt.bits==64);
  const bool law = (fmt.tag==ALAW || fmt.tag==MULAW) && fmt.bits==8;
  if(!pcm && !flt && !law)
    return {};

  const size_t   step  = size_t(fmt.bits/8), frame = step*fmt.channels, count = size/frame;
  const uint16_t to    = std::min<uint16_t>(fmt.channels,2);       // of more channels the first two
  if(count==0)
    return {};
  std::vector<int16_t> s;
  s.reserve(count*to);
  for(size_t i=0; i<count; ++i)
    for(size_t c=0; c<to; ++c)
      s.push_back(sampleOf(data+i*frame+c*step,fmt.tag,fmt.bits));
  return write16(to,fmt.rate,s);
  }
