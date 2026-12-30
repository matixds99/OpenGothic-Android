#pragma once

#include <zenkit/DaedalusVm.hh>

#include "game/serialize.h"

/// A savegame keeps the numbers of the symbols of the scripts (the instances of the characters and of the items, the functions of the states, the
/// dialogs). An update of a modification moves them: "Cannot init USE_GOLDGOODS_STR: not an instance". The mods are asked for the new numbers
/// (the events save:symbols and save:lost, mods/union/lib/savesymbols.js); without such a mod a savegame is written and read as before.
namespace SaveSymbols {
  /// the entry game/symtab, the names of the functions and of the instances: only for a mod that asks for them
  void                 write(Serialize& fout, zenkit::DaedalusVm& vm);
  /// the numbers of the savegame -> the numbers now, nullptr: the scripts are the same or no mod knows them
  Serialize::SymbolMap build(Serialize& fin, zenkit::DaedalusVm& vm);
  /// `inner` a visited world -> its savegame, `outer` that savegame -> now
  Serialize::SymbolMap compose(const Serialize::SymbolMap& inner, const Serialize::SymbolMap& outer);
  }
