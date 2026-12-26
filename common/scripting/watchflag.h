#pragma once

#include <atomic>
#include <cstdint>
#include <string_view>

namespace Scripting {

/// How many mods watch the function of the scripts (scripts.watch; the name in lower case). The flag stays as long as the program does:
/// GameScript::bindExternal keeps it and only reads it at a call. In modhost.cpp
std::atomic<uint32_t>& watchFlag(std::string_view name);

}
