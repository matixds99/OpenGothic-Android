#pragma once

#include <zenkit/addon/daedalus.hh>

#include <Tempest/SoundDevice>
#include <Tempest/SoundEffect>
#include <optional>
#include <string>
#include <vector>

class FadingSound;
class Mp3Music;

class GameMusic final {
  public:
    GameMusic();
    GameMusic(const GameMusic&)=delete;
    ~GameMusic();

    static GameMusic& inst();
    static bool       isReady() { return instance!=nullptr; }   // the mods stop after it when the program ends

    enum Music : uint8_t {
      SysLoading
      };

    enum Tags : uint8_t {
      Day = 0,
      Ngt = 1<<0,

      Std = 0,
      Fgt = 1<<1,
      Thr = 1<<2
      };

    static Tags mkTags(Tags daytime,Tags mode);

    void      setEnabled(bool e);
    bool      isEnabled() const;
    void      setMusic(Music m);
    void      setMusic(const zenkit::IMusicTheme &theme, Tags t);
    void      clearZoneMusic();
    void      stopMusic();
    void      overrideTrack(uint32_t instance);
    void      clearTrackOverride();

    /// MP3 files instead of the theme, until the game plays another theme (the module `music` of the mods)
    struct Files {
      std::vector<std::string> names;
      float                    volume  = 1.f;
      int32_t                  fadeIn  = 0, fadeOut = 0;   // ms
      bool                     loop    = true;
      size_t                   index   = 0;                // where to begin
      uint32_t                 time    = 0;
      };
    struct FilesState { size_t index = 0; uint32_t time = 0; bool over = false; };
    bool      playFiles(Files files);
    void      setFilesVolume(float volume, int32_t ms);
    /// the theme of the game again
    void      stopFiles();
    std::optional<FilesState> filesState() const;

  private:
    struct MusicProvider;
    struct OpenGothicMusicProvider;
    struct GothicKitMusicProvider;
    struct RecordedMusic;

    void      setupSettings();
    void      playCurrent();

    static GameMusic* instance;

    struct {
      zenkit::IMusicTheme theme = {};
      Tags                tags  = Tags::Std;
      } currentMusic;

    int                  provider = -1;
    Tempest::SoundDevice device;
    Tempest::SoundEffect sound;
    MusicProvider*       impl = nullptr;
    bool                 enabled = true;
    bool                 zoneMusicActive = true;
    Tempest::SoundEffect recordedSound, outgoingSound;
    FadingSound*         recordedImpl = nullptr;
    Mp3Music*            filesImpl    = nullptr;    // the same as recordedImpl while the files of a mod play
    std::string          recordedFile;
    int32_t              recordedFadeOut = 0;
    bool                 recordedStartNext = false;
    std::optional<zenkit::IMusicTheme> overrideTheme;
  };
