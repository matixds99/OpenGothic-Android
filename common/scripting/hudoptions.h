#pragma once

#include <cstdint>
#include <string>

namespace Scripting {

/// What a mod changes on the screen of the game (hud.configure in JS). Everything is vanilla until a running mod sets
/// `active`. The colors of the names, the icons and the labels are asked with the events hud:focus and hud:label.
struct HudOptions {
  enum Values : int { Off = 0, Above = 1, Beside = 2, Inside = 3 };

  bool        active       = false;
  int         barValues    = Off;       // numbers of the bars: over them, beside them, in them
  std::string barNames[3];              // before the numbers of health, mana and breath, in the code page of the game
  bool        focusBar     = false;     // the health of the character in the focus is over his name
  int         focusValues  = -1;        // the number of the bar of the one in the focus as barValues, -1: like the bars of the hero
  bool        hideBars     = false;     // the bars of the hero are not there
  bool        recovery     = false;     // the bars show in the inventory what the selected item gives back
  bool        usedAmmo     = false;     // the ammunition of the weapon is marked in the inventory
  bool        largeItem    = false;     // the model of the selected item is large
  bool        labels       = false;     // labels of the items in the inventory (hud:label)
  float       labelScale   = 1.25f;
  bool        labelBehind  = false;
  bool        keepLock     = false;     // the part of the code of a lock that was found stays after a mistake
  bool        wideDialog   = false;     // the box of a dialog is as wide as the screen, the text is in the middle of it
  bool        logColors    = false;     // new and changed topics of the journal have a color
  int         quickSave    = 0;         // 1: quick saves have the numbers of the mod, 2: and older ones stay longer
  std::string saveText, loadText;       // printed with the name of the quick save, in the code page of the game
  };

}
