#pragma once

#include <atomic>
#include <cstdint>
#include <functional>
#include <initializer_list>
#include <string>
#include <string_view>
#include <variant>
#include <vector>

#include "scripting/watchflag.h"

class Npc;
class Item;

namespace Scripting {

/// A place where the game does what a function of the original engine does: oCNpc::CanUse is the check of the conditions of an item
/// in Inventory::setSlot. A mod may wrap it (places.wrap): it is asked around the work of the game, which `original` does, may give
/// another result and may not let the work be done (it does not call `original`). The module Union calls the hooks of the plugins in
/// it. Without such a mod the place is `original()` and a flag that is read. A place is a variable of its file: places.list() knows
/// all of them from the start of the program.
class Place final {
  public:
    using Arg = std::variant<int32_t,Npc*,Item*>;

    /// `args`: what the mods get besides the character, for the list ("item", "npc")
    Place(std::string_view name, std::string_view args);
    Place(const Place&) = delete;

    template<class F>
    int32_t operator()(Npc& self, std::initializer_list<Arg> args, F&& original) {
      if(flag.load(std::memory_order_relaxed)==0)
        return original();
      return ask(self,std::vector<Arg>(args),std::function<int32_t()>(std::forward<F>(original)));
      }

    const std::string& name() const { return title; }
    const std::string& arguments() const { return args; }
    static const std::vector<const Place*>& all();

  private:
    int32_t ask(Npc& self, std::vector<Arg> args, std::function<int32_t()> original);   // in game_places.cpp

    std::string            title, args;
    std::atomic<uint32_t>& flag;
  };

}
