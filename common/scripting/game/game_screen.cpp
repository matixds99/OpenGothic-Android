#include "scripting/gameapi.h"

#include <algorithm>
#include <cmath>
#include <vector>

#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "game/modoverlay.h"
#include "game/worldmarkers.h"
#include "gothic.h"
#include "resources.h"
#include "utils/gthfont.h"
#include "world/objects/item.h"

using namespace Scripting;

namespace {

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

/// a whole number, all 32 bits of it (a float has not enough of them)
uint32_t bits(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue  v = JS_GetPropertyStr(ctx,obj,key);
  uint32_t r = 0;
  if(JS_IsNumber(v))
    JS_ToUint32(ctx,&r,v);
  JS_FreeValue(ctx,v);
  return r;
  }

std::string string(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue     v = JS_GetPropertyStr(ctx,obj,key);
  std::string s = JS_IsString(v) ? js::str(ctx,v) : std::string();
  JS_FreeValue(ctx,v);
  return s;
  }

/// screen.draw(items): the picture of the mod for this frame, it must be given again in every frame (in "tick").
/// {image, x, y, width, height, color, add}, {model, category, flags, material, rotX, rotY, rotZ, x, y, width, height} (a thing as the bag shows it) or {text, font, x, y, color, scale}; world: {x, y, z, side} puts it at a place of the world; 0..8192 is the whole screen, color is 0xAARRGGBB
/// {fill: true, x, y, width, height, color} is a plate without a picture. `talk: true` of any of them: it is seen in a conversation and in a cutscene too
std::vector<ModOverlay::Item> readItems(JSContext* ctx, JSValueConst list) {
  std::vector<ModOverlay::Item> items;
  int64_t                       size = 0;
  if(!JS_IsArray(list) || JS_GetLength(ctx,list,&size)<0)
    return items;
  for(int64_t i=0; i<std::min<int64_t>(size,4096); ++i) {
    JSValue o = JS_GetPropertyInt64(ctx,list,i);
    if(JS_IsObject(o)) {
      ModOverlay::Item it;
      it.x = real(ctx,o,"x");
      it.y = real(ctx,o,"y");
      JSValue c = JS_GetPropertyStr(ctx,o,"color");
      if(JS_IsNumber(c))
        JS_ToUint32(ctx,&it.color,c);
      JS_FreeValue(ctx,c);
      it.name         = string(ctx,o,"image");
      js::getBool(ctx,o,"fill",it.fill);
      js::getBool(ctx,o,"talk",it.talk);
      it.model.visual = string(ctx,o,"model");
      if(!it.model.visual.empty()) {
        it.name.clear();
        it.w = real(ctx,o,"width");
        it.h = real(ctx,o,"height");
        it.model.category = bits(ctx,o,"category");
        it.model.flags    = bits(ctx,o,"flags");
        it.model.material = int(bits(ctx,o,"material"));
        it.model.rot[0]   = int(bits(ctx,o,"rotX"));
        it.model.rot[1]   = int(bits(ctx,o,"rotY"));
        it.model.rot[2]   = int(bits(ctx,o,"rotZ"));
        } else
      if(it.name.empty() && !it.fill) {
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
      if(!it.name.empty() || !it.model.visual.empty() || it.fill)
        items.push_back(std::move(it));
      }
    JS_FreeValue(ctx,o);
    }
  return items;
  }

JSValue draw(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  ModOverlay::inst().set(js::mod(ctx).manifest.id,argc>0 ? readItems(ctx,argv[0]) : std::vector<ModOverlay::Item>());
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

/// screen.textSize(text, font, scale): {width, height} as drawn by screen.draw, 0..8192 is the whole screen
JSValue textSize(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&       o    = ModOverlay::inst();
  const auto  text = argc>0 ? utf8ToGame(js::str(ctx,argv[0])) : std::string();
  const auto  font = argc>1 ? js::str(ctx,argv[1]) : std::string();
  auto        fnt  = Resources::font(font,Resources::FontType::Normal,o.fontScale());
  double      k    = 1;
  if(argc>2 && JS_IsNumber(argv[2]) && JS_ToFloat64(ctx,&k,argv[2])==0 && std::isfinite(k) && k!=1.0)
    fnt.setScale(o.fontScale()*std::clamp(float(k),0.1f,8.f));
  JSValue     r    = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,r,"width", JS_NewFloat64(ctx,double(fnt.textSize(text).w)*8192.0/std::max(1,o.width())));
  JS_SetPropertyStr(ctx,r,"height",JS_NewFloat64(ctx,double(fnt.pixelSize())*8192.0/std::max(1,o.height())));
  return r;
  }

/// screen.menu([name]): opens a menu of MENU.DAT when none is open -> is a menu open
JSValue menu(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& open = Gothic::inst().openMenuFn;
  return JS_NewBool(ctx,open && open(argc>0 && JS_IsString(argv[0]) ? js::str(ctx,argv[0]) : std::string()));
  }

/// screen.document(close) -> does the player read a page of a book or a letter (oCDocumentManager); true closes it
JSValue document(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&      gothic = Gothic::inst();
  const bool open   = gothic.isDocumentOpenFn && gothic.isDocumentOpenFn();
  if(open && argc>0 && JS_ToBool(ctx,argv[0])>0)
    gothic.onCloseDocument();
  return JS_NewBool(ctx,open);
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

/// The event menu:paint: the rows of a page are given, the mod may set `items` (as for screen.draw) and `control` {x, width, middle}
std::vector<ModOverlay::Item> game::overlayItems(JSContext* ctx, JSValueConst list) {
  return readItems(ctx,list);
  }

bool game::barsPaint(HudPicture& pic) {
  auto& host = ModHost::inst();
  if(pic.bars.empty() || !host.hasHandlers("hud:bars"))
    return false;
  std::vector<ModOverlay::Item> items;
  bool                          numbers = false;
  host.filter("hud:bars",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx), bars = JS_NewArray(ctx), selected = JS_NULL;
    for(size_t i=0; i<pic.bars.size(); ++i)
      JS_SetPropertyUint32(ctx,bars,uint32_t(i),wrapBar(ctx,pic.bars[i]));
    if(pic.selected!=nullptr) {
      JSValue texts = JS_NewArray(ctx);
      for(uint32_t i=0; i<Item::MAX_UI_ROWS; ++i) {
        JSValue t = JS_NewObject(ctx);
        JS_SetPropertyStr(ctx,t,"text", JS_NewString(ctx,gameToUtf8(pic.selected->uiText(i)).c_str()));
        JS_SetPropertyStr(ctx,t,"value",JS_NewInt32(ctx,pic.selected->uiValue(i)));
        JS_SetPropertyUint32(ctx,texts,i,t);
        }
      selected = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,selected,"instanceId",JS_NewUint32(ctx,uint32_t(pic.selected->clsId())));
      JS_SetPropertyStr(ctx,selected,"category",  JS_NewUint32(ctx,uint32_t(pic.selected->mainFlag())));
      JS_SetPropertyStr(ctx,selected,"usable",    JS_NewBool(ctx,pic.selected->handle().on_state[0]!=0));
      JS_SetPropertyStr(ctx,selected,"texts",     texts);
      }
    JS_SetPropertyStr(ctx,o,"layout",   JS_NewString(ctx,pic.layout.c_str()));
    JS_SetPropertyStr(ctx,o,"bars",     bars);
    JS_SetPropertyStr(ctx,o,"selected", selected);
    JS_SetPropertyStr(ctx,o,"freeGap",  JS_NewBool(ctx,pic.freeGap));
    JS_SetPropertyStr(ctx,o,"textScale",JS_NewFloat64(ctx,double(pic.scale)/ModOverlay::inst().fontScale()));
    JS_SetPropertyStr(ctx,o,"numbers",  JS_NewBool(ctx,numbers));
    JS_SetPropertyStr(ctx,o,"items",    JS_NewArray(ctx));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      js::getBool(ctx,o,"numbers",numbers);
      JSValue list = JS_GetPropertyStr(ctx,o,"items");
      for(auto& i:readItems(ctx,list))
        items.push_back(std::move(i));
      JS_FreeValue(ctx,list);
      });
  ModOverlay::inst().paint(pic.painter,items);
  return numbers;
  }

bool game::menuPaint(MenuPicture& m) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("menu:paint"))
    return false;
  bool drawn = false;
  host.filter("menu:paint",[&](JSContext* ctx) {
    auto str = [&](JSValue o, const char* key, const std::string& s) { JS_SetPropertyStr(ctx,o,key,JS_NewString(ctx,gameToUtf8(s).c_str())); };
    auto num = [&](JSValue o, const char* key, double v) { JS_SetPropertyStr(ctx,o,key,JS_NewFloat64(ctx,v)); };
    JSValue o = JS_NewObject(ctx), rows = JS_NewArray(ctx), texts = JS_NewArray(ctx);
    for(size_t i=0; i<m.rows.size(); ++i) {
      auto&   r = m.rows[i];
      JSValue e = JS_NewObject(ctx);
      str(e,"type",r.type);
      str(e,"label",r.label);
      str(e,"text",r.text);
      str(e,"names",r.names);
      num(e,"value",r.value);
      num(e,"y",r.y);
      num(e,"height",r.height);
      JS_SetPropertyStr(ctx,e,"selected",JS_NewBool(ctx,r.selected));
      JS_SetPropertyStr(ctx,e,"enabled", JS_NewBool(ctx,r.enabled));
      JS_SetPropertyUint32(ctx,rows,uint32_t(i),e);
      }
    for(size_t i=0; i<m.texts.size(); ++i)
      JS_SetPropertyUint32(ctx,texts,uint32_t(i),JS_NewString(ctx,gameToUtf8(m.texts[i]).c_str()));
    str(o,"name",m.name);
    str(o,"title",m.title);
    str(o,"hint",m.hint);
    JS_SetPropertyStr(ctx,o,"rows",rows);
    JS_SetPropertyStr(ctx,o,"texts",texts);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue items = JS_GetPropertyStr(ctx,o,"items"), control = JS_GetPropertyStr(ctx,o,"control");
      if(JS_IsArray(items) && JS_IsObject(control)) {
        ModOverlay::inst().paint(m.painter,readItems(ctx,items));
        m.x      = real(ctx,control,"x");
        m.width  = std::max(1.f,real(ctx,control,"width"));
        m.middle = real(ctx,control,"middle");
        drawn    = true;
        }
      JS_FreeValue(ctx,items);
      JS_FreeValue(ctx,control);
      });
  return drawn;
  }

game::MapArea game::mapOpening(std::string_view image, int left, int top, int right, int bottom) {
  auto&   host = ModHost::inst();
  MapArea area;
  if(!host.hasHandlers("document:open"))
    return area;
  host.filter("document:open",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"image", JS_NewStringLen(ctx,image.data(),image.size()));
    JS_SetPropertyStr(ctx,o,"left",  JS_NewInt32(ctx,left));
    JS_SetPropertyStr(ctx,o,"top",   JS_NewInt32(ctx,top));
    JS_SetPropertyStr(ctx,o,"right", JS_NewInt32(ctx,right));
    JS_SetPropertyStr(ctx,o,"bottom",JS_NewInt32(ctx,bottom));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      auto num = [&](const char* key) { return std::clamp(real(ctx,o,key),0.f,16384.f); };
      area = {num("x"),num("y"),num("width"),num("height"),num("arrow")};
      });
  return area;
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
  js::fn(ctx,screen,"menu",menu,1);
  js::fn(ctx,screen,"document",document,1);
  JS_SetPropertyStr(ctx,screen,"models",JS_TRUE);
  JS_SetPropertyStr(ctx,global,"screen",screen);
  JS_FreeValue(ctx,global);
  }
