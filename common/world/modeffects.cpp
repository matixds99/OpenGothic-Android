#include "modeffects.h"

#include <algorithm>

#include "world/objects/npc.h"
#include "world/world.h"
#include "gothic.h"

using namespace Tempest;

// a number of an effect of the last world is never the one of another effect
static uint32_t next = 0;

ModEffects::ModEffects(World& owner):owner(owner) {
  }

uint32_t ModEffects::add(const std::string& mod, std::string_view particles, const Vec3& pos, const Options& opt) {
  const ParticleFx* decl = Gothic::inst().loadParticleFx(particles,true);
  if(decl==nullptr || owner.view()==nullptr || items.size()>=MaxEffects)
    return 0;

  Item it;
  it.pfx = PfxEmitter(owner,decl);
  if(it.pfx.isEmpty())
    return 0;
  it.pfx.setPosition(pos);
  it.pfx.setLooped(opt.loop);
  it.pfx.setActive(true);

  if(opt.lightRange>0) {
    zenkit::VLight l;
    l.light_type = zenkit::LightType::POINT;
    l.is_static  = false;
    l.on         = true;
    l.range      = opt.lightRange;
    it.light     = owner.addLight(l);
    it.light.setColor(opt.lightColor);
    it.light.setPosition(pos);
    }

  if(++next==0)
    ++next;
  it.id   = next;
  it.mod  = mod;
  it.loop = opt.loop;
  it.left = std::max<uint64_t>(it.pfx.effectPrefferedTime(),500);
  items.push_back(std::move(it));
  return next;
  }

uint32_t ModEffects::mesh(const std::string& mod, std::string_view visual, const Matrix4x4& at) {
  if(owner.view()==nullptr || items.size()>=MaxEffects)
    return 0;
  auto view = owner.addView(visual);
  if(view.isEmpty())
    return 0;
  view.setObjMatrix(at);

  Item it;
  if(++next==0)
    ++next;
  it.id   = next;
  it.mod  = mod;
  it.view = std::move(view);
  items.push_back(std::move(it));
  return next;
  }

bool ModEffects::place(const std::string& mod, uint32_t id, const Matrix4x4& at) {
  auto it = find(mod,id);
  if(it==items.end())
    return false;
  it->view.setObjMatrix(at);
  return true;
  }

std::vector<ModEffects::Item>::iterator ModEffects::find(const std::string& mod, uint32_t id) {
  return std::find_if(items.begin(),items.end(),[&](const Item& i) { return i.id==id && i.mod==mod; });
  }

bool ModEffects::move(const std::string& mod, uint32_t id, const Vec3& pos) {
  auto it = find(mod,id);
  if(it==items.end())
    return false;
  it->pfx.setPosition(pos);
  it->light.setPosition(pos);
  return true;
  }

void ModEffects::carry(uint32_t id, const Vec3& pos) {
  for(auto& i:items)
    if(i.id==id) {
      i.pfx.setPosition(pos);
      i.light.setPosition(pos);
      i.loop = false;
      i.left = 300;
      return;
      }
  }

bool ModEffects::remove(const std::string& mod, uint32_t id) {
  auto it = find(mod,id);
  if(it==items.end())
    return false;
  items.erase(it);
  return true;
  }

bool ModEffects::decor(const std::string& mod, Npc& npc, std::string_view bone, MeshObjects::Mesh&& view, const VisualFx* fx) {
  const bool had = std::erase_if(decors,[&](const Decor& d) { return d.npc==npc.uid() && d.bone==bone; })>0;
  if(view.isEmpty())
    return npc.clearDecor(bone) || had;
  npc.setDecor(std::move(view),bone);

  Decor d{mod,npc.uid(),std::string(bone),Effect()};
  if(fx!=nullptr) {
    d.fx = Effect(*fx,owner,npc.mapBone(bone));
    d.fx.setActive(true);
    d.fx.setLooped(true);
    d.fx.setObjMatrix(npc.boneMatrix(bone));
    }
  decors.push_back(std::move(d));
  return true;
  }

void ModEffects::clear(const std::string& mod) {
  std::erase_if(decors,[&](const Decor& d) {
    if(d.mod!=mod)
      return false;
    if(auto* npc = owner.npcByUid(d.npc))
      npc->clearDecor(d.bone);
    return true;
    });
  std::erase_if(items,[&](const Item& i) { return i.mod==mod; });
  }

void ModEffects::tick(uint64_t dt) {
  for(auto& d:decors) {
    if(d.fx.handle()==nullptr)
      continue;
    if(auto* npc = owner.npcByUid(d.npc)) {
      d.fx.tick(dt);
      d.fx.setObjMatrix(npc->boneMatrix(d.bone));
      } else {
      d.fx = Effect();
      }
    }
  std::erase_if(items,[&](Item& i) {
    if(i.loop)
      return false;
    if(i.left<=dt)
      return true;
    i.left -= dt;
    return false;
    });
  }
