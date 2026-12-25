#pragma once

#include <Tempest/Log>

#include <array>
#include <chrono>
#include <cstdint>

/// What the slow frames wait for. Every 5 seconds one line in the log of the player, and only when a frame was slow: how many of them, and the
/// parts of the longest one. An average does not tell why a game stutters.
class FrameClock final {
  public:
    enum Part : uint8_t { Mods, Scripts, World, Paint, Render, Submit, Count };

    /// measures a part of the frame. Scripts (the functions that a mod answers for the scripts of the game) runs inside of World
    struct Scope final {
      explicit Scope(Part p):part(p),begin(Clock::now()) {}
      ~Scope() { inst().now[part] += Clock::now()-begin; }
      Scope(const Scope&) = delete;
      Part              part;
      std::chrono::steady_clock::time_point begin;
      };

    /// a frame is over. `inGame` false: a menu or the loading, it does not count
    static void frame(bool inGame) {
      auto&      c = inst();
      const auto t = Clock::now();
      const auto d = t-c.last;
      c.last = t;
      if(inGame && c.wasInGame) {
        ++c.frames;
        c.sum += d;
        if(d>=Slow)
          ++c.slow;
        if(d>c.longest) {
          c.longest = d;
          c.worst   = c.now;
          }
        }
      if(!inGame)
        c.reset(t);
      c.wasInGame = inGame;
      c.now       = {};
      if(inGame && t-c.since>=Every) {
        if(c.slow>0 && c.frames>0) {
          static const char* names[Count] = {"the mods ","the scripts in the mods ","the world ","the interface ","the drawing ","the GPU "};
          Tempest::Log::d("[frames] ",c.frames," in 5 s, ",ms(c.sum)/int(c.frames)," ms each, ",c.slow," slow, the longest ",ms(c.longest)," ms: ",
                          names[0],ms(c.worst[0]),", ",names[2],ms(c.worst[2])," (",names[1],ms(c.worst[1]),"), ",
                          names[3],ms(c.worst[3]),", ",names[4],ms(c.worst[4]),", ",names[5],ms(c.worst[5]));
          }
        c.reset(t);
        }
      }

  private:
    using Clock = std::chrono::steady_clock;
    using Time  = Clock::duration;
    static constexpr Time Slow  = std::chrono::milliseconds(50);
    static constexpr Time Every = std::chrono::seconds(5);

    std::array<Time,Count> now{}, worst{};
    Clock::time_point      last = Clock::now(), since = last;
    Time                   sum{}, longest{};
    uint32_t               frames = 0, slow = 0;
    bool                   wasInGame = false;

    static int ms(Time t) { return int(std::chrono::duration_cast<std::chrono::milliseconds>(t).count()); }

    void reset(Clock::time_point t) {
      since   = t;
      sum     = {};
      longest = {};
      worst   = {};
      frames  = 0;
      slow    = 0;
      }

    static FrameClock& inst() {
      static FrameClock c;
      return c;
      }
  };
