#pragma once

#include <array>
#include <chrono>
#include <cstdint>
#include <thread>

/// What the slow frames wait for. Every 5 seconds one line in the log of the player, and only when a frame was slow: how many of them, and the
/// parts of the longest one. An average does not tell why a game stutters.
class FrameClock final {
  public:
    /// the parts of a frame. Inside of World: Npcs (the characters with their states), Perception (what they notice), GameScripts (the
    /// scripts of the game, also inside of the two before), Ikarus (the frame functions of the scripts), Physics, ModEvents (the
    /// events of the mods, also from the parts before) and Scripts (the functions that a mod answers for the scripts of the game)
    /// Animation: the bones of the models and the camera after the tick. What no part measures is "the rest": the frames that waited for the
    /// GPU (the pass is dropped when the last picture is not drawn yet), the swap of the memory, the events of Android
    enum Part : uint8_t { Mods, Scripts, World, Paint, Render, Submit, Npcs, Perception, GameScripts, Ikarus, Physics, ModEvents, Animation, FarNpcs, Count };

    /// measures a part of the frame, on the thread of the frames only (a world is loaded in a thread of its own); a part inside of itself
    /// (a script that calls a script) is counted once
    struct Scope final {
      explicit Scope(Part p):part(p),counted(onMain()),active(counted && depth()[p]++==0),begin(active ? Clock::now() : Clock::time_point()) {}
      ~Scope() {
        if(!counted)
          return;
        if(active)
          inst().now[part] += Clock::now()-begin;
        --depth()[part];
        }
      Scope(const Scope&) = delete;
      Part                                  part;
      bool                                  counted;
      bool                                  active;
      std::chrono::steady_clock::time_point begin;
      };

    /// how many characters the world has, and how many of them are farther than 45 m from the player (FarNpcs: their part of Npcs)
    static void characters(size_t all, size_t far) { if(onMain()) { inst().npcs = all; inst().farNpcs = far; } }

    /// a pass of the frames waited for the GPU: the picture before is not drawn yet
    static void waited() { if(onMain()) ++inst().waits; }

    /// the frame is in this part now (on the thread of the frames)
    static bool inside(Part p) { return onMain() && depth()[p]>0; }

    /// a frame is over. `inGame` false: a menu or the loading, it does not count. In mainwindow.cpp: this header stays without Tempest,
    /// ModHost measures its events with it
    static void frame(bool inGame);

  private:
    using Clock = std::chrono::steady_clock;
    using Time  = Clock::duration;
    static constexpr Time Slow  = std::chrono::milliseconds(50);
    static constexpr Time Every = std::chrono::seconds(5);

    std::array<Time,Count> now{}, worst{};
    std::thread::id        main;
    uint32_t               waits = 0, worstWaits = 0;
    size_t                 npcs = 0, farNpcs = 0;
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

    static bool onMain() { return std::this_thread::get_id()==inst().main; }
    static std::array<int,Count>& depth() {
      thread_local std::array<int,Count> d{};
      return d;
      }

    static FrameClock& inst() {
      static FrameClock c;
      return c;
      }
  };
