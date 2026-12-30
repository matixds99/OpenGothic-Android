#include "scripting/gameapi.h"

#include <algorithm>
#include <cmath>

#include "game/definitions/musicdefinitions.h"
#include "gamemusic.h"
#include "gothic.h"
#include "resources.h"
#include "scripting/modjs.h"

using namespace Scripting;

namespace {

std::string owner;      // the mod whose files play

double field(JSContext* ctx, JSValueConst o, const char* name, double def, double max) {
  if(!JS_IsObject(o))
    return def;
  JSValue v = JS_GetPropertyStr(ctx,o,name);
  double  d = def;
  if(JS_IsUndefined(v) || JS_ToFloat64(ctx,&d,v)!=0 || !std::isfinite(d))
    d = def;
  JS_FreeValue(ctx,v);
  return std::clamp(d,0.0,max);
  }

/// music.has(file): the game has this file
JSValue has(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return JS_NewBool(ctx,argc>0 && Resources::hasFile(js::str(ctx,argv[0])));
  }

/// music.play([files], {volume, fadeIn, fadeOut, loop, index, time}): MP3 files one after the other instead of the theme that plays,
/// until the game plays another one. false: not now
JSValue play(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<1 || !JS_IsArray(argv[0]))
    return JS_ThrowTypeError(ctx,"music.play([files], options)");
  GameMusic::Files f;
  for(uint32_t i=0; i<64; ++i) {
    JSValue v = JS_GetPropertyUint32(ctx,argv[0],i);
    if(JS_IsString(v))
      f.names.push_back(js::str(ctx,v));
    JS_FreeValue(ctx,v);
    }
  const JSValueConst o = argc>1 ? argv[1] : JS_UNDEFINED;
  f.volume  = float(field(ctx,o,"volume",1,4));
  f.fadeIn  = int32_t(field(ctx,o,"fadeIn", 0,60000));
  f.fadeOut = int32_t(field(ctx,o,"fadeOut",0,60000));
  f.loop    = field(ctx,o,"loop",1,1)!=0;
  f.index   = size_t(field(ctx,o,"index",0,64));
  f.time    = uint32_t(field(ctx,o,"time",0,24*3600*1000));
  if(!GameMusic::inst().playFiles(std::move(f)))
    return JS_FALSE;
  owner = js::mod(ctx).manifest.id;
  return JS_TRUE;
  }

/// music.volume(volume, ms): of the files that play, reached after so many ms
JSValue volume(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  double v = 1, ms = 0;
  if(argc<1 || JS_ToFloat64(ctx,&v,argv[0])!=0 || !std::isfinite(v))
    return JS_ThrowTypeError(ctx,"music.volume(volume, ms)");
  if(argc>1 && (JS_ToFloat64(ctx,&ms,argv[1])!=0 || !std::isfinite(ms)))
    ms = 0;
  GameMusic::inst().setFilesVolume(float(std::clamp(v,0.0,4.0)),int32_t(std::clamp(ms,0.0,60000.0)));
  return JS_UNDEFINED;
  }

/// music.stop(): the theme of the game again
JSValue stop(JSContext*, JSValueConst, int, JSValueConst*) {
  GameMusic::inst().stopFiles();
  return JS_UNDEFINED;
  }

/// music.state(): {index, time, over} of the files that play, null: the game plays its own music
JSValue state(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  const auto s = GameMusic::inst().filesState();
  if(!s)
    return JS_NULL;
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"index",JS_NewInt32(ctx,int32_t(s->index)));
  JS_SetPropertyStr(ctx,o,"time", JS_NewUint32(ctx,s->time));
  JS_SetPropertyStr(ctx,o,"over", JS_NewBool(ctx,s->over));
  return o;
  }

/// music.recorded(extension, [menu files]): the recordings of The Chronicles of Myrtana in an edition with other names of the files
/// than the game looks for. -> the game has them now, and the main menu plays them
JSValue recorded(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  std::vector<std::string> menu;
  for(uint32_t i=0; argc>1 && JS_IsArray(argv[1]) && i<2; ++i) {
    JSValue v = JS_GetPropertyUint32(ctx,argv[1],i);
    if(JS_IsString(v))
      menu.push_back(js::str(ctx,v));
    JS_FreeValue(ctx,v);
    }
  if(menu.empty())
    return JS_ThrowTypeError(ctx,"music.recorded(extension, [files])");
  if(!Gothic::musicDefEdit().useRecordedMusic(js::str(ctx,argv[0]),menu))
    return JS_FALSE;
  if(const auto* theme = Gothic::musicDef()["SYS_MENU"]; theme!=nullptr && !Gothic::inst().isInGame())
    GameMusic::inst().setMusic(*theme,GameMusic::mkTags(GameMusic::Std,GameMusic::Day));
  return JS_TRUE;
  }

}

void game::stopMusic(const std::string& mod) {
  if(owner.empty() || owner!=mod || !GameMusic::isReady())
    return;
  owner.clear();
  GameMusic::inst().stopFiles();
  }

/// music: the MP3 files of a mod
void game::installMusic(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue music  = JS_NewObject(ctx);
  js::fn(ctx,music,"has",   has,   1);
  js::fn(ctx,music,"play",  play,  2);
  js::fn(ctx,music,"volume",volume,2);
  js::fn(ctx,music,"stop",  stop,  0);
  js::fn(ctx,music,"state", state, 0);
  js::fn(ctx,music,"recorded",recorded,2);
  JS_SetPropertyStr(ctx,global,"music",music);
  JS_FreeValue(ctx,global);
  }
