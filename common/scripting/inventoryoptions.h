#pragma once

#include <cstdint>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace Scripting {

/// The inventory with the categories of a mod (inventory.configure in JS). The inventory is as before until a running mod
/// sets `active`. Which category an item is in is asked with the event inventory:category, once for an instance.
/// inventory.layout(...): the size of the windows of the inventory on a touch screen, `active: false` is the look of the game
struct InventorySize {
  bool  active     = false;
  int   columns    = 3;             // of a list
  int   rows       = 6;
  float slot       = 1.f;           // the slots, compared to the ones of the game; they never leave the screen
  float info       = 1.f;           // the width and the height of the description
  float infoHeight = 1.f;
  float text       = 1.f;
  bool operator==(const InventorySize&) const = default;
  };

struct InventoryOptions {
  struct Category {
    std::string id, name;                 // the name is in the code page of the game
    std::string image, selected;          // the textures of the tab
    bool        all = false;              // every item is in it
    };
  struct Button {
    std::string id, image, selected;      // the textures of the button, `selected` while it is on
    bool        on = false;
    };
  /// a picture in the slot of an item (inventory.icons), also without categories of the mod
  struct Icon {
    std::string                     image;
    std::unordered_set<std::string> instances;                 // upper case
    int                             box[4] = {0,0,8192,8192};  // left, top, right, bottom: the slot is 8192 wide and high
    float                           alpha  = 1.f;
    bool                            own    = false;            // only in the bag of the player
    bool                            behind = false;            // under the item
    };

  bool                     active  = false;
  std::vector<Icon>        icons;         // the first one is drawn first
  std::vector<Category>    categories;    // at most MaxCategories
  std::vector<Button>      buttons;       // next to the actions of the item, at most MaxButtons
  bool                     tabs    = true;
  bool                     side    = false;   // the tabs are at the side of the list, else under it
  bool                     sync    = true;    // both lists of a trade show the same category
  bool                     cycle   = true;    // after the last category comes the first one
  std::string              slot, slotSelected, slotEquipped, slotEquippedSelected;   // textures of the slots
  std::string              newText;                                                  // in the code page of the game

  /// categories with a list of their own: the instances (upper case) by the id of the category
  std::unordered_map<std::string,std::unordered_set<std::string>> lists;
  std::unordered_set<std::string>                                 marks;      // the items with newText
  std::string                                                     message;    // instead of the name of the category
  std::unordered_set<std::string>                                 used;       // marked as the things that are worn (upper case), also without categories
  bool                                                            typing  = false;   // the keys are for the mod (inventory:key)
  bool                                                            finding = false;   // all the lists show what the mod finds (inventory:find)
  uint32_t                                                        findVersion = 0;   // another one: it looks for something else

  static constexpr size_t  MaxCategories = 24;
  static constexpr size_t  MaxButtons    = 4;
  };

}
