#include "scripting/gameapi.h"

#include <algorithm>

#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"

using namespace Scripting;

namespace {

void real(JSContext* ctx, JSValueConst o, const char* key, float& out, float min, float max) {
  JSValue v = JS_GetPropertyStr(ctx,o,key);
  double  d = 0;
  if(JS_IsNumber(v) && JS_ToFloat64(ctx,&d,v)==0 && d==d)
    out = std::clamp(float(d),min,max);
  JS_FreeValue(ctx,v);
  }

std::vector<std::string> texts(JSContext* ctx, JSValueConst o, const char* key, size_t limit) {
  std::vector<std::string> ret;
  JSValue arr = JS_GetPropertyStr(ctx,o,key);
  int64_t n   = 0;
  if(JS_IsArray(arr) && JS_GetLength(ctx,arr,&n)==0) {
    for(int64_t i=0; i<n && ret.size()<limit; ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,arr,i);
      if(JS_IsString(e))
        ret.push_back(js::str(ctx,e));
      JS_FreeValue(ctx,e);
      }
    }
  JS_FreeValue(ctx,arr);
  return ret;
  }

/// The fields of an object that are texts
void fields(JSContext* ctx, JSValueConst o, const char* key, std::map<std::string,std::string>& out, uint32_t limit) {
  JSValue         obj   = JS_GetPropertyStr(ctx,o,key);
  JSPropertyEnum* names = nullptr;
  uint32_t        n     = 0;
  if(JS_IsObject(obj) && JS_GetOwnPropertyNames(ctx,&names,&n,obj,JS_GPN_STRING_MASK|JS_GPN_ENUM_ONLY)==0) {
    out.clear();
    for(uint32_t i=0; i<n && i<limit; ++i) {
      JSValue name = JS_AtomToString(ctx,names[i].atom);
      JSValue v    = JS_GetProperty(ctx,obj,names[i].atom);
      if(JS_IsString(v))
        out[js::str(ctx,name)] = js::str(ctx,v);
      JS_FreeValue(ctx,v);
      JS_FreeValue(ctx,name);
      }
    JS_FreePropertyEnum(ctx,names,n);
    }
  JS_FreeValue(ctx,obj);
  }

/// fn for every element of the array `key` of an object
template<class F>
bool each(JSContext* ctx, JSValueConst o, const char* key, int64_t limit, F fn) {
  JSValue    arr = JS_GetPropertyStr(ctx,o,key);
  int64_t    n   = 0;
  const bool ok  = JS_IsArray(arr) && JS_GetLength(ctx,arr,&n)==0;
  for(int64_t i=0; ok && i<std::min(n,limit); ++i) {
    JSValue e = JS_GetPropertyInt64(ctx,arr,i);
    if(JS_IsObject(e))
      fn(JSValueConst(e));
    JS_FreeValue(ctx,e);
    }
  JS_FreeValue(ctx,arr);
  return ok;
  }

std::string gameText(JSContext* ctx, JSValueConst o, const char* key) {
  JSValue     v   = JS_GetPropertyStr(ctx,o,key);
  std::string ret = JS_IsString(v) ? utf8ToGame(js::str(ctx,v)) : "";
  JS_FreeValue(ctx,v);
  return ret;
  }

/// journalTopics: [{name, title, open, topics: [{name, image, entries}]}]
void topics(JSContext* ctx, JSValueConst o, std::vector<JournalList>& out) {
  std::vector<JournalList> lists;
  const bool given = each(ctx,o,"journalTopics",8,[&](JSValueConst e) {
    auto& l = lists.emplace_back();
    l.name  = gameText(ctx,e,"name");
    l.title = gameText(ctx,e,"title");
    js::getBool(ctx,e,"open",l.open);
    each(ctx,e,"topics",512,[&](JSValueConst t) {
      auto& topic = l.topics.emplace_back();
      topic.quest.name = gameText(ctx,t,"name");
      topic.image      = gameText(ctx,t,"image");
      for(auto& entry:texts(ctx,t,"entries",32))
        topic.quest.entry.push_back(utf8ToGame(entry));
      });
    });
  if(given)
    out = std::move(lists);
  }

/// rules.configure({freeAim, turnFree, stepsFree, partialFocus, sureShots, talkVolume, hourSeconds, newTopicFirst, skipTalk, lastOverlays,
/// journalLists, journalTopics, active}): what is given is changed, the rest stays. The first mod counts, see GameRules
JSValue configure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& r = js::mod(ctx).rules;
  r.active = true;
  if(argc<1 || !JS_IsObject(argv[0]))
    return JS_UNDEFINED;
  JSValueConst o = argv[0];
  js::getBool(ctx,o,"active",       r.active);
  js::getBool(ctx,o,"freeAim",      r.freeAim);
  js::getBool(ctx,o,"stepsFree",    r.stepsFree);
  js::getBool(ctx,o,"partialFocus", r.partialFocus);
  js::getBool(ctx,o,"sureShots",    r.sureShots);
  js::getInt (ctx,o,"turnFree",     r.turnFree);
  js::getBool(ctx,o,"newTopicFirst",r.newTopicFirst);
  js::getBool(ctx,o,"skipTalk",     r.skipTalk);
  real(ctx,o,"talkVolume",  r.talkVolume,  0.f,1.f);
  real(ctx,o,"hourSeconds", r.hourSeconds, 0.f,36000.f);
  if(r.hourSeconds>0.f)
    r.hourSeconds = std::max(r.hourSeconds,5.f);
  fields(ctx,o,"journalLists",r.journalLists,16);
  topics(ctx,o,r.journalTopics);
  JSValue last = JS_GetPropertyStr(ctx,o,"lastOverlays");
  if(JS_IsArray(last))
    r.lastOverlays = texts(ctx,o,"lastOverlays",16);
  JS_FreeValue(ctx,last);
  return JS_UNDEFINED;
  }

}

/// rules: changes of the rules of the game. Vanilla until a mod calls rules.configure.
void game::installRules(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue rules  = JS_NewObject(ctx);
  js::fn(ctx,rules,"configure",configure,1);
  JS_SetPropertyStr(ctx,global,"rules",rules);
  JS_FreeValue(ctx,global);
  }
