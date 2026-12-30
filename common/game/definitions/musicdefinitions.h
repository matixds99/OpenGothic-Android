#pragma once

#include <zenkit/DaedalusVm.hh>
#include <zenkit/addon/daedalus.hh>

#include <memory>
#include <unordered_map>

class MusicDefinitions final {
  public:
    MusicDefinitions();
    ~MusicDefinitions();

    const zenkit::IMusicTheme* operator[](std::string_view name) const;
    struct RecordedTrack {
      zenkit::IMusicTheme theme = {};
      int32_t loopStart = 0;
      int32_t fadeOut = 0;
      int32_t fadeIn = 0;
      std::string next;         // plays after this one, instead of this one again
      };
    const RecordedTrack* recordedTrack(std::string_view file) const;
    const RecordedTrack* recordedTrack(uint32_t instance) const;
    bool hasRecordedMusic() const { return !recorded.empty(); }
    /// the recordings of an edition with other names of the files (music.recorded of the mods). `menu`: one file, or two: the first one once, then the second one
    bool useRecordedMusic(std::string_view ext, const std::vector<std::string>& menu);

  private:
    std::unique_ptr<zenkit::DaedalusVm>  vm;
    std::vector<std::shared_ptr<zenkit::IMusicTheme>> themes;
    void loadRecordedMusic(std::string_view ext, const std::vector<std::string>& menuFiles);
    std::unordered_map<std::string,RecordedTrack> recorded;
    std::unordered_map<uint32_t,std::string> recordedIds;
    std::unordered_map<std::string,zenkit::IMusicTheme> recordedThemes;
  };
