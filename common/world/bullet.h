#pragma once

#include <cstdint>
#include <functional>

#include "physics/dynamicworld.h"

#include "game/damagecalculator.h"
#include "graphics/meshobjects.h"
#include "graphics/effect.h"

class World;
class Item;
class Npc;

class Bullet final : public DynamicWorld::BulletCallback {
  public:
    Bullet()=default;
    Bullet(World &owner, const Item &itm, const Tempest::Vec3& pos);
    Bullet(Bullet&&)=default;
    ~Bullet() override;
    Bullet& operator=(Bullet&&)=default;

    enum Flg:uint8_t {
      NoFlags = 0,
      Stopped = 1,
      };

    void     setPosition  (const Tempest::Vec3& p);
    void     setPosition  (float x,float y,float z);

    void     setDirection (const Tempest::Vec3& dir);
    void     setTargetRange(float tgRange);
    auto     direction() const -> Tempest::Vec3;      // cm/ms
    void     setWeightless(bool w);                   // it flies straight on, as a spell

    void     setView      (MeshObjects::Mesh&&   m);
    void     setView      (Effect&& p);

    bool     isSpell() const;
    int32_t  spellId() const;

    void     setOrigin(Npc* n);
    Npc*     origin() const;

    void     setTarget(const Npc* n);
    void     setAim(const Npc* n) { aim=n; }

    Flg      flags()     const { return flg;  }
    ItemMaterial itemMaterial() const;

    auto     damage() const -> const DamageCalculator::Damage& { return dmg; }
    void     setDamage(DamageCalculator::Damage d) { dmg=d; }
    // the part of every damage of a shot that is an attribute of the shooter and not of the bow (the hooks of the damage)
    int32_t  damageBonus() const { return bonus; }
    void     setDamageBonus(int32_t v) { bonus=v; }
    // how far the spell was charged, from 1
    int32_t  spellLevel() const { return level; }
    void     setSpellLevel(int32_t v) { level=v; }

    float    critChance() const { return critCh; }
    void     setCritChance(float v) { critCh=v; }
    float    hitChance() const { return hitCh; }
    void     setHitChance(float v) { hitCh=v; }
    // the dice for the chance to hit (0..99), when it is thrown before the damage is counted; -1: not yet
    int32_t  hitRoll() const { return roll; }
    void     setHitRoll(int32_t v) const { roll=v; }

    /// an effect of a mod that flies with it (ModEffects), 0: none
    void     setTrail(uint32_t id);

    bool     isFinished() const;
    float    pathLength() const;
    size_t   itemClass() const { return itmCls; }         // what flies: the instance of the arrow

    bool     onEffectCollide(Npc& other);

  protected:
    void     onStop() override;
    void     onMove() override;
    void     onCollide(zenkit::MaterialGroup matId) override;
    bool     onCollide(Npc& other) override;
    bool     isTarget(const Npc& other) const override { return aim==&other; }
    bool     isAimedPast(const Npc& other) const override { return aim!=nullptr && aim!=&other; }

  private:
    DynamicWorld::BulletBody* obj=nullptr;
    World*                    wrld=nullptr;
    Npc*                      ow=nullptr;
    size_t                    itmCls=size_t(-1);
    uint32_t                  tgUid=0;               // whom it was shot at, 0: nobody
    const Npc*                tg=nullptr;
    const Npc*                aim=nullptr; // whom the shot was aimed at, setTarget is only for the effect of a spell

    DamageCalculator::Damage  dmg        = {};
    float                     hitCh      = 1.f;
    float                     critCh     = 0.f;
    int32_t                   bonus      = 0;
    int32_t                   level      = 1;
    mutable int32_t           roll       = -1;

    uint32_t                  trail      = 0;
    MeshObjects::Mesh         view;
    Effect                    vfx;

    uint8_t                   material=0;
    Flg                       flg=NoFlags;

    void updateMatrix();
    Npc* target() const;
    void hitLand(zenkit::MaterialGroup matId);
    void hitNpc (Npc& npc, bool hurts);
    void report (Npc* npc, const std::function<void(bool)>& hit);
  };

