// The WAV files that the engine does not read (common/sound/wavfile.cpp), without the game:
//   g++ -std=c++20 -Icommon -Ilib/dr_libs -Ilib/Tempest/Engine/include tests/wavfile_test.cpp common/sound/wavfile.cpp common/sound/mp3music.cpp -pthread -o wavfile_test
// With a file as its argument it says what the file is and writes the plain one beside it (.plain.wav).
#include "sound/mp3music.h"
#include "sound/wavfile.h"

#include <cstdio>
#include <cstring>
#include <fstream>
#include <iterator>

// the only part of the engine that is needed (mp3music.cpp)
Tempest::SoundProducer::SoundProducer(uint16_t f, uint16_t c) : frequency(f), channels(c) {}

using Bytes = std::vector<uint8_t>;

static int failed = 0;
#define CHECK(x) do { if(!(x)) { std::printf("FAILED %d: %s\n",__LINE__,#x); ++failed; } } while(false)

static void put(Bytes& b, uint32_t v, int n) { for(int i=0; i<n; ++i) b.push_back(uint8_t(v>>(8*i))); }
static void put(Bytes& b, const char* s)     { b.insert(b.end(),s,s+4); }

static Bytes wav(uint16_t tag, uint16_t ch, uint16_t bits, const Bytes& data, uint32_t said, const Bytes& more = {}) {
  Bytes b;
  put(b,"RIFF"); put(b,0,4); put(b,"WAVE");
  put(b,"fmt "); put(b,uint32_t(16+more.size()),4);
  put(b,tag,2); put(b,ch,2); put(b,22050,4); put(b,22050u*ch*bits/8,4); put(b,uint32_t(ch*bits/8),2); put(b,bits,2);
  b.insert(b.end(),more.begin(),more.end());
  put(b,"data"); put(b,said,4);
  b.insert(b.end(),data.begin(),data.end());
  return b;
  }

static uint32_t at(const Bytes& b, size_t i, int n) { uint32_t v=0; for(int k=0; k<n; ++k) v |= uint32_t(b.at(i+size_t(k)))<<(8*k); return v; }
static int16_t  sample(const Bytes& b, size_t i)    { return int16_t(at(b,44+i*2,2)); }

int main(int argc, char** argv) {
  std::string what;
  if(argc>1) {
    std::ifstream f(argv[1],std::ios::binary);
    const Bytes in((std::istreambuf_iterator<char>(f)),std::istreambuf_iterator<char>());
    const Bytes out = WavFile::plain(in,what);
    std::printf("%s -> %zu bytes\n",what.c_str(),out.size());
    std::ofstream(std::string(argv[1])+".plain.wav",std::ios::binary).write(reinterpret_cast<const char*>(out.data()),std::streamsize(out.size()));
    return out.empty() ? 1 : 0;
    }

  // 24 bits: the two high bytes
  Bytes o = WavFile::plain(wav(1,1,24,{0,0x34,0x12, 0,0,0x80},6),what);
  CHECK(o.size()==48 && at(o,20,2)==1 && at(o,22,2)==1 && at(o,24,4)==22050 && at(o,34,2)==16 && at(o,40,4)==4);
  CHECK(sample(o,0)==0x1234 && sample(o,1)==-32768);

  // 16 bits, the length goes over the end of the file (the engine refuses it), half a sample at the end
  o = WavFile::plain(wav(1,2,16,{1,0,2,0,3,0,4,0,9},4000),what);
  CHECK(at(o,40,4)==8 && sample(o,0)==1 && sample(o,3)==4);

  // floats, extensible
  Bytes f(8);
  const float v[2] = {0.5f,-2.f};
  std::memcpy(f.data(),v,8);
  Bytes more = {22,0,32,0,3,0,0,0, 3,0,0,0,0,0,16,0,128,0,0,170,0,56,155,113};
  o = WavFile::plain(wav(0xFFFE,1,32,f,8,more),what);
  CHECK(!o.empty() && sample(o,0)==16384 && sample(o,1)==-32767);

  // of six channels the first two
  o = WavFile::plain(wav(1,6,16,{1,0,2,0,3,0,4,0,5,0,6,0},12),what);
  CHECK(at(o,22,2)==2 && at(o,40,4)==4 && sample(o,1)==2);

  // A-law: 0xD5 is 8, 0x55 is -8; mu-law: 0xFF is 0, 0x00 is the lowest
  o = WavFile::plain(wav(6,1,8,{0xD5,0x55},2),what);
  CHECK(sample(o,0)==8 && sample(o,1)==-8 && WavFile::misread(wav(6,1,8,{0xD5},1)));
  o = WavFile::plain(wav(7,1,8,{0xFF,0x00},2),what);
  CHECK(sample(o,0)==0 && sample(o,1)==-32124);
  CHECK(!WavFile::misread(wav(1,1,16,{0,0},2)) && !WavFile::misread(wav(0x11,1,4,{0},1)) && !WavFile::misread({}));

  // what cannot be read says what it is
  CHECK(WavFile::plain(wav(0x31,1,4,{1,2,3,4},4),what).empty() && what.find("format 49, 4 bits")==0);
  CHECK(WavFile::plain({1,2,3},what).empty() && what.find("not a WAV")==0);
  CHECK(WavFile::plain({},what).empty());
  CHECK(WavFile::plain(wav(0x55,1,0,{0,0,0,0},4),what).empty());

  // any beginning of a file is safe
  const Bytes whole = wav(0xFFFE,1,32,f,8,more);
  for(size_t n=0; n<whole.size(); ++n)
    WavFile::plain(Bytes(whole.begin(),whole.begin()+std::ptrdiff_t(n)),what);

  std::printf(failed==0 ? "wavfile: all ok\n" : "wavfile: %d failed\n",failed);
  return failed==0 ? 0 : 1;
  }
