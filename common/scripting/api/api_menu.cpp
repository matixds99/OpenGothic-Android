#include "scripting/modjs.h"

#include <algorithm>
#include <cmath>

using namespace Scripting;

/// menu: pages of the mods in the options of the game. The mod says what is on the page, the game draws it in its own look.
///
///   menu.page("plugins", "Plugins", {
///     view:   language => ({ title: "Plugins", back: false, rows: [{ id: "a", type: "switch", label: "A", value: true }] }),
///     change: (id, value) => { ... },
///     replaces: "MENU_OPT_X"   // optional: the page comes in place of this menu of the game, not as a new category
///     in: ["MENU_OPT_X"]       // optional: the rows stand under the ones of the first of these menus that the game has, without it a category
///   });
///
/// `view` is asked when the page is opened and after every change, so the mod keeps the state itself.
namespace {

std::string text(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue     v = JS_GetPropertyStr(ctx,obj,key);
  std::string s = JS_IsUndefined(v) || JS_IsNull(v) ? std::string() : js::str(ctx,v);
  JS_FreeValue(ctx,v);
  return s;
  }

/// a text or a list of them
std::vector<std::string> texts(JSContext* ctx, JSValueConst obj, const char* key) {
  std::vector<std::string> ret;
  JSValue                  v    = JS_GetPropertyStr(ctx,obj,key);
  int64_t                  size = 0;
  if(JS_IsString(v))
    ret.push_back(js::str(ctx,v)); else
  if(JS_IsArray(v) && JS_GetLength(ctx,v,&size)==0) {
    for(int64_t i=0; i<std::min<int64_t>(size,16); ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,v,i);
      ret.push_back(js::str(ctx,e));
      JS_FreeValue(ctx,e);
      }
    }
  JS_FreeValue(ctx,v);
  return ret;
  }

/// a true or a false is 1 or 0, -1: there is no value
double number(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  double  d = -1;
  if(JS_IsBool(v))
    d = JS_ToBool(ctx,v) ? 1 : 0;
  else if(JS_IsNumber(v))
    JS_ToFloat64(ctx,&d,v);
  JS_FreeValue(ctx,v);
  return std::isfinite(d) ? d : -1;
  }

MenuRow row(JSContext* ctx, JSValueConst o) {
  MenuRow r;
  r.id    = text(ctx,o,"id");
  r.label = text(ctx,o,"label");
  r.hint  = text(ctx,o,"hint");
  r.value = number(ctx,o,"value");
  const auto type = text(ctx,o,"type");
  r.type = type=="button" ? MenuRow::Button : type=="switch" ? MenuRow::Switch : type=="choice" ? MenuRow::Choice :
           type=="slider" ? MenuRow::Slider : MenuRow::Text;
  JSValue items = JS_GetPropertyStr(ctx,o,"items");
  int64_t size  = 0;
  if(JS_IsArray(items) && JS_GetLength(ctx,items,&size)==0) {
    for(int64_t i=0; i<std::min<int64_t>(size,256); ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,items,i);
      r.items.push_back(js::str(ctx,e));
      JS_FreeValue(ctx,e);
      }
    }
  JS_FreeValue(ctx,items);
  return r;
  }

JSValue page(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<3 || !JS_IsObject(argv[2]))
    return JS_ThrowTypeError(ctx,"menu.page(id, label, {view, change})");
  JSValue view = JS_GetPropertyStr(ctx,argv[2],"view"), change = JS_GetPropertyStr(ctx,argv[2],"change");
  if(!JS_IsFunction(ctx,view) || !JS_IsFunction(ctx,change)) {
    JS_FreeValue(ctx,view);
    JS_FreeValue(ctx,change);
    return JS_ThrowTypeError(ctx,"menu.page: view and change are functions");
    }
  auto&      m  = js::mod(ctx);
  const auto id = js::str(ctx,argv[0]);
  auto       it = std::find_if(m.pages.begin(),m.pages.end(),[&](const Mod::Page& p) { return p.id==id; });
  if(it==m.pages.end())
    it = m.pages.insert(m.pages.end(),Mod::Page());
  JS_FreeValue(ctx,it->view);
  JS_FreeValue(ctx,it->change);
  it->id     = id;
  it->label  = js::str(ctx,argv[1]);
  it->replaces = text(ctx,argv[2],"replaces");
  it->into   = texts(ctx,argv[2],"in");
  it->view   = view;
  it->change = change;
  ModHost::inst().refreshMenu();
  return JS_UNDEFINED;
  }

JSValue removePage(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto&      m  = js::mod(ctx);
  const auto id = argc<1 ? std::string() : js::str(ctx,argv[0]);
  for(size_t i=0; i<m.pages.size(); ++i) {
    if(m.pages[i].id!=id)
      continue;
    JS_FreeValue(ctx,m.pages[i].view);
    JS_FreeValue(ctx,m.pages[i].change);
    m.pages.erase(m.pages.begin()+std::ptrdiff_t(i));
    ModHost::inst().refreshMenu();
    break;
    }
  return JS_UNDEFINED;
  }

/// menu.close(): the menu is closed and the game goes on, after this call; without a game nothing happens
JSValue close(JSContext*, JSValueConst, int, JSValueConst*) {
  ModHost::inst().menuCloseAsked = true;
  return JS_UNDEFINED;
  }

/// menu.refresh(): what the page shows has changed without the player
JSValue refresh(JSContext*, JSValueConst, int, JSValueConst*) {
  ModHost::inst().refreshMenu();
  return JS_UNDEFINED;
  }

}

void api::installMenu(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue o      = JS_NewObject(ctx);
  js::fn(ctx,o,"page",      page,      3);
  js::fn(ctx,o,"removePage",removePage,1);
  js::fn(ctx,o,"refresh",   refresh,   0);
  js::fn(ctx,o,"close",     close,     0);
  JS_SetPropertyStr(ctx,global,"menu",o);
  JS_FreeValue(ctx,global);
  }

void api::releaseMenu(Mod& mod) {
  for(auto& p:mod.pages) {
    JS_FreeValue(mod.ctx,p.view);
    JS_FreeValue(mod.ctx,p.change);
    }
  if(!mod.pages.empty())
    ModHost::inst().refreshMenu();
  mod.pages.clear();
  }

std::vector<MenuPageRef> ModHost::menuPages() const {
  std::vector<MenuPageRef> ret;
  for(auto& m:list)
    if(m->isRunning())
      for(auto& p:m->pages)
        ret.push_back({m->manifest.id,p.id,p.label,p.replaces,p.into});
  return ret;
  }

bool ModHost::viewMenu(const MenuPageRef& ref, std::string_view language, MenuPage& out) {
  Lock lock(*this);
  out = MenuPage();
  auto* m = find(ref.mod);
  if(m==nullptr || !m->isRunning())
    return false;
  auto it = std::find_if(m->pages.begin(),m->pages.end(),[&](const Mod::Page& p) { return p.id==ref.id; });
  if(it==m->pages.end())
    return false;

  JSContext* ctx = m->ctx;
  JSValue    fn  = JS_DupValue(ctx,it->view);
  JSValue    arg = JS_NewStringLen(ctx,language.data(),language.size());
  JSValue    r   = invoke(*m,fn,JS_UNDEFINED,1,&arg,"menu page '"+ref.id+"'");
  JS_FreeValue(ctx,arg);
  JS_FreeValue(ctx,fn);
  if(!JS_IsObject(r)) {
    JS_FreeValue(ctx,r);
    return false;
    }
  out.title = text(ctx,r,"title");
  js::getBool(ctx,r,"back",out.back);
  JSValue rows = JS_GetPropertyStr(ctx,r,"rows");
  int64_t size = 0;
  if(JS_IsArray(rows) && JS_GetLength(ctx,rows,&size)==0) {
    for(int64_t i=0; i<std::min<int64_t>(size,1024); ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,rows,i);
      if(JS_IsObject(e))
        out.rows.push_back(row(ctx,e));
      JS_FreeValue(ctx,e);
      }
    }
  JS_FreeValue(ctx,rows);
  JS_FreeValue(ctx,r);
  return true;
  }

void ModHost::changeMenu(const MenuPageRef& ref, const std::string& id, MenuRow::Type type, double value) {
  Lock lock(*this);
  auto* m = find(ref.mod);
  if(m==nullptr || !m->isRunning())
    return;
  auto it = std::find_if(m->pages.begin(),m->pages.end(),[&](const Mod::Page& p) { return p.id==ref.id; });
  if(it==m->pages.end())
    return;
  JSContext* ctx     = m->ctx;
  JSValue    fn      = JS_DupValue(ctx,it->change);
  JSValue    args[2] = {JS_NewStringLen(ctx,id.data(),id.size()),
                        type==MenuRow::Switch ? JS_NewBool(ctx,value>0) : type==MenuRow::Choice ? JS_NewInt32(ctx,int32_t(value)) :
                        type==MenuRow::Slider ? JS_NewFloat64(ctx,value) : JS_UNDEFINED};
  JSValue    r       = invoke(*m,fn,JS_UNDEFINED,2,args,"menu page '"+ref.id+"'");
  JS_FreeValue(ctx,r);
  JS_FreeValue(ctx,args[0]);
  JS_FreeValue(ctx,args[1]);
  JS_FreeValue(ctx,fn);
  }
