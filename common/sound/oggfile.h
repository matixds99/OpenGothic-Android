#pragma once

#ifdef OPENGOTHIC_RECORDED_MUSIC
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <vector>

#define OV_EXCLUDE_STATIC_CALLBACKS
#include <minivorbis/minivorbis.h>

/// An OGG Vorbis file in the memory, read as frames of 16 bits. The name does not matter: New Balance has one that is called
/// GAMESTART.WAV. The bytes belong to the caller and stay there as long as the file.
class OggFile final {
  public:
    static bool isOgg(const std::vector<uint8_t>& b) { return b.size()>=4 && std::memcmp(b.data(),"OggS",4)==0; }

    explicit OggFile(const std::vector<uint8_t>& b) : bytes(b) {
      ov_callbacks cb = {};
      cb.read_func = [](void* dst, size_t size, size_t n, void* p) -> size_t {
        auto& f = *static_cast<OggFile*>(p);
        if(size==0)
          return 0;
        const size_t count = std::min(n,(f.bytes.size()-f.offset)/size);
        std::memcpy(dst,f.bytes.data()+f.offset,count*size);
        f.offset += count*size;
        return count;
        };
      cb.seek_func = [](void* p, ogg_int64_t to, int mode) -> int {
        auto&         f    = *static_cast<OggFile*>(p);
        const int64_t size = int64_t(f.bytes.size());
        const int64_t base = mode==SEEK_SET ? 0 : mode==SEEK_CUR ? int64_t(f.offset) : size;
        if(to<-base || to>size-base)
          return -1;
        f.offset = size_t(base+to);
        return 0;
        };
      cb.tell_func = [](void* p) -> long { return long(static_cast<OggFile*>(p)->offset); };
      if(ov_open_callbacks(this,&file,nullptr,0,cb)!=0)
        return;
      opened = true;
      if(const auto* info = ov_info(&file,-1)) {
        channels = uint32_t(info->channels);
        rate     = uint32_t(info->rate);
        }
      }
    ~OggFile() {
      if(opened)
        ov_clear(&file);
      }
    OggFile(const OggFile&) = delete;
    OggFile& operator=(const OggFile&) = delete;

    bool     isOpen()       const { return opened && (channels==1 || channels==2) && rate>0; }
    uint32_t channelCount() const { return channels; }
    uint32_t sampleRate()   const { return rate; }

    /// how many frames were written to `out`, 0: the end
    size_t read(int16_t* out, size_t count) {
      size_t n    = 0;
      int    hole = 0;
      while(n<count) {
        int        part = 0;
        const long k    = ov_read(&file,reinterpret_cast<char*>(out+n*channels),int(std::min<size_t>(count-n,4096)*channels*2),0,2,1,&part);
        if(k==OV_HOLE && ++hole<100)
          continue;                                    // a damaged place: it goes on behind it
        if(k<=0)
          break;
        const auto* info = ov_info(&file,part);
        if(info==nullptr || uint32_t(info->channels)!=channels)
          break;                                       // another stream of another kind follows
        n += size_t(k)/(channels*2);
        }
      return n;
      }

    bool seek(uint64_t frame) {
      const auto total = ov_pcm_total(&file,-1);
      return total>0 && frame<uint64_t(total) && ov_pcm_seek(&file,ogg_int64_t(frame))==0;
      }

  private:
    const std::vector<uint8_t>& bytes;
    size_t                      offset   = 0;
    OggVorbis_File              file     = {};
    bool                        opened   = false;
    uint32_t                    channels = 0, rate = 0;
  };
#endif
