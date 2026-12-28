#pragma once

#include <cstdint>
#include <map>
#include <string>
#include <vector>

namespace Scripting {

/// What a mod changes in the rules of the game (rules.configure in JS). Everything is vanilla until a running mod sets `active`,
/// and again when the mod stops.
struct GameRules {
  bool        active         = false;
  // a blow of the hero with a weapon
  int         splashTargets  = 0;       // how many more enemies in reach are hit, -1: all
  float       splashDamage   = 0.1f;    // a part of the damage before the armor, for all but the first one
  // the bow and the spells
  bool        freeAim        = false;   // the shot goes where the camera looks, nothing turns the hero to the target
  std::string aimImage;                 // the texture in the middle of the screen while the hero aims
  float       aimSize        = 1.f;     // the side of it, 1: a 20th of the height of the screen
  // The weapons (bits) with which the game does not turn the hero to the one in the focus: 1 in the hand, 2 bow and crossbow, 4 magic
  int         turnFree       = 0;
  // the walk
  bool        stepsFree      = false;   // a jump back and the steps to the side do not turn the hero to the enemy
  // the rest
  float       talkVolume     = 1.f;     // the sounds around while the hero talks
  bool        skipTalk       = false;   // Shift, or a finger held on the screen, skips the whole talk up to the next choice
  float       hourSeconds    = 0.f;     // the length of an hour of the game, 0: of the game
  bool        newTopicFirst  = false;   // a new entry moves its topic to the begin of the journal
  // what a list of the journal shows: the name of the list in MENU.DAT -> CURRENTMISSIONS, OLDMISSIONS, FAILEDMISSIONS or LOG.
  // A list that is not here shows what its USERSTRING says
  std::map<std::string,std::string> journalLists;
  std::vector<std::string> lastOverlays;   // the animations of these win over the ones that come later
  };

/// A button of a mod on the screen of the game (touch.buttons)
struct TouchButton {
  std::string id, image, text;            // UTF-8
  bool        on = false;
  bool        colored = false;            // `color` 0xRRGGBB, else the look of the other buttons
  uint32_t    color   = 0;
  bool operator==(const TouchButton&) const = default;
  };

}
