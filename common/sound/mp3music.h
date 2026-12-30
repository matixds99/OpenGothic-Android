#pragma once

#include <Tempest/SoundEffect>

#include <atomic>
#include <cstdint>
#include <functional>
#include <future>
#include <memory>
#include <string>
#include <vector>

/// A stream of GameMusic that can be told to go silent: the next one comes in meanwhile
class FadingSound : public Tempest::SoundProducer {
  public:
    using Tempest::SoundProducer::SoundProducer;
    std::atomic<int32_t> fadeOut{-1};   // ms, taken by the thread of the sound
  };

/// MP3 files (dr_mp3), WAV files (wavfile.h) and OGG files (oggfile.h) one after the other. Which files, when and how loud is the work of a mod (`music` of the scripts), here they are
/// only read and decoded: every file in a thread of its own, there is silence until it is ready.
class Mp3Music final : public FadingSound {
  public:
    /// the bytes of a file, false: there is none
    using Reader = std::function<bool(const std::string& name, std::vector<uint8_t>& data)>;
    using Failed = std::function<void(const std::string& name)>;
    using Opened = std::function<void(const std::string& what)>;   // what is known of the file, for the log

    struct Track {
      std::vector<std::string> files;
      float                    volume = 1.f;
      int32_t                  fadeIn = 0;       // ms
      bool                     loop   = true;    // the first file again after the last one
      size_t                   index  = 0;       // where to begin: the file and its ms
      uint32_t                 time   = 0;
      };

    struct State {
      size_t   index = 0;
      uint32_t time  = 0;
      bool     over  = false;                    // the last file has ended, or none of them can be played
      };

    Mp3Music(Track track, Reader read, Failed failed, Opened opened = nullptr);
    ~Mp3Music() override;

    void  renderSound(int16_t* out, size_t frames) override;
    State state() const;
    void  setVolume(float volume, int32_t ms);

  private:
    struct Song;
    struct Ramp {
      float    now = 0.f, target = 0.f;
      uint64_t left = 0;
      void     to(float v, int32_t ms);
      float    step();
      };

    static std::unique_ptr<Song> load(const std::string& name, uint32_t time, const Reader& read, const Failed& failed, const Opened& opened);
    void     begin(size_t index, uint32_t time);
    bool     prepare();                          // whether there is a file to play now
    void     ended();

    const Track           track;
    const Reader          read;
    const Failed          failed;
    const Opened          opened;

    // the thread of the sound
    std::unique_ptr<Song>              song;
    std::future<std::unique_ptr<Song>> next;
    size_t                             index  = 0;
    size_t                             broken = 0;       // files in a row that cannot be played
    Ramp                               fade, level;
    bool                               done   = false;

    std::atomic<size_t>   atIndex{0};
    std::atomic<uint32_t> atTime{0};
    std::atomic_bool      isOver{false};
    std::atomic<float>    wanted{1.f};
    std::atomic<int32_t>  wantedIn{-1};
  };
