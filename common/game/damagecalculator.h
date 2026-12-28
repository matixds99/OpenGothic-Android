#pragma once

#include <zenkit/addon/daedalus.hh>

#include "game/constants.h"

class Npc;
class Bullet;

class DamageCalculator {
  public:
    enum {
      MinDamage = 5, //TODO: NPC_MINIMAL_DAMAGE?
      };

    struct Val final {
      Val()=default;
      Val(int32_t v,bool b):value(v),hasHit(b){}
      Val(int32_t v,bool b,bool i):value(v),hasHit(b),invincible(i){}

      int32_t value      = 0;
      bool    hasHit     = false;
      bool    invincible = false;
      bool    critical   = false;
      };

    struct Damage final {
      int32_t  val[zenkit::DamageType::NUM] = {};
      int32_t& operator[](size_t i) { return val[i]; }
      void     operator *= (int32_t v) { for(auto& i:val) i*=v; }
      void     operator /= (int32_t v) { for(auto& i:val) i/=v; }
      };

    /// `scale`: a part of the damage of a weapon, before the armor (the other targets of a blow, see GameRules)
    static Val     damageValue(Npc& src, Npc& other, const Bullet* b, bool isSpell, const DamageCalculator::Damage& splDmg, const CollideMask bMsk, float scale = 1.f);
    static Val     damageFall(Npc& src, float speed);
    /// `bonus`: gets the attribute that is in every damage of the result
    static auto    rangeDamageValue(Npc& src, int32_t* bonus = nullptr) -> Damage;
    /// a shot does not hit: the distance and the chance to hit against the dice `roll` (0..99)
    static bool    isMiss(const Bullet& b, int32_t roll);
    static int32_t damageTypeMask(Npc& npc);

  private:
    static bool    checkDamageMask(Npc& src, Npc& other, const Bullet* b, const Damage* overrideDamage = nullptr);

    static Val     rangeDamage(Npc& src, Npc& other, const Bullet& b, const CollideMask bMsk, const Damage* overrideDamage = nullptr);
    static Val     rangeDamage(Npc& src, Npc& other, Damage dmg, const CollideMask bMsk);
    static Val     swordDamage(Npc& src, Npc& other, float scale);
  };

