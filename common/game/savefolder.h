#pragma once

#include <filesystem>
#include <string>
#include <string_view>

/// Each mod has a folder of its own for the saves: "Saves/<name of the ini of the mod>/". The files keep the names that they had
/// next to each other in one folder ("odysseepl_save_slot_1.sav"): the launcher tells by them which game a save belongs to.
namespace SaveFolder {
  /// "Odyssee_PL" for ".../System/Odyssee_PL.ini", empty when nothing is left that can be the name of a folder
  std::string name(std::string_view iniPath);

  /// Makes the folder in `work` and moves the saves of the mod there that were made before the mods had folders (files of `work`
  /// that begin with `prefix`, for example "odysseepl_"). A save that the folder has already is never written over, the moved one
  /// gets a free slot. Returns the path relative to `work` with a slash at the end, empty when the folder cannot be made:
  /// the saves stay where they were then.
  std::string prepare(const std::filesystem::path& work, const std::string& name, const std::string& prefix, size_t& moved);
  }
