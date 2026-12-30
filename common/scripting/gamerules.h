#pragma once

#include <cstdint>
#include <map>
#include <string>
#include <vector>

#include "game/questlog.h"

namespace Scripting {

/// A list of the journal that a mod fills (rules.configure, journalTopics): the bestiary of the scripts. The texts are the ones of the game
struct JournalList {
  struct Topic {
    QuestLog::Quest quest;
    std::string     image;               // a texture over the text, or empty
    };
  std::string        name, title;        // the name of the list in MENU.DAT; the title is for a menu without a button for it
  bool               open = true;        // false: the journal does not show it yet
  std::vector<Topic> topics;             // as they are on the screen
  };

/// What a mod changes in the rules of the game (rules.configure in JS). Everything is vanilla until a running mod sets `active`,
/// and again when the mod stops.
struct GameRules {
  bool        active         = false;
  // the bow and the spells
  bool        freeAim        = false;   // the shot goes where the camera looks, nothing turns the hero to the target
  // The weapons (bits) with which the game does not turn the hero to the one in the focus: 1 in the hand, 2 bow and crossbow, 4 magic
  int         turnFree       = 0;
  bool        sureShots      = false;   // an arrow that has met a character hurts it, the skill and the way do not decide
  // the walk
  bool        stepsFree      = false;   // a jump back and the steps to the side do not turn the hero to the enemy
  // the side steps do not turn the hero to the enemy, only the action key does. The lock of a target turns him to it only while he stands
  bool        partialFocus   = false;
  // the rest
  float       talkVolume     = 1.f;     // the sounds around while the hero talks
  bool        skipTalk       = false;   // Shift, or a finger held on the screen, skips the whole talk up to the next choice
  float       hourSeconds    = 0.f;     // the length of an hour of the game, 0: of the game
  bool        newTopicFirst  = false;   // a new entry moves its topic to the begin of the journal
  // what a list of the journal shows: the name of the list in MENU.DAT -> CURRENTMISSIONS, OLDMISSIONS, FAILEDMISSIONS or LOG.
  // A list that is not here shows what its USERSTRING says
  std::map<std::string,std::string> journalLists;
  std::vector<JournalList> journalTopics;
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
