#pragma once

#include <cstdint>
#include <string>
#include <vector>

/// The WAV files that the engine does not read or reads wrong. It takes 8 and 16 bits and the ADPCM of Gothic, and refuses a file with one wrong length in it;
/// the mods have files with 24 or 32 bits, with MP3 inside, with a last part that is cut off.
class WavFile final {
  public:
    /// the same sound as a plain file that the engine reads, empty: it cannot be made. `what`: what the file is, for the log
    static std::vector<uint8_t> plain(const std::vector<uint8_t>& file, std::string& what);
    /// the engine takes the file for something else and plays noise: ADPCM of Microsoft, A-law, mu-law
    static bool misread(const std::vector<uint8_t>& file);
  };
