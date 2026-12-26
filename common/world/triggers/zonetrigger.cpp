#include "zonetrigger.h"

#include <zenkit/vobs/Trigger.hh>

#include "world/objects/npc.h"
#include "world/world.h"
#include "scripting/engineplace.h"

// oCTriggerChangeLevel::TriggerTarget(the player) of the original: {the world, the place in it}
static Scripting::Place triggerChangeLevelPlace("oCTriggerChangeLevel::TriggerTarget","text,text");

ZoneTrigger::ZoneTrigger(Vob* parent, World &world, const zenkit::VTriggerChangeLevel& trig, Flags flags)
  :AbstractTrigger(parent,world,trig,flags){
  levelName = trig.level_name;
  startVobName = trig.start_vob;
  }

void ZoneTrigger::onIntersect(Npc &n) {
  // the original (oCTriggerChangeLevel::TriggerTarget): a player transformed by a spell is transformed back
  // (oCSpell::EndTimedEffect) and stays in this world, the trigger changes the level the next time
  if(n.isPlayer() && n.isTransformedBySpell()) {
    n.transformBack();
    return;
    }
  onTrigger(TriggerEvent());
  if(n.isPlayer())
    triggerChangeLevelPlace(n,{levelName,startVobName},[&](const std::vector<Scripting::Place::Arg>& a) {
      world.triggerChangeWorld(Scripting::Place::textOf(a,0,levelName), Scripting::Place::textOf(a,1,startVobName));
      return 0;
      });
  }

void ZoneTrigger::onTrigger(const TriggerEvent& evt) {
  AbstractTrigger::onTrigger(evt);
  }
