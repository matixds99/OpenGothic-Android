#pragma once

#include <string>

namespace Union {

/// type_info::name() of Visual C++: ".P8oCNpc@@AEXH@Z" is "void (__thiscall oCNpc::*)(int)". The name as it is when a part of
/// it is not known.
std::string typeName(const std::string& decorated);

}
