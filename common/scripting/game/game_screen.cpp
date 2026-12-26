#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdio>
#include <mutex>
#include <random>
#include <vector>

#include <Tempest/Log>

#include "scripting/modhost.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "game/modoverlay.h"
#include "game/worldmarkers.h"
#include "gothic.h"
#include "resources.h"
#include "utils/gthfont.h"

using namespace Scripting;

namespace {

/// the pictures of the loading that a mod gives (screen.loadingPicture); the game asks for them in its loading, not in a mod
struct LoadingPictures {
  std::mutex  sync;
  std::string mod, pattern;
  };

LoadingPictures& loadingPictures() {
  static auto* l = new LoadingPictures();          // never destroyed: a loading may ask while the program ends
  return *l;
  }

/// screen.loadingPicture(pattern): the picture of the loading of a world, as a plugin chooses it. "LOADING_{WORLD}_{NN}.TGA": {WORLD}
/// is the name of the world (NEWWORLD), {NN} is 01 to 99, one of those that are in the volumes at random (UNION_ABI of New Balance
/// does so in oCGame::OpenLoadscreen). null: the game chooses again (LOADING.TGA, LOADING_<world>.TGA)
JSValue loadingPicture(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& l = loadingPictures();
  std::lock_guard<std::mutex> g(l.sync);
  l.mod     = js::mod(ctx).manifest.id;
  l.pattern = argc>0 && JS_IsString(argv[0]) ? js::str(ctx,argv[0]) : std::string();
  return JS_UNDEFINED;
  }

/// screen.print(text): a message on the screen, like the messages of the game
JSValue print(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  // the font of the game draws a glyph for every byte: UTF-8 of the script is turned into the code page of the game
  Gothic::inst().onPrint(utf8ToGame(js::join(ctx,argc,argv)));
  return JS_UNDEFINED;
  }

/// screen.marker(x, y, z, {color: "#00ff00", duration: 1500, size: 1}): a small light in the world for a moment,
/// it shows where something was taken from (the auto-loot uses it)
JSValue marker(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<3)
    return JS_UNDEFINED;
  double x=0, y=0, z=0;
  JS_ToFloat64(ctx,&x,argv[0]);
  JS_ToFloat64(ctx,&y,argv[1]);
  JS_ToFloat64(ctx,&z,argv[2]);

  uint32_t color = 0x00FF00;
  int      ms    = 1500;
  int      size  = 1;
  if(argc>=4 && JS_IsObject(argv[3])) {
    js::getColor(ctx,argv[3],"color",   color);
    js::getInt  (ctx,argv[3],"duration",ms);
    js::getInt  (ctx,argv[3],"size",    size);
    }
  WorldMarkers::inst().add(Tempest::Vec3(float(x),float(y),float(z)),color,ms,size);
  return JS_UNDEFINED;
  }

float real(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  double  d = 0;
  if(JS_IsNumber(v))
    JS_ToFloat64(ctx,&d,v);
  JS_FreeValue(ctx,v);
  return std::isfinite(d) ? float(std::clamp(d,-1e6,1e6)) : 0.f;
  }

std::string string(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue     v = JS_GetPropertyStr(ctx,obj,key);
  std::string s = JS_IsString(v) ? js::str(ctx,v) : std::string();
  JS_FreeValue(ctx,v);
  return s;
  }

/// screen.draw(items): the picture of the mod for this frame, it must be given again in every frame (in "tick").
/// {image, x, y, width, height, color, add} or {text, font, x, y, color, scale}; world: {x, y, z, side} puts it at a place of the world; 0..8192 is the whole screen, color is 0xAARRGGBB
JSValue draw(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  std::vector<ModOverlay::Item> items;
  int64_t                       size = 0;
  if(argc>0 && JS_IsArray(argv[0]) && JS_GetLength(ctx,argv[0],&size)<0)
    return JS_EXCEPTION;
  for(int64_t i=0; i<std::min<int64_t>(size,4096); ++i) {
    JSValue o = JS_GetPropertyInt64(ctx,argv[0],i);
    if(JS_IsObject(o)) {
      ModOverlay::Item it;
      it.x = real(ctx,o,"x");
      it.y = real(ctx,o,"y");
      JSValue c = JS_GetPropertyStr(ctx,o,"color");
      if(JS_IsNumber(c))
        JS_ToUint32(ctx,&it.color,c);
      JS_FreeValue(ctx,c);
      it.name = string(ctx,o,"image");
      if(it.name.empty()) {
        it.name = utf8ToGame(string(ctx,o,"text"));
        it.font = string(ctx,o,"font");
        if(it.font.empty())
          it.font = "FONT_OLD_10_WHITE.TGA";
        } else {
        it.w = real(ctx,o,"width");
        it.h = real(ctx,o,"height");
        js::getBool(ctx,o,"add",it.add);
        }
      JSValue sc = JS_GetPropertyStr(ctx,o,"scale");
      if(JS_IsNumber(sc))
        it.scale = std::clamp(real(ctx,o,"scale"),0.1f,8.f);
      JS_FreeValue(ctx,sc);
      JSValue at = JS_GetPropertyStr(ctx,o,"world");
      if(JS_IsObject(at)) {
        it.inWorld = true;
        it.at      = Tempest::Vec3(real(ctx,at,"x"),real(ctx,at,"y"),real(ctx,at,"z"));
        it.side    = real(ctx,at,"side");
        }
      JS_FreeValue(ctx,at);
      if(!it.name.empty())
        items.push_back(std::move(it));
      }
    JS_FreeValue(ctx,o);
    }
  ModOverlay::inst().set(js::mod(ctx).manifest.id,std::move(items));
  return JS_UNDEFINED;
  }

/// screen.hasImage(name): there is such a texture in the game or in a volume
JSValue hasImage(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return JS_NewBool(ctx,argc>0 && Resources::hasTexture(js::str(ctx,argv[0])));
  }

/// screen.preload(names): these textures are drawn soon. They are read in the background, the game does not wait for them
JSValue preload(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  std::vector<std::string> names;
  int64_t                  size = 0;
  if(argc>0 && JS_IsArray(argv[0]) && JS_GetLength(ctx,argv[0],&size)<0)
    return JS_EXCEPTION;
  for(int64_t i=0; i<std::min<int64_t>(size,512); ++i) {
    JSValue v = JS_GetPropertyInt64(ctx,argv[0],i);
    if(JS_IsString(v))
      names.push_back(js::str(ctx,v));
    JS_FreeValue(ctx,v);
    }
  Resources::preloadTextures(names);
  return JS_UNDEFINED;
  }

/// screen.textSize(text, font): {width, height} as drawn by screen.draw, 0..8192 is the whole screen
JSValue textSize(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&       o    = ModOverlay::inst();
  const auto  text = argc>0 ? utf8ToGame(js::str(ctx,argv[0])) : std::string();
  const auto  font = argc>1 ? js::str(ctx,argv[1]) : std::string();
  const auto& fnt  = Resources::font(font,Resources::FontType::Normal,o.fontScale());
  JSValue     r    = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,r,"width", JS_NewFloat64(ctx,double(fnt.textSize(text).w)*8192.0/std::max(1,o.width())));
  JS_SetPropertyStr(ctx,r,"height",JS_NewFloat64(ctx,double(fnt.pixelSize())*8192.0/std::max(1,o.height())));
  return r;
  }

/// screen.size(): {width, height} in pixels and `gap`, the free place between the bars of the touch interface
/// ({x, y, width, height}, 0..8192 is the whole screen) or null
JSValue size(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto&   o = ModOverlay::inst();
  JSValue r = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,r,"width", JS_NewInt32(ctx,o.width()));
  JS_SetPropertyStr(ctx,r,"height",JS_NewInt32(ctx,o.height()));
  JSValue g = JS_NULL;
  if(o.gap().w>0 && o.gap().h>0 && o.width()>0 && o.height()>0) {
    const double sx = 8192.0/o.width(), sy = 8192.0/o.height();
    g = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,g,"x",     JS_NewFloat64(ctx,o.gap().x*sx));
    JS_SetPropertyStr(ctx,g,"y",     JS_NewFloat64(ctx,o.gap().y*sy));
    JS_SetPropertyStr(ctx,g,"width", JS_NewFloat64(ctx,o.gap().w*sx));
    JS_SetPropertyStr(ctx,g,"height",JS_NewFloat64(ctx,o.gap().h*sy));
    }
  JS_SetPropertyStr(ctx,r,"gap",g);
  return r;
  }

}

/// screen: what the player sees
void game::installScreen(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue screen = JS_NewObject(ctx);
  js::fn(ctx,screen,"print",print,1);
  js::fn(ctx,screen,"marker",marker,4);
  js::fn(ctx,screen,"draw",draw,1);
  js::fn(ctx,screen,"textSize",textSize,2);
  js::fn(ctx,screen,"size",size,0);
  js::fn(ctx,screen,"hasImage",hasImage,1);
  js::fn(ctx,screen,"preload",preload,1);
  js::fn(ctx,screen,"loadingPicture",loadingPicture,1);
  JS_SetPropertyStr(ctx,global,"screen",screen);
  JS_FreeValue(ctx,global);
  }

std::string game::loadingPictureOf(std::string_view world) {
  std::string mod, pattern;
  {
    auto& l = loadingPictures();
    std::lock_guard<std::mutex> g(l.sync);
    mod     = l.mod;
    pattern = l.pattern;
  }
  if(pattern.empty() || world.empty())
    return {};
  {
    // a mod that has stopped gives no pictures; a mod that runs now (the lock is taken) is running
    auto& host = ModHost::inst();
    ModHost::Lock lock(host,std::try_to_lock);
    if(lock) {
      Mod* m = host.find(mod);
      if(m==nullptr || !m->isRunning())
        return {};
      }
  }
  // the name of the world without its folder and its extension, in capitals: NEWWORLD
  std::string w(world);
  if(auto s = w.find_last_of("\\/"); s!=std::string::npos)
    w = w.substr(s+1);
  if(auto d = w.rfind('.'); d!=std::string::npos)
    w = w.substr(0,d);
  for(auto& c:w)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  if(auto at = pattern.find("{WORLD}"); at!=std::string::npos)
    pattern.replace(at,7,w);

  std::vector<std::string> found;
  const auto nn = pattern.find("{NN}");
  if(nn==std::string::npos) {
    if(Resources::hasTexture(pattern))
      found.push_back(pattern);
    } else {
    for(int i=1; i<100; ++i) {
      char num[8] = {};
      std::snprintf(num,sizeof(num),"%02d",i);
      std::string n = pattern;
      n.replace(nn,4,num);
      if(Resources::hasTexture(n))
        found.push_back(std::move(n));
      }
    }
  Tempest::Log::i("the pictures of the loading of ",w," from the mod ",mod," (",pattern,"): ",found.size());
  if(found.empty())
    return {};
  static std::mt19937 random(std::random_device{}());
  return found[std::uniform_int_distribution<size_t>(0,found.size()-1)(random)];
  }
