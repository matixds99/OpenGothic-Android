#pragma once

#include <atomic>
#include <filesystem>
#include <thread>
#include <vector>

/// Reads files once, so the system keeps them in the memory that nobody uses. The archives of the game are mapped: a part of them is read
/// from the storage of the phone when the game needs it for the first time (a sound of a hit, an animation, a texture), and the
/// frame waits for it. The system takes this memory back when a program needs it, it does not count for the game.
class ReadAhead final {
  public:
    ReadAhead() = default;
    ~ReadAhead() { stop(); }

    /// the small files first, as long as there is free memory; the files of the last call are not read any more
    void start(std::vector<std::filesystem::path> files);
    void stop();

    /// how much may be read when `available` bytes of the memory are free: a quarter of it, nothing on a phone that has little
    static uint64_t budget(uint64_t available);
    /// the files that fit in `budget`, the small ones first
    static std::vector<std::filesystem::path> choose(std::vector<std::filesystem::path> files, uint64_t budget);

  private:
    void              run(std::vector<std::filesystem::path> files);

    std::thread       th;
    std::atomic<bool> stopped {false};
  };
