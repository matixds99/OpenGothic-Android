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

enum : uint16_t { PCM=1, FLOAT=3, IMA_ADPCM=0x11, MPEG=0x50, MP3=0x55, EXTENSIBLE=0xFFFE };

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
  if(bits==8)
    return int16_t((int(p[0])-128)*256);
  return int16_t(u16(p+bits/8-2));       // the two high bytes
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

  if(fmt.tag==IMA_ADPCM && fmt.bits==4 && fmt.channels<=2 && fmt.align>4*fmt.channels) {
    size -= size%fmt.align;
    if(size==0)
      return {};
    return write(fmt.tag,fmt.channels,fmt.rate,fmt.align,fmt.bits,data,size);
    }

  const bool pcm = fmt.tag==PCM   && (fmt.bits==8 || fmt.bits==16 || fmt.bits==24 || fmt.bits==32);
  const bool flt = fmt.tag==FLOAT && (fmt.bits==32 || fmt.bits==64);
  if(!pcm && !flt)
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
