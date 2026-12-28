#include "scripting/gameapi.h"

#include "scripting/modjs.h"

using namespace Scripting;

namespace {

/// touch.fastForward(on): the mod asks for the fast forward. Until a mod does it the touch interface is vanilla:
/// there is no button of the speed on the HUD and no setting of it. The request ends when the mod stops.
JSValue fastForward(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  js::mod(ctx).fastForward = argc<1 || JS_ToBool(ctx,argv[0])!=0;
  return JS_UNDEFINED;
  }

/// touch.isFastForward: the request of this mod
JSValue isFastForward(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewBool(ctx,js::mod(ctx).fastForward);
  }

/// touch.buttons([{id, text, image, on, color}]): buttons of the mod on the screen of the game, at most touch.places of all mods. A tap is
/// the event touch:button with the id. `on: false` is a dim button, `color` "#RRGGBB" of the button. No argument: no buttons.
/// null in the list: the place of this button is free now, the others stay where they are
JSValue buttons(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& all = js::mod(ctx).buttons;
  std::vector<TouchButton> next;
  int64_t n = 0;
  if(argc>0 && JS_IsArray(argv[0]) && JS_GetLength(ctx,argv[0],&n)==0) {
    for(int64_t i=0; i<n && next.size()<ModHost::MaxTouchButtons; ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,argv[0],i);
      if(JS_IsNull(e))
        next.push_back(TouchButton());
      else if(JS_IsObject(e)) {
        TouchButton b;
        auto str = [&](const char* key) {
          JSValue     v = JS_GetPropertyStr(ctx,e,key);
          std::string s = JS_IsString(v) ? js::str(ctx,v) : std::string();
          JS_FreeValue(ctx,v);
          return s;
          };
        b.id    = str("id");
        b.image = str("image");
        b.text  = str("text");
        b.on    = true;
        js::getBool(ctx,e,"on",b.on);
        b.colored = js::getColor(ctx,e,"color",b.color);
        if(b.text.empty())
          b.text = b.id;
        if(!b.id.empty())
          next.push_back(std::move(b));
        }
      JS_FreeValue(ctx,e);
      }
    }
  all = std::move(next);
  return JS_UNDEFINED;
  }

/// touch.pointer(on): the mod shows a window that is used with a finger. The controls of the game are gone until touch.pointer(false), what
/// remains is the button "back" (the key Escape). Every touch is the event touch:pointer
JSValue pointer(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  js::mod(ctx).pointer = argc<1 || JS_ToBool(ctx,argv[0])!=0;
  return JS_UNDEFINED;
  }

/// touch.speed(): how fast the player has set the game that runs fast now, 1 is normal. touch.toggleSpeed(): as the button of the speed
JSValue speed(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewFloat64(ctx,double(ModHost::inst().speedNow));
  }

JSValue toggleSpeed(JSContext*, JSValueConst, int, JSValueConst*) {
  if(ModHost::inst().fastForwardWanted())
    ModHost::inst().speedToggled = true;
  return JS_UNDEFINED;
  }

}

void game::touchButton(size_t index) {
  auto& host = ModHost::inst();
  const auto all = host.touchButtons();
  if(index>=all.size() || all[index].id.empty() || !host.hasHandlers("touch:button"))
    return;
  host.filter("touch:button",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"id",JS_NewString(ctx,all[index].id.c_str()));
    return o;
    },[](JSContext*, JSValueConst) {});
  }

void game::touchPointer(float x, float y, int phase) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("touch:pointer"))
    return;
  host.filter("touch:pointer",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"x",    JS_NewFloat64(ctx,double(x)));
    JS_SetPropertyStr(ctx,o,"y",    JS_NewFloat64(ctx,double(y)));
    JS_SetPropertyStr(ctx,o,"phase",JS_NewString(ctx,phase==0 ? "down" : phase==1 ? "move" : "up"));
    return o;
    },[](JSContext*, JSValueConst) {});
  }

void game::touchWorld(float x, float y, const Tempest::Vec3& from, const Tempest::Vec3& dir) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("touch:world"))
    return;
  host.filter("touch:world",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    const std::pair<const char*,float> all[] = {{"x",x},{"y",y},{"fromX",from.x},{"fromY",from.y},{"fromZ",from.z},{"dirX",dir.x},{"dirY",dir.y},{"dirZ",dir.z}};
    for(auto& i:all)
      JS_SetPropertyStr(ctx,o,i.first,JS_NewFloat64(ctx,double(i.second)));
    return o;
    },[](JSContext*, JSValueConst) {});
  }

/// touch: the controls of the touch interface (Android). On a computer the calls do nothing.
void game::installTouch(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue touch  = JS_NewObject(ctx);
  js::fn(ctx,touch,"fastForward",   fastForward,   1);
  js::fn(ctx,touch,"isFastForward", isFastForward, 0);
  js::fn(ctx,touch,"speed",         speed,         0);
  js::fn(ctx,touch,"toggleSpeed",   toggleSpeed,   0);
  js::fn(ctx,touch,"buttons",       buttons,       1);
  js::fn(ctx,touch,"pointer",       pointer,       1);
  JS_SetPropertyStr(ctx,touch,"places",JS_NewInt32(ctx,int32_t(ModHost::MaxTouchButtons)));
  JS_SetPropertyStr(ctx,global,"touch",touch);
  JS_FreeValue(ctx,global);
  }
