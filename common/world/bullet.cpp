#include "bullet.h"

#include <Tempest/Log>
#include <algorithm>
#include <cmath>

#include "graphics/visualfx.h"
#include "scripting/engineplace.h"
#include "scripting/gameapi.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world.h"
#include "gothic.h"

using namespace Tempest;

// The places of the original engine (scripting/engineplace.h): whether an arrow hits this character or flies on (the name of the arrow,
// the one in its way, whom it was shot at), and the hit itself (the arrow, its place, the one that is hit or nobody, whom it was shot at): 0 ends its way
static Scripting::Place arrowCollidePlace("oCAIArrow::CanThisCollideWith", "text,npc,npc");
static Scripting::Place arrowReportPlace ("oCAIArrow::ReportCollisionToAI","text,float,float,float,npc,npc,int");   // the last one: it hurts whom it has met
// a spell on its way, every frame: its number, whom it was shot at, its place, its velocity in cm/s (a mod gives another one); and its end
static Scripting::Place spellMovePlace   ("oCVisualFX::DoMovements","int,npc,float,float,float,float,float,float");
static Scripting::Place spellFliedPlace  ("oCVisualFX::EndEffect",  "int,npc,float,float,float");

Bullet::Bullet(World& owner, const Item& itm, const Vec3& pos)
  :wrld(&owner), itmCls(itm.clsId()) {
  obj = wrld->physic()->bulletObj(this);
  if(itm.isSpellOrRune()) {
    obj->setSpellId(itm.spellId());
    }

  if(itm.isSpellOrRune()) {
    material   = ItemMaterial::MAT_COUNT;
    int32_t id = itm.spellId();
    const VisualFx* vfx = owner.script().spellVfx(id);
    if(vfx!=nullptr) {
      auto e = Effect(*vfx,owner,pos,SpellFxKey::Cast);
      setView(std::move(e));
      }
    } else {
    material = uint8_t(itm.handle().material);
    setView(owner.addView(itm.handle()));
    // the magic and the fire ammunition (SPELLFX_ARROW, SPELLFX_FIREARROW, SPELLFX_BOLT) flies with its effect
    if(!itm.handle().effect.empty()) {
      if(const VisualFx* fx = Gothic::inst().loadVisualFx(itm.handle().effect)) {
        Effect e(*fx,owner,pos,SpellFxKey::Cast);
        e.setObjectMesh(&view);
        setView(std::move(e));
        }
      }
    }

  setPosition(pos);
  }

Bullet::~Bullet() {
  vfx.setBullet(nullptr,*wrld);
  wrld->physic()->deleteObj(obj);
  }

void Bullet::setPosition(const Tempest::Vec3& p) {
  obj->setPosition(p);
  updateMatrix();
  }

void Bullet::setPosition(float x, float y, float z) {
  obj->setPosition(Vec3(x,y,z));
  updateMatrix();
  }

void Bullet::setDirection(const Tempest::Vec3& dir) {
  obj->setDirection(dir);
  updateMatrix();
  }

void Bullet::setTargetRange(float t) {
  obj->setTargetRange(t);
  }

Vec3 Bullet::direction() const {
  return obj->direction();
  }

void Bullet::setWeightless(bool w) {
  obj->setWeightless(w);
  }

void Bullet::setView(MeshObjects::Mesh &&m) {
  view = std::move(m);
  updateMatrix();
  }

void Bullet::setView(Effect &&p) {
  vfx = std::move(p);
  vfx.setActive(true);
  vfx.setLooped(true);
  vfx.setBullet(this,*wrld);
  vfx.setPhysicsDisable();
  updateMatrix();
  }

bool Bullet::isSpell() const {
  return obj->isSpell();
  }

int32_t Bullet::spellId() const {
  return obj->spellId();
  }

void Bullet::setOrigin(Npc *n) {
  ow = n;
  vfx.setOrigin(n);
  }

Npc *Bullet::origin() const {
  return ow;
  }

void Bullet::setTarget(const Npc* n) {
  tg = n;
  vfx.setTarget(n);
  tgUid = n==nullptr ? 0 : (n->isPlayer() ? 0xFFFFFFFEu : n->uid());
  }

Npc* Bullet::target() const {
  if(tgUid==0)
    return nullptr;
  return tgUid==0xFFFFFFFEu ? Gothic::inst().player() : wrld->npcByUid(tgUid);
  }

ItemMaterial Bullet::itemMaterial() const {
  if(material>=ItemMaterial::MAT_COUNT)
    return ItemMaterial::MAT_WOOD;
  return ItemMaterial(material);
  }

void Bullet::setTrail(uint32_t id) {
  trail = id;
  updateMatrix();
  }

bool Bullet::isFinished() const {
  if((flags()&Bullet::Stopped)!=Bullet::Stopped)
    return false;
  return true;
  }

float Bullet::pathLength() const {
  return obj->pathLength();
  }

bool Bullet::onEffectCollide(Npc& other) {
  const bool ret = onCollide(other);
  if(ret)
    onStop();
  return ret;
  }

void Bullet::onStop() {
  if((flg&Stopped)==0 && ow!=nullptr && isSpell() && spellFliedPlace.isWrapped()) {
    const auto at = obj->position();
    spellFliedPlace(*ow,{spellId(),target(),at.x,at.y,at.z},[] { return 0; });
    }
  flg = Flg(flg|Stopped);
  updateMatrix();
  }

void Bullet::onMove() {
  if((flg&Stopped)==0 && ow!=nullptr && isSpell() && spellMovePlace.isWrapped()) {
    const auto at = obj->position(), v = direction()*1000.f;
    spellMovePlace(*ow,{spellId(),target(),at.x,at.y,at.z,v.x,v.y,v.z},[&](const std::vector<Scripting::Place::Arg>& a) {
      using P = Scripting::Place;
      const Vec3  to = {P::floatOf(a,5,v.x),P::floatOf(a,6,v.y),P::floatOf(a,7,v.z)};
      const float l  = to.length();
      if(to!=v && std::isfinite(l) && l>=100.f)
        obj->setDirection(to/1000.f*std::min(1.f,20000.f/l));
      return 1;
      });
    }
  updateMatrix();
  }

void Bullet::report(Npc* npc, const std::function<void(bool)>& hit) {
  if(ow==nullptr || isSpell() || !arrowReportPlace.isWrapped()) {
    hit(true);
    return;
    }
  const auto at = obj->position();
  const int32_t flies = arrowReportPlace(*ow,{Scripting::game::instanceName(*wrld,itmCls),at.x,at.y,at.z,npc,target(),int32_t(1)},[&](const std::vector<Scripting::Place::Arg>& a) {
    hit(Scripting::Place::intOf(a,6,1)!=0);
    return 1;
    });
  if(flies==0)
    onStop();   // a mod has ended its way (it has exploded): it does not bounce off the stone
  }

void Bullet::onCollide(zenkit::MaterialGroup matId) {
  if(isFinished())
    return;
  report(nullptr,[&](bool) { hitLand(matId); });
  }

void Bullet::hitLand(zenkit::MaterialGroup matId) {
  if(matId != zenkit::MaterialGroup::NONE) {
    if(material < ItemMaterial::MAT_COUNT) {
      auto s = wrld->addLandHitEffect(ItemMaterial(material),matId,obj->matrix());
      s.play();
      }
    }
  Effect::onCollide(*wrld,vfx.handle(),obj->position(),nullptr,ow,spellId(),level);
  vfx.setLooped(false);
  vfx.setPhysicsDisable();
  wrld->runEffect(std::move(vfx));
  }

bool Bullet::onCollide(Npc& npc) {
  if(&npc==origin() || isFinished())
    return false;
  // Gothic 2: the arrow of a character hits its target only and flies past everybody else, unlike the one of the player. In Archolos the
  // crossbowmen who shoot at the hero hit Kessel, he turned against them and stood there for ever (the scripts do not let him fight them)
  if(tg!=nullptr && tg!=&npc && ow!=nullptr && !ow->isPlayer() && !isSpell() && wrld->version().game==2)
    return false;
  // CoM 2.0: the arrow does not hit a companion of the player and who the scripts do not let hit
  if(ow!=nullptr && !isSpell() && !wrld->script().dmaArrowHit(npc,*ow))
    return false;

  if(ow!=nullptr && !isSpell() && arrowCollidePlace.isWrapped()) {
    if(arrowCollidePlace(*ow,{Scripting::game::instanceName(*wrld,itmCls),&npc,target()},[] { return 1; })==0)
      return false;
    }
  if(ow!=nullptr && isSpell() && !Effect::canCollide(*ow,npc,vfx.handle(),spellId()))
    return false;
  report(&npc,[&](bool hurts) { hitNpc(npc,hurts); });
  return true;
  }

void Bullet::hitNpc(Npc& npc, bool hurts) {
  if(ow!=nullptr) {
    // no damage between ally npc's, only emit pfx effect
    const bool friendlyFire = wrld->script().isFriendlyFire(*ow, npc);
    if(!friendlyFire && hurts) {
      if(isSpell())
        npc.takeDamage(*ow,this,vfx.handle(),spellId(),level); else
        npc.takeDamage(*ow,this);
      }
    }
  vfx.setKey(*wrld,SpellFxKey::Collide);
  vfx.setLooped(false);
  vfx.setPhysicsDisable();
  wrld->runEffect(std::move(vfx));
  }

void Bullet::updateMatrix() {
  if(obj==nullptr)
    return;
  auto mat = obj->matrix();
  view.setObjMatrix(mat);
  if(trail!=0 && !isFinished())
    wrld->modEffects().carry(trail,obj->position());
  if(!isSpell()) {
    // the effect of the ammunition sits on its mesh: the same matrix
    vfx.setObjMatrix(mat);
    return;
    }
  // HACK: lighting bolt spell
  mat.rotateOY(90);
  vfx.setObjMatrix(mat);
  // vfx .setTarget(obj->position()+obj->direction());
  }
