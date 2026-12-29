#pragma once

#include <string>
#include <string_view>

namespace zenkit { class DaedalusVm; }

/// NB fix 344 (issue #46 of borsuczyna/OpenGothic-Android): the texts that the port adds to New Balance (its options, the
/// buttons and the tabs of the touch inventory, the status screen, the texts of the plugin without AB_Translation.lbr) were
/// only Polish, and in the Russian New Balance (fonts in cp1251) they were Polish words with wrong letters. The language of
/// the mod is read from its own texts (GOTHIC.DAT: RX_MENU_TITLE_STR_*), the texts of the port are kept in Polish (cp1250)
/// in the code and translated here (Russian in cp1251, English).
namespace NbLang {
  enum class Lang { Pl, Ru, En };

  /// the language of a sample of the texts of the mod (in the code page of its fonts)
  Lang detect(std::string_view sample);
  /// the language read from the scripts of the game (the world, else the menu: noteSample)
  Lang current();
  /// the texts of GOTHIC.DAT that the menu has read (no world yet)
  void noteSample(std::string_view sample);
  /// the language of the scripts of this vm (cached)
  Lang fromVm(zenkit::DaedalusVm& vm);
  /// a Polish text of the port (cp1250) in the language of the mod; unknown texts stay as they are
  std::string_view tr(std::string_view pl);
  std::string_view tr(std::string_view pl, Lang lang);
  }
