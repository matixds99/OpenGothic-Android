#pragma once

#include <cstdint>

namespace Scripting {

/// What a mod changes on the screen of the game (hud.configure in JS). Everything is vanilla until a running mod sets
/// `active`. The colors of the names, the icons and the labels are asked with the events hud:focus and hud:label.
struct HudOptions {
  bool        active       = false;
  bool        hideBars     = false;     // the bars of the hero are not there
  bool        usedAmmo     = false;     // the ammunition of the weapon is marked in the inventory
  bool        largeItem    = false;     // the model of the selected item is large
  bool        labels       = false;     // labels of the items in the inventory (hud:label)
  float       labelScale   = 1.25f;
  bool        labelBehind  = false;
  bool        keepLock     = false;     // the part of the code of a lock that was found stays after a mistake
  bool        wideDialog   = false;     // the box of a dialog is as wide as the screen, the text is in the middle of it
  bool        logColors    = false;     // new and changed topics of the journal have a color:
  uint32_t    logNew       = 0xFFFFFF;
  uint32_t    logChanged   = 0xFFFFFF;
  };

}
