#include "mp3music.h"
#include "wavfile.h"

#include <algorithm>
#include <cmath>

#if defined(__GNUC__) || defined(__clang__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#pragma GCC diagnostic ignored "-Wunused-function"
#endif
#define DR_MP3_IMPLEMENTATION
#define DR_MP3_NO_STDIO
#include <dr_mp3.h>
#if defined(__GNUC__) || defined(__clang__)
#pragma GCC diagnostic pop
#endif

static constexpr uint32_t RATE = 44100;

struct Mp3Music::Song final {
  std::vector<uint8_t> bytes;
  drmp3                file = {};
  bool                 opened = false;             // `file`
  std::optional<WavFile> wav;                      // or this one
  uint32_t             channels = 0, rate = 0;
  double               step = 1.0, at = 1.0;     // from one frame of the output to the next one, in frames of the file
  float                a[2] = {}, b[2] = {};     // the two frames around `at`
  int16_t              buf[2*1024] = {};
  size_t               pos = 0, size = 0;
  uint64_t             frames = 0;

  ~Song() {
    if(opened)
      drmp3_uninit(&file);
    }

  bool open() {
    if(WavFile::isWav(bytes) && !WavFile::isMp3(bytes)) {
      wav = WavFile::open(bytes);
      if(!wav)
        return false;
      channels = wav->channelCount();
      rate     = wav->sampleRate();
      return true;
      }
    if(bytes.empty() || !drmp3_init_memory(&file,bytes.data(),bytes.size(),nullptr))
      return false;
    opened   = true;
    channels = file.channels;
    rate     = file.sampleRate;
    return (channels==1 || channels==2) && rate>0;
    }

  bool seek(uint64_t frame) {
    return wav ? wav->seek(frame) : drmp3_seek_to_pcm_frame(&file,frame)!=0;
    }

  bool pull() {
    if(pos>=size) {
      const size_t count = sizeof(buf)/sizeof(buf[0])/channels;
      size = wav ? wav->read(buf,count) : size_t(drmp3_read_pcm_frames_s16(&file,count,buf));
      pos  = 0;
      if(size==0)
        return false;
      }
    const uint32_t ch = channels;
    a[0] = b[0];
    a[1] = b[1];
    b[0] = float(buf[pos*ch]);
    b[1] = float(buf[pos*ch+(ch-1)]);
    ++pos;
    ++frames;
    return true;
    }

  bool sample(float& l, float& r) {
    while(at>=1.0) {
      if(!pull())
        return false;
      at -= 1.0;
      }
    l   = a[0]+(b[0]-a[0])*float(at);
    r   = a[1]+(b[1]-a[1])*float(at);
    at += step;
    return true;
    }
  };

void Mp3Music::Ramp::to(float v, int32_t ms) {
  target = v;
  left   = uint64_t(std::max(ms,0))*RATE/1000;
  if(left==0)
    now = v;
  }

float Mp3Music::Ramp::step() {
  if(left>0) {
    now += (target-now)/float(left);
    --left;
    }
  return now;
  }

Mp3Music::Mp3Music(Track t, Reader r, Failed f, Opened o)
  :FadingSound(uint16_t(RATE),2), track(std::move(t)), read(std::move(r)), failed(std::move(f)), opened(std::move(o)) {
  fade.to(1.f,track.fadeIn);
  level.to(track.volume,0);
  wanted.store(track.volume);
  if(track.files.empty()) {
    ended();
    return;
    }
  const size_t first = track.index<track.files.size() ? track.index : 0;
  begin(first,first==track.index ? track.time : 0);
  }

Mp3Music::~Mp3Music() = default;

std::unique_ptr<Mp3Music::Song> Mp3Music::load(const std::string& name, uint32_t time, const Reader& read, const Failed& failed, const Opened& opened) {
  std::string why;
  try {
    auto s = std::make_unique<Song>();
    if(read(name,s->bytes) && s->open()) {
      if(s->wav && opened)
        opened(name+": "+WavFile::kind(s->bytes)+", "+s->wav->sound());
      s->step = double(s->rate)/double(RATE);
      if(time>0) {
        s->frames = uint64_t(time)*s->rate/1000;
        if(!s->seek(s->frames)) {
          s->frames = 0;
          s->seek(0);
          }
        }
      // the first frame is the beginning of the line, not a jump from silence
      if(s->pull()) {
        s->a[0] = s->b[0];
        s->a[1] = s->b[1];
        return s;
        }
      }
    else if(WavFile::isWav(s->bytes))
      why = " ("+WavFile::kind(s->bytes)+")";
    }
  catch(const std::exception&) {
    }
  if(failed)
    failed(name+why);
  return nullptr;
  }

void Mp3Music::begin(size_t i, uint32_t time) {
  index = i;
  atIndex.store(i);
  atTime.store(time);
  try {
    // `track`, `read`, `failed` and `opened` do not change, and the future waits for the thread before they go
    next = std::async(std::launch::async,[this,i,time] { return load(track.files[i],time,read,failed,opened); });
    }
  catch(const std::exception&) {
    ended();
    }
  }

void Mp3Music::ended() {
  done = true;
  song.reset();
  isOver.store(true);
  }

bool Mp3Music::prepare() {
  if(done)
    return false;
  if(song!=nullptr)
    return true;
  if(!next.valid() || next.wait_for(std::chrono::seconds(0))!=std::future_status::ready)
    return false;
  song = next.get();
  if(song!=nullptr) {
    broken = 0;
    return true;
    }
  const bool last = index+1>=track.files.size();
  if(++broken>=track.files.size() || (last && !track.loop))
    ended(); else
    begin((index+1)%track.files.size(),0);
  return false;
  }

void Mp3Music::renderSound(int16_t* out, size_t frames) {
  if(const int32_t ms = fadeOut.exchange(-1); ms>=0)
    fade.to(0.f,ms);
  if(const int32_t ms = wantedIn.exchange(-1); ms>=0)
    level.to(wanted.load(),ms);
  size_t n = 0;
  if(prepare()) {
    for(; n<frames; ++n) {
      float l = 0, r = 0;
      if(!song->sample(l,r)) {
        const bool last = index+1>=track.files.size();
        song.reset();
        if(last && !track.loop)
          ended(); else
          begin(last ? 0 : index+1,0);
        break;
        }
      const float gain = fade.step()*level.step();
      out[n*2]   = int16_t(std::clamp(std::lround(l*gain),-32768l,32767l));
      out[n*2+1] = int16_t(std::clamp(std::lround(r*gain),-32768l,32767l));
      }
    if(song!=nullptr)
      atTime.store(uint32_t(song->frames*1000/song->rate));
    }
  std::fill(out+n*2,out+frames*2,int16_t(0));
  // silent for good: nothing is decoded any more
  if(fade.target==0.f && fade.left==0 && !done) {
    done = true;
    song.reset();
    }
  }

Mp3Music::State Mp3Music::state() const {
  return State{atIndex.load(),atTime.load(),isOver.load()};
  }

void Mp3Music::setVolume(float volume, int32_t ms) {
  wanted.store(volume);
  wantedIn.store(std::max(ms,0));
  }
