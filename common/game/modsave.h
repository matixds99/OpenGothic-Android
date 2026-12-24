#pragma once

#include <cstdint>
#include <map>
#include <mutex>
#include <string>

class Serialize;

/// What the mods keep in a savegame (the object `savegame` of the scripts): every mod has names with a text. It goes with the
/// game that runs: empty in a new one, read with a savegame and written to it.
class ModSave final {
  public:
    static ModSave& inst();

    bool     get(const std::string& mod, const std::string& key, std::string& out) const;
    bool     set(const std::string& mod, const std::string& key, std::string value);
    void     erase(const std::string& mod, const std::string& key);

    void     clear();
    void     save(Serialize& fout) const;
    void     load(Serialize& fin);

    /// the game was saved or loaded just now
    void     touch();
    /// ms since then
    uint64_t age() const;

  private:
    static constexpr size_t MaxSize = 256*1024;   // of a mod

    mutable std::mutex                                        sync;
    std::map<std::string,std::map<std::string,std::string>> data;
    uint64_t                                                  touched = 0;
  };
