#pragma once

#include <atomic>
#include <cstdint>
#include <functional>
#include <initializer_list>
#include <string>
#include <string_view>
#include <type_traits>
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
/// all of them from the start of the program. An `original` that takes the arguments gets the numbers that the mods have given to
/// `original([...])`: a hook of oCNpc::ChangeAttribute may change the value, as on a PC.
class Place final {
  public:
    using Arg = std::variant<int32_t,Npc*,Item*>;

    /// `args`: what the mods get besides the character, for the list ("item", "npc")
    Place(std::string_view name, std::string_view args);
    Place(const Place&) = delete;

    template<class F>
    int32_t operator()(Npc& self, std::initializer_list<Arg> args, F&& original) {
      if constexpr(std::is_invocable_v<F&,const std::vector<Arg>&>) {
        if(flag.load(std::memory_order_relaxed)==0) {
          const std::vector<Arg> a(args);
          return int32_t(original(a));
          }
        return ask(self,std::vector<Arg>(args),[&original](const std::vector<Arg>& a) { return int32_t(original(a)); });
        } else {
        if(flag.load(std::memory_order_relaxed)==0)
          return int32_t(original());
        return ask(self,std::vector<Arg>(args),[&original](const std::vector<Arg>&) { return int32_t(original()); });
        }
      }

    /// the number at `i` of the arguments, `def` when it is not one
    static int32_t intOf(const std::vector<Arg>& args, size_t i, int32_t def) {
      if(i<args.size())
        if(auto* v = std::get_if<int32_t>(&args[i]))
          return *v;
      return def;
      }

    const std::string& name() const { return title; }
    const std::string& arguments() const { return args; }
    static const std::vector<const Place*>& all();

  private:
    int32_t ask(Npc& self, std::vector<Arg> args, std::function<int32_t(const std::vector<Arg>&)> original);   // in game_places.cpp

    std::string            title, args;
    std::atomic<uint32_t>& flag;
  };

}
