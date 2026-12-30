#include "scripting/gameapi.h"

#include <algorithm>
#include <cmath>
#include <variant>

#include <Tempest/Pixmap>

#include "game/constants.h"
#include "game/gamesession.h"
#include "gamemusic.h"
#include "gothic.h"
#include "graphics/effect.h"
#include "graphics/pfx/particlefx.h"
#include "graphics/visualfx.h"
#include "resources.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "sound/soundfx.h"
#include "world/objects/sound.h"
#include "world/world.h"

using namespace Scripting;

namespace {

using P = zenkit::IParticleEffect;

/// the fields of C_PARTICLEFX, the names of the scripts in lower case
struct Field {
  const char* name;
  std::variant<float P::*,int32_t P::*,std::string P::*> at;
  };

const Field fields[] = {
  {"ppsvalue",&P::pps_value},
  {"ppsscalekeys_s",&P::pps_scale_keys_s},
  {"ppsislooping",&P::pps_is_looping},
  {"ppsissmooth",&P::pps_is_smooth},
  {"ppsfps",&P::pps_fps},
  {"ppscreateem_s",&P::pps_create_em_s},
  {"ppscreateemdelay",&P::pps_create_em_delay},
  {"shptype_s",&P::shp_type_s},
  {"shpfor_s",&P::shp_for_s},
  {"shpoffsetvec_s",&P::shp_offset_vec_s},
  {"shpdistribtype_s",&P::shp_distrib_type_s},
  {"shpdistribwalkspeed",&P::shp_distrib_walk_speed},
  {"shpisvolume",&P::shp_is_volume},
  {"shpdim_s",&P::shp_dim_s},
  {"shpmesh_s",&P::shp_mesh_s},
  {"shpmeshrender_b",&P::shp_mesh_render_b},
  {"shpscalekeys_s",&P::shp_scale_keys_s},
  {"shpscaleislooping",&P::shp_scale_is_looping},
  {"shpscaleissmooth",&P::shp_scale_is_smooth},
  {"shpscalefps",&P::shp_scale_fps},
  {"dirmode_s",&P::dir_mode_s},
  {"dirfor_s",&P::dir_for_s},
  {"dirmodetargetfor_s",&P::dir_mode_target_for_s},
  {"dirmodetargetpos_s",&P::dir_mode_target_pos_s},
  {"diranglehead",&P::dir_angle_head},
  {"dirangleheadvar",&P::dir_angle_head_var},
  {"dirangleelev",&P::dir_angle_elev},
  {"dirangleelevvar",&P::dir_angle_elev_var},
  {"velavg",&P::vel_avg},
  {"velvar",&P::vel_var},
  {"lsppartavg",&P::lsp_part_avg},
  {"lsppartvar",&P::lsp_part_var},
  {"flygravity_s",&P::fly_gravity_s},
  {"flycolldet_b",&P::fly_colldet_b},
  {"visname_s",&P::vis_name_s},
  {"visorientation_s",&P::vis_orientation_s},
  {"vistexisquadpoly",&P::vis_tex_is_quadpoly},
  {"vistexanifps",&P::vis_tex_ani_fps},
  {"vistexaniislooping",&P::vis_tex_ani_is_looping},
  {"vistexcolorstart_s",&P::vis_tex_color_start_s},
  {"vistexcolorend_s",&P::vis_tex_color_end_s},
  {"vissizestart_s",&P::vis_size_start_s},
  {"vissizeendscale",&P::vis_size_end_scale},
  {"visalphafunc_s",&P::vis_alpha_func_s},
  {"visalphastart",&P::vis_alpha_start},
  {"visalphaend",&P::vis_alpha_end},
  {"trlfadespeed",&P::trl_fade_speed},
  {"trltexture_s",&P::trl_texture_s},
  {"trlwidth",&P::trl_width},
  {"mrkfadespeed",&P::mrk_fades_peed},
  {"mrktexture_s",&P::mrkt_exture_s},
  {"mrksize",&P::mrk_size},
  {"flockmode",&P::flock_mode},
  {"flockstrength",&P::flock_strength},
  {"useemittersfor",&P::use_emitters_for},
  {"timestartend_s",&P::time_start_end_s},
  {"m_bisambientpfx",&P::m_bis_ambient_pfx},
  };

bool vec3(JSContext* ctx, JSValueConst* argv, Tempest::Vec3& out) {
  double v[3] = {};
  for(int i=0; i<3; ++i)
    if(JS_ToFloat64(ctx,&v[i],argv[i])<0 || !std::isfinite(v[i]))
      return false;
  out = Tempest::Vec3(float(v[0]),float(v[1]),float(v[2]));
  return true;
  }

/// effects.particles(name, fields): a particle effect as an instance of C_PARTICLEFX: {ppsvalue: 200, visname_s: "AURA.TGA", ...},
/// the names of the fields in lower case. It goes before the one of the game with the same name.
JSValue particles(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  const auto name = argc>0 ? js::str(ctx,argv[0]) : std::string();
  if(name.empty() || argc<2 || !JS_IsObject(argv[1]))
    return JS_FALSE;

  P decl{};   // zeros, as in the scripts
  decl.vis_tex_is_quadpoly = 1;
  for(auto& f:fields) {
    JSValue v = JS_GetPropertyStr(ctx,argv[1],f.name);
    if(!JS_IsUndefined(v) && !JS_IsNull(v)) {
      std::visit([&](auto at) {
        using T = std::decay_t<decltype(decl.*at)>;
        if constexpr(std::is_same_v<T,std::string>) {
          decl.*at = js::str(ctx,v);
          } else {
          double d = 0;
          if(JS_ToFloat64(ctx,&d,v)<0)
            JS_FreeValue(ctx,JS_GetException(ctx)); else
          if(std::isfinite(d) && std::abs(d)<1e9)
            decl.*at = T(d);
          }
        },f.at);
      }
    JS_FreeValue(ctx,v);
    }
  // too many particles would stop the game
  decl.pps_value    = std::min(decl.pps_value,   2000.f);
  decl.lsp_part_avg = std::min(decl.lsp_part_avg,10000.f);
  Gothic::inst().defineParticleFx(name,decl);
  return JS_TRUE;
  }

/// effects.texture(name, width, height, pixels): a texture for the particles of a mod, 4 numbers of 0 to 255 for a pixel (red, green, blue,
/// alpha). false: it is not a picture, or the game has a texture of this name. The name keeps the first picture that it got
JSValue texture(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  int32_t w = 0, h = 0;
  if(argc<4 || JS_ToInt32(ctx,&w,argv[1])<0 || JS_ToInt32(ctx,&h,argv[2])<0 || w<1 || h<1 || w>256 || h>256 || !JS_IsObject(argv[3]))
    return JS_FALSE;
  Tempest::Pixmap pm(uint32_t(w),uint32_t(h),Tempest::TextureFormat::RGBA8);
  auto*           px = reinterpret_cast<uint8_t*>(pm.data());
  for(int i=0; i<w*h*4; ++i) {
    JSValue v  = JS_GetPropertyUint32(ctx,argv[3],uint32_t(i));
    double  d  = 0;
    bool    ok = JS_ToFloat64(ctx,&d,v)==0 && std::isfinite(d);
    JS_FreeValue(ctx,v);
    if(!ok)
      return JS_FALSE;
    px[i] = uint8_t(std::clamp(d,0.0,255.0));
    }
  return JS_NewBool(ctx,Resources::defineTexture(js::str(ctx,argv[0]),pm));
  }

/// effects.add(particles, x, y, z, {loop: true, light: 0, color: "#ffffff"}): particles in the world, with a light of a radius
/// of `light` cm. Returns the number of the effect, 0 if there are no such particles. It is gone with the world and with the mod.
JSValue add(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*         world = Gothic::inst().world();
  Tempest::Vec3 pos;
  if(world==nullptr || argc<4 || !vec3(ctx,argv+1,pos))
    return JS_NewUint32(ctx,0);

  ModEffects::Options opt;
  if(argc>4 && JS_IsObject(argv[4])) {
    int      range = 0;
    uint32_t color = 0xFFFFFF;
    js::getBool (ctx,argv[4],"loop", opt.loop);
    js::getInt  (ctx,argv[4],"light",range);
    js::getColor(ctx,argv[4],"color",color);
    opt.lightRange = float(std::max(0,std::min(range,5000)));
    opt.lightColor = Tempest::Vec3(float((color>>16)&0xFF),float((color>>8)&0xFF),float(color&0xFF))/255.f;
    }
  return JS_NewUint32(ctx,world->modEffects().add(js::mod(ctx).manifest.id,js::str(ctx,argv[0]),pos,opt));
  }

/// effects.move(id, x, y, z): false if the effect is gone
JSValue move(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*         world = Gothic::inst().world();
  uint32_t      id    = 0;
  Tempest::Vec3 pos;
  if(world==nullptr || argc<4 || JS_ToUint32(ctx,&id,argv[0])<0 || !vec3(ctx,argv+1,pos))
    return JS_FALSE;
  return JS_NewBool(ctx,world->modEffects().move(js::mod(ctx).manifest.id,id,pos));
  }

JSValue remove(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*    world = Gothic::inst().world();
  uint32_t id    = 0;
  if(world==nullptr || argc<1 || JS_ToUint32(ctx,&id,argv[0])<0)
    return JS_FALSE;
  return JS_NewBool(ctx,world->modEffects().remove(js::mod(ctx).manifest.id,id));
  }

/// 16 numbers, a matrix as in the original engine (its rows: right.x, up.x, at.x, x, ...)
bool matrix(JSContext* ctx, JSValueConst from, Tempest::Matrix4x4& out) {
  for(int i=0; i<16; ++i) {
    JSValue v  = JS_GetPropertyUint32(ctx,from,uint32_t(i));
    double  d  = 0;
    bool    ok = JS_ToFloat64(ctx,&d,v)==0 && std::isfinite(d);
    JS_FreeValue(ctx,v);
    if(!ok)
      return false;
    out.set(i%4,i/4,float(d));
    }
  return true;
  }

/// effects.mesh(visual, matrix): a mesh of the game ("STONE.3DS") in the world, only to be seen. Its number, or 0
JSValue mesh(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*              world = Gothic::inst().world();
  Tempest::Matrix4x4 at    = Tempest::Matrix4x4::mkIdentity();
  if(world==nullptr || argc<2 || !JS_IsObject(argv[1]) || !matrix(ctx,argv[1],at))
    return JS_NewUint32(ctx,0);
  return JS_NewUint32(ctx,world->modEffects().mesh(js::mod(ctx).manifest.id,js::str(ctx,argv[0]),at));
  }

/// effects.place(id, matrix): moves and turns the mesh, false if it is gone
JSValue place(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*              world = Gothic::inst().world();
  uint32_t           id    = 0;
  Tempest::Matrix4x4 at    = Tempest::Matrix4x4::mkIdentity();
  if(world==nullptr || argc<2 || JS_ToUint32(ctx,&id,argv[0])<0 || !JS_IsObject(argv[1]) || !matrix(ctx,argv[1],at))
    return JS_FALSE;
  return JS_NewBool(ctx,world->modEffects().place(js::mod(ctx).manifest.id,id,at));
  }

/// effects.visual(name, x, y, z): an effect of the scripts (C_VISUALFX: SPELLFX_FIREBALL_COLLIDE) at a place, once. Only the name:
/// whether the game knows such an effect
JSValue visual(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  const auto name = argc>0 ? js::str(ctx,argv[0]) : std::string();
  const VisualFx* vfx = name.empty() ? nullptr : Gothic::inst().loadVisualFx(name);
  if(vfx==nullptr)
    return JS_FALSE;
  if(argc==1)
    return JS_TRUE;
  auto*         world = Gothic::inst().world();
  Tempest::Vec3 pos;
  if(world==nullptr || argc<4 || !vec3(ctx,argv+1,pos))
    return JS_FALSE;
  // the key CAST has the sound and the second effect of a spell (SPELLFX_TELEPORT), an effect without this key is as it is
  Effect e(*vfx,*world,pos,SpellFxKey::Cast);
  e.setActive(true);
  world->runEffect(std::move(e));
  return JS_TRUE;
  }

/// effects.info(name): what an effect of the scripts is when it is cast, for a mod that moves it itself: {particles, speed, light, sound,
/// hit, hitNpc}, the names of its particles, its sound and the effects that begin where it meets the world or a character. null: no such effect
JSValue info(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  const auto      name = argc>0 ? js::str(ctx,argv[0]) : std::string();
  const VisualFx* vfx  = name.empty() ? nullptr : Gothic::inst().loadVisualFx(name);
  if(vfx==nullptr)
    return JS_NULL;
  const auto* cast   = vfx->key(SpellFxKey::Cast);
  const auto* invest = vfx->key(SpellFxKey::Invest,1);
  std::string pfx    = vfx->visName_S;
  for(auto* k:{invest,cast})
    if(k!=nullptr && k->visName!=nullptr)
      pfx = k->visName->dbgName;
  const auto text = [&](const VisualFx* v) { return JS_NewString(ctx,v!=nullptr ? v->dbgName : ""); };
  JSValue r = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,r,"particles",JS_NewString (ctx,pfx.c_str()));
  JS_SetPropertyStr(ctx,r,"speed",    JS_NewFloat64(ctx,cast!=nullptr && cast->emTrjEaseVel>0 ? cast->emTrjEaseVel : vfx->emTrjEaseVel));
  JS_SetPropertyStr(ctx,r,"light",    JS_NewFloat64(ctx,cast!=nullptr ? cast->lightRange : 0));
  JS_SetPropertyStr(ctx,r,"sound",    JS_NewString (ctx,(cast!=nullptr && !cast->sfxID.empty() ? cast->sfxID : vfx->sfxID).c_str()));
  JS_SetPropertyStr(ctx,r,"hit",      text(vfx->emFXCollStat));
  JS_SetPropertyStr(ctx,r,"hitNpc",   text(vfx->emFXCollDyn));
  return r;
  }

/// effects.sound(name, x, y, z): a sound of the game or a file (.WAV) at a place. Only the name: how long it is in ms, 0 without it
JSValue sound(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*         world = Gothic::inst().world();
  Tempest::Vec3 pos;
  if(argc==1) {
    const auto name = js::str(ctx,argv[0]);
    auto*      fx   = Gothic::inst().loadSoundFx(name);
    auto*      game = Gothic::inst().gameSession();
    bool       loop = false;
    return JS_NewFloat64(ctx,fx!=nullptr && game!=nullptr ? double(game->loadSound(*fx,loop).timeLength()) : 0);
    }
  if(world==nullptr || argc<4 || !vec3(ctx,argv+1,pos))
    return JS_FALSE;
  Sound s(*world,Sound::T_3D,js::str(ctx,argv[0]),pos,0.f,false);
  s.play();
  return JS_NewBool(ctx,!s.isEmpty());
  }

/// effects.play(name): a sound that is heard everywhere (Game_PlaySound), as the sounds of the menu
JSValue play(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* fx = argc>0 ? Gothic::inst().loadSoundFx(js::str(ctx,argv[0])) : nullptr;
  if(fx!=nullptr)
    Gothic::inst().emitGlobalSound(fx);
  return JS_NewBool(ctx,fx!=nullptr);
  }

/// effects.silence(): all the sounds end (zCSndSys_MSS::StopAllSounds). The music goes on
JSValue silence(JSContext*, JSValueConst, int, JSValueConst*) {
  if(auto* world = Gothic::inst().world())
    world->sound()->stopAllSounds();
  Gothic::inst().stopGlobalSounds();
  return JS_UNDEFINED;
  }

/// effects.music(on): the music of the zones rests while a mod plays its own. On again only when the player has the music on
JSValue music(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  const bool on = argc<1 || JS_ToBool(ctx,argv[0])>0;
  GameMusic::inst().setEnabled(on && Gothic::settingsGetI("SOUND","musicEnabled")!=0);
  return JS_UNDEFINED;
  }

}

/// effects: particles and lights that a mod puts in the world
void game::installEffects(JSContext* ctx) {
  JSValue global  = JS_GetGlobalObject(ctx);
  JSValue effects = JS_NewObject(ctx);
  js::fn(ctx,effects,"particles",particles,2);
  js::fn(ctx,effects,"texture",  texture,  4);
  js::fn(ctx,effects,"add",      add,      5);
  js::fn(ctx,effects,"move",     move,     4);
  js::fn(ctx,effects,"mesh",     mesh,     2);
  js::fn(ctx,effects,"place",    place,    2);
  js::fn(ctx,effects,"remove",   remove,   1);
  js::fn(ctx,effects,"visual",   visual,   4);
  js::fn(ctx,effects,"info",     info,     1);
  js::fn(ctx,effects,"sound",    sound,    4);
  js::fn(ctx,effects,"play",     play,     1);
  js::fn(ctx,effects,"silence",  silence,  0);
  js::fn(ctx,effects,"music",    music,    1);
  JS_SetPropertyStr(ctx,global,"effects",effects);
  JS_FreeValue(ctx,global);
  }
