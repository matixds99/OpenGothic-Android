#include "scripting/gameapi.h"

#include <algorithm>
#include <cmath>

#include "camera.h"
#include "gothic.h"
#include "physics/dynamicworld.h"
#include "world/objects/npc.h"
#include "world/triggers/cscamera.h"
#include "world/world.h"

using namespace Scripting;
using namespace Tempest;

namespace {

JSValue vec(JSContext* ctx, const Vec3& v) {
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"x",JS_NewFloat64(ctx,v.x));
  JS_SetPropertyStr(ctx,o,"y",JS_NewFloat64(ctx,v.y));
  JS_SetPropertyStr(ctx,o,"z",JS_NewFloat64(ctx,v.z));
  return o;
  }

bool vecOf(JSContext* ctx, int argc, JSValueConst* argv, int at, Vec3& v) {
  if(argc<at+3)
    return false;
  double d[3] = {};
  for(int i=0; i<3; ++i)
    if(JS_ToFloat64(ctx,&d[i],argv[at+i])!=0 || !std::isfinite(d[i]))
      return false;
  v = Vec3(float(d[0]),float(d[1]),float(d[2]));
  return true;
  }

const char* modeName(Camera::Mode m) {
  static const char* modes[] = {"Dialog","Normal","Inventory","Melee","Ranged","Magic","Mobsi","Death","Swim","Dive","Fall","Cutscene","FirstPerson"};
  const size_t i = size_t(m);
  return i<std::size(modes) ? modes[i] : "";
  }

/// camera.state() → {mode, cutscene, free, x, y, z, pitch, yaw, target, talk, scene} or null without a camera. `talk` is
/// {player, partner, playerSpeaks} while the game gives a dialog its camera, `scene` {name, targets, way: [[x, y, z, dx, dy, dz], ...]}
/// while the camera of a cutscene runs (the keys of its way: where it stands and where it looks there)
JSValue state(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* c = Gothic::inst().camera();
  if(c==nullptr)
    return JS_NULL;
  JSValue o = JS_NewObject(ctx);
  const Vec3 at = c->originLwc() - c->shakeOffset();
  JS_SetPropertyStr(ctx,o,"mode",    JS_NewString(ctx,modeName(c->mode())));
  JS_SetPropertyStr(ctx,o,"cutscene",JS_NewBool(ctx,c->isCutscene()));
  JS_SetPropertyStr(ctx,o,"free",    JS_NewBool(ctx,c->isFree()));
  JS_SetPropertyStr(ctx,o,"x",       JS_NewFloat64(ctx,at.x));
  JS_SetPropertyStr(ctx,o,"y",       JS_NewFloat64(ctx,at.y));
  JS_SetPropertyStr(ctx,o,"z",       JS_NewFloat64(ctx,at.z));
  JS_SetPropertyStr(ctx,o,"pitch",   JS_NewFloat64(ctx,c->viewAngles().x));
  JS_SetPropertyStr(ctx,o,"yaw",     JS_NewFloat64(ctx,c->viewAngles().y));
  JS_SetPropertyStr(ctx,o,"target",  vec(ctx,c->lookTarget()));

  const auto& t = c->talkers();
  if(t.on) {
    JSValue talk = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,talk,"player",      vec(ctx,t.player));
    JS_SetPropertyStr(ctx,talk,"partner",     vec(ctx,t.partner));
    JS_SetPropertyStr(ctx,talk,"playerSpeaks",JS_NewBool(ctx,t.playerSpeaks));
    JS_SetPropertyStr(ctx,o,"talk",talk);
    } else {
    JS_SetPropertyStr(ctx,o,"talk",JS_NULL);
    }

  auto* w  = Gothic::inst().world();
  auto* cs = (w!=nullptr && c->isCutscene()) ? w->currentCs() : nullptr;
  if(cs!=nullptr) {
    std::vector<std::pair<Vec3,Vec3>> keys;
    size_t targets = 0;
    cs->way(keys,targets);
    JSValue scene = JS_NewObject(ctx);
    JSValue way   = JS_NewArray(ctx);
    for(size_t i=0; i<keys.size() && i<256; ++i) {
      JSValue k = JS_NewArray(ctx);
      const float v[6] = {keys[i].first.x,keys[i].first.y,keys[i].first.z,keys[i].second.x,keys[i].second.y,keys[i].second.z};
      for(uint32_t n=0; n<6; ++n)
        JS_SetPropertyUint32(ctx,k,n,JS_NewFloat64(ctx,v[n]));
      JS_SetPropertyUint32(ctx,way,uint32_t(i),k);
      }
    JS_SetPropertyStr(ctx,scene,"name",   JS_NewString(ctx,std::string(cs->name()).c_str()));
    JS_SetPropertyStr(ctx,scene,"targets",JS_NewInt32(ctx,int32_t(targets)));
    JS_SetPropertyStr(ctx,scene,"way",    way);
    JS_SetPropertyStr(ctx,o,"scene",scene);
    } else {
    JS_SetPropertyStr(ctx,o,"scene",JS_NULL);
    }
  return o;
  }

/// camera.look(x, y, z, tx, ty, tz): the camera stands at x, y, z and looks at tx, ty, tz in this frame and the next one; a mod
/// that keeps the camera calls it in every frame. camera.look(null) gives the camera back to the game at once
JSValue look(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* c = Gothic::inst().camera();
  if(c==nullptr)
    return JS_FALSE;
  Vec3 pos, at;
  if(argc>=1 && JS_IsNull(argv[0])) {
    c->setScriptPose(Vec3(),Vec3(),0);
    return JS_TRUE;
    }
  if(!vecOf(ctx,argc,argv,0,pos) || !vecOf(ctx,argc,argv,3,at) || (at-pos).length()<1.f)
    return JS_FALSE;
  c->setScriptPose(pos,at,2);
  return JS_TRUE;
  }

/// camera.lookAt(tx, ty, tz): the camera stays where the game puts it and looks at tx, ty, tz, in this frame and the next one
JSValue lookAt(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* c = Gothic::inst().camera();
  Vec3 at;
  if(c==nullptr || !vecOf(ctx,argc,argv,0,at))
    return JS_FALSE;
  c->setScriptPose(Vec3(),at,2,true);
  return JS_TRUE;
  }

/// camera.space(x, y, z, tx, ty, tz) → the part of the way from x, y, z to tx, ty, tz (0..1) that has no wall of the world
JSValue space(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* w = Gothic::inst().world();
  Vec3 from, to;
  if(w==nullptr || !vecOf(ctx,argc,argv,0,from) || !vecOf(ctx,argc,argv,3,to))
    return JS_NewFloat64(ctx,1);
  const auto rc = w->physic()->ray(from,to);
  return JS_NewFloat64(ctx,rc.hasCol ? std::clamp(rc.hitFraction,0.f,1.f) : 1.f);
  }

/// camera.point(npc) → {x, y, z}: where the camera looks at a character (its head), or null
JSValue point(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  Npc* npc = argc>=1 ? game::resolveNpc(ctx,argv[0]) : nullptr;
  if(npc==nullptr)
    return JS_NULL;
  return vec(ctx,npc->cameraBone());
  }

}

/// camera: what the camera of the game does, and a mod may put it itself (camera.look)
void game::installCamera(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue camera = JS_NewObject(ctx);
  js::fn(ctx,camera,"state",state,0);
  js::fn(ctx,camera,"look", look, 6);
  js::fn(ctx,camera,"lookAt",lookAt,3);
  js::fn(ctx,camera,"space",space,6);
  js::fn(ctx,camera,"point",point,1);
  JS_SetPropertyStr(ctx,global,"camera",camera);
  JS_FreeValue(ctx,global);
  }
