#pragma once

#include <Tempest/Log>

#include <chrono>
#include <cstdint>

/// How long the parts of the start and of the loading take: a line in the log of the player for each of them, with the time since the
/// program has started and since the last mark. Without it a log does not tell what a slow start waits for.
class StartClock final {
  public:
    static void mark(const char* what) {
      auto&      c     = inst();
      const auto now   = std::chrono::steady_clock::now();
      const auto total = std::chrono::duration_cast<std::chrono::milliseconds>(now-c.begin).count();
      const auto part  = std::chrono::duration_cast<std::chrono::milliseconds>(now-c.last).count();
      c.last = now;
      Tempest::Log::i("[time] ",what,": +",int(part)," ms, ",int(total)," ms since the start");
      }

    /// the next mark counts from here
    static void restart() { inst().last = std::chrono::steady_clock::now(); }

  private:
    using Time = std::chrono::steady_clock::time_point;
    Time begin = std::chrono::steady_clock::now(), last = begin;

    static StartClock& inst() {
      static StartClock c;
      return c;
      }
  };
