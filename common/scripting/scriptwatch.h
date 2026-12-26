#pragma once

#include <atomic>
#include <cstdint>
#include <memory>
#include <optional>
#include <string>
#include <string_view>
#include <type_traits>
#include <variant>
#include <vector>

#include <zenkit/DaedalusScript.hh>

#include "scripting/watchflag.h"

/// scripts.watch: the mods see a function of the scripts that the game answers, after it has run, with its arguments and its result, and
/// may give another result. The place of the original engine that runs behind such a function (Npc_GetAttitude: oCNpc::GetAttitude) is
/// reached so by a mod, without the game knowing the mod. GameScript::bindExternal asks here; nothing is done while no mod watches.
namespace Scripting {

/// a value of a function of the scripts: nothing (void, or no character), a number, a text (in the code page of the game), an object
using ScriptValue = std::variant<std::monostate,int32_t,float,std::string,std::shared_ptr<zenkit::DaedalusInstance>>;

/// The mods that watch the function see it; nullopt: the result stays. A world is loaded in a thread of its own, this waits for the mods
std::optional<ScriptValue> watchResult(std::string_view name, const std::vector<ScriptValue>& args, const ScriptValue& result);

inline ScriptValue toScriptValue(int v)                      { return int32_t(v); }
inline ScriptValue toScriptValue(bool v)                     { return int32_t(v ? 1 : 0); }
inline ScriptValue toScriptValue(float v)                    { return v; }
inline ScriptValue toScriptValue(std::string_view v)         { return std::string(v); }
inline ScriptValue toScriptValue(const std::string& v)       { return v; }
template<class T>
ScriptValue toScriptValue(const std::shared_ptr<T>& v) {
  if constexpr(std::is_base_of_v<zenkit::DaedalusInstance,T>)
    return std::static_pointer_cast<zenkit::DaedalusInstance>(v);
  else
    return std::monostate();
  }
/// what the mods are not given (a function of the scripts as an argument): nothing
template<class T>
ScriptValue toScriptValue(const T&) { return std::monostate(); }

/// the value of the mods as a result of the type R, `keep` when it is not one
template<class R>
R fromScriptValue(const ScriptValue& v, const R& keep) {
  if constexpr(std::is_same_v<R,bool>) {
    if(auto* i = std::get_if<int32_t>(&v)) return *i!=0;
    if(auto* f = std::get_if<float>(&v))   return *f!=0.f;
    }
  else if constexpr(std::is_integral_v<R>) {
    if(auto* i = std::get_if<int32_t>(&v)) return R(*i);
    if(auto* f = std::get_if<float>(&v))   return R(int32_t(*f));
    }
  else if constexpr(std::is_floating_point_v<R>) {
    if(auto* f = std::get_if<float>(&v))   return R(*f);
    if(auto* i = std::get_if<int32_t>(&v)) return R(*i);
    }
  else if constexpr(std::is_same_v<R,std::string>) {
    if(auto* s = std::get_if<std::string>(&v)) return *s;
    }
  else if constexpr(requires { typename R::element_type; }) {
    using T = typename R::element_type;
    if constexpr(std::is_base_of_v<zenkit::DaedalusInstance,T>) {
      if(std::holds_alternative<std::monostate>(v))
        return nullptr;
      if(auto* p = std::get_if<std::shared_ptr<zenkit::DaedalusInstance>>(&v))
        if(auto t = std::dynamic_pointer_cast<T>(*p))
          return t;
      }
    }
  return keep;
  }

}
