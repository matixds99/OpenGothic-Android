#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <optional>
#include <string>
#include <vector>

/// A WAV file in the memory, read as frames of 16 bits: PCM of 8, 16, 24 and 32 bits, 32 bits with a fraction and the ADPCM of the
/// game (IMA). The bytes belong to the caller and stay there as long as the file.
class WavFile final {
  public:
    static bool isWav(const std::vector<uint8_t>& b) {
      return b.size()>=12 && std::memcmp(b.data(),"RIFF",4)==0 && std::memcmp(b.data()+8,"WAVE",4)==0;
      }

    /// nothing: not a WAV file, or a kind that is not known (`kind()` for the log)
    static std::optional<WavFile> open(const std::vector<uint8_t>& b) {
      WavFile f;
      if(!f.parse(b))
        return std::nullopt;
      const bool pcm = f.tag==1 && (f.bits==8 || f.bits==16 || f.bits==24 || f.bits==32);
      const bool flt = f.tag==3 && f.bits==32;
      const bool ima = f.tag==0x11 && f.bits==4 && f.align>4u*f.channels && f.align%(4u*f.channels)==0;
      if((!pcm && !flt && !ima) || (f.channels!=1 && f.channels!=2) || f.rate==0)
        return std::nullopt;
      if(ima) {
        f.perBlock = 1+(f.align-4u*f.channels)*2/f.channels;
        const size_t rest = f.size%f.align, head = 4u*f.channels;
        f.frames = uint64_t(f.size/f.align)*f.perBlock + (rest>=head ? 1+(rest-head)/head*8 : 0);
        } else {
        // 24 bits may stand in fields of 32 bits: the field is what the header says, the sample is at its end
        const uint32_t whole = uint32_t(f.bits/8)*f.channels;
        if(f.align<whole || f.align%f.channels!=0)
          f.align = whole;
        f.field  = f.align/f.channels;
        f.frames = f.size/f.align;
        }
      return f.frames>0 ? std::optional<WavFile>(std::move(f)) : std::nullopt;
      }

    /// an MP3 file with the header of a WAV file
    static bool isMp3(const std::vector<uint8_t>& b) {
      WavFile f;
      return f.parse(b) && f.tag==0x55;
      }

    /// "format 2, 4 bits, 2 channels" of the header
    static std::string kind(const std::vector<uint8_t>& b) {
      WavFile f;
      f.parse(b);
      return "format "+std::to_string(f.tag)+", "+std::to_string(f.bits)+" bits, "+std::to_string(f.channels)+" channels, a frame of "+std::to_string(f.align)+" bytes";
      }

    uint32_t channelCount() const { return channels; }
    uint32_t sampleRate()   const { return rate; }

    /// For the log: how long it is, how loud (0..1) and how rough. Music is below 0.5, a noise is about 1.4: then the bytes are read wrong
    std::string sound() {
      std::vector<int16_t> t(2048u*channels);
      double step = 0, sum = 0;
      int    peak = 0;
      seek(frames/3);                                 // the beginning may be silent
      for(int i=0; i<100; ++i) {
        const size_t n = read(t.data(),2048);
        for(size_t k=1; k<n; ++k) {
          const int a = t[(k-1)*channels], b = t[k*channels];
          step += double(b-a)*double(b-a);
          sum  += double(b)*double(b);
          peak  = std::max(peak,b<0 ? -b : b);
          }
        if(n==0)
          break;
        }
      seek(0);
      const int rough = sum>0 ? int(100*std::sqrt(step/sum)) : 0, loud = peak*100/32768;
      auto num = [](int v) { return std::to_string(v/100)+"."+(v%100<10 ? "0" : "")+std::to_string(v%100); };
      return std::to_string(rate)+" Hz, "+std::to_string(frames/rate)+" s, peak "+num(loud)+", roughness "+num(rough);
      }

    /// how many frames were written to `out`, 0: the end
    size_t read(int16_t* out, size_t count) {
      size_t n = 0;
      while(n<count && at<frames) {
        if(perBlock>0) {
          const uint64_t b = at/perBlock;
          if(b!=block)
            decode(b);
          const size_t from = size_t(at%perBlock), k = std::min({count-n,size_t(frames-at),size_t(perBlock-from)});
          std::copy_n(pcm.data()+from*channels,k*channels,out+n*channels);
          n  += k;
          at += k;
          continue;
          }
        const uint8_t* s = data+size_t(at)*align;
        for(uint32_t c=0; c<channels; ++c)
          out[n*channels+c] = sample(s+c*field+(field-bits/8u));
        ++n;
        ++at;
        }
      return n;
      }

    bool seek(uint64_t frame) {
      if(frame>=frames)
        return false;
      at = frame;
      return true;
      }

  private:
    static uint32_t u16(const uint8_t* p) { return uint32_t(p[0])|(uint32_t(p[1])<<8); }
    static uint32_t u32(const uint8_t* p) { return u16(p)|(u16(p+2)<<16); }

    bool parse(const std::vector<uint8_t>& b) {
      if(!isWav(b))
        return false;
      for(size_t p=12; p+8<=b.size();) {
        const uint8_t* h    = b.data()+p;
        const size_t   left = b.size()-p-8;
        const size_t   len  = std::min<size_t>(u32(h+4),left);   // a header may tell more than there is
        if(std::memcmp(h,"fmt ",4)==0 && len>=16) {
          tag      = u16(h+8);
          channels = u16(h+10);
          rate     = u32(h+12);
          align    = u16(h+20);
          bits     = u16(h+22);
          if(tag==0xFFFE && len>=26)
            tag = u16(h+32);                                     // the real kind of WAVE_FORMAT_EXTENSIBLE
          }
        else if(std::memcmp(h,"data",4)==0 && data==nullptr) {
          data = h+8;
          size = len;
          }
        if(len==left)
          break;
        p += 8+len+(len&1);
        }
      return data!=nullptr && tag!=0;
      }

    int16_t sample(const uint8_t* s) const {
      switch(bits) {
        case 8:  return int16_t((int(s[0])-128)*256);
        case 16: return int16_t(u16(s));
        case 24: return int16_t(u16(s+1));
        }
      if(tag!=3)
        return int16_t(u16(s+2));
      float v = 0;
      std::memcpy(&v,s,sizeof(v));
      return v>=-1.f && v<=1.f ? int16_t(v*32767.f) : int16_t(v>1.f ? 32767 : v<-1.f ? -32767 : 0);
      }

    /// one block of IMA ADPCM: the first sample and the index of each side, then 4 bytes (8 samples) of the sides in turn
    void decode(uint64_t b) {
      static const int16_t steps[89] = {
        7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,
        337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,
        4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767};
      static const int8_t  turn[8] = {-1,-1,-1,-1,2,4,6,8};
      pcm.assign(size_t(perBlock)*channels,0);
      block = b;
      const uint8_t* s     = data+size_t(b)*align;
      const size_t   bytes = std::min<size_t>(align,size-size_t(b)*align);
      for(uint32_t c=0; c<channels; ++c) {
        int value = int16_t(u16(s+4*c)), index = std::min<int>(s[4*c+2],88);
        pcm[c] = int16_t(value);
        for(size_t k=0; (k+1)*4*channels+4*channels<=bytes; ++k)
          for(size_t i=0; i<8; ++i) {
            const uint8_t v    = s[4*channels*(k+1)+4*c+i/2];
            const int     code = (i&1) ? v>>4 : v&15;
            const int     step = steps[index];
            int           diff = step>>3;
            if(code&1) diff += step>>2;
            if(code&2) diff += step>>1;
            if(code&4) diff += step;
            value = std::clamp((code&8) ? value-diff : value+diff,-32768,32767);
            index = std::clamp(index+turn[code&7],0,88);
            pcm[(1+k*8+i)*channels+c] = int16_t(value);
            }
        }
      }

    const uint8_t*       data = nullptr;
    size_t               size = 0;
    uint32_t             tag = 0, channels = 0, rate = 0, align = 0, bits = 0;
    uint32_t             field = 0;                    // bytes of one sample of PCM
    uint32_t             perBlock = 0;                 // frames of a block of ADPCM
    uint64_t             frames = 0, at = 0;
    uint64_t             block = uint64_t(-1);         // the one in `pcm`
    std::vector<int16_t> pcm;
  };
