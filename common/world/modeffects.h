#pragma once

#include <Tempest/Matrix4x4>
#include <Tempest/Vec>

#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

#include "graphics/lightgroup.h"
#include "graphics/effect.h"
#include "graphics/meshobjects.h"
#include "world/objects/pfxemitter.h"

class World;
class Npc;

/// The effects of the mods in a world: particles and a light that a script moves (world.effect). They are not in the savegames.
class ModEffects final {
  public:
    explicit ModEffects(World& owner);

    struct Options {
      bool          loop       = true;    // false: it plays once and goes away
      float         lightRange = 0;       // cm, 0: no light
      Tempest::Vec3 lightColor = {1,1,1};
      };

    /// 0: there is no such particle effect
    uint32_t add   (const std::string& mod, std::string_view particles, const Tempest::Vec3& pos, const Options& opt);
    /// a mesh with its matrix (a thing that a mod makes fly), 0: there is no such mesh
    uint32_t mesh  (const std::string& mod, std::string_view visual, const Tempest::Matrix4x4& at);
    bool     place (const std::string& mod, uint32_t id, const Tempest::Matrix4x4& at);
    bool     move  (const std::string& mod, uint32_t id, const Tempest::Vec3& pos);
    bool     remove(const std::string& mod, uint32_t id);
    /// a thing of the game takes an effect with it (the trail of an arrow). Nobody has carried it for a moment: it is over
    void     carry (uint32_t id, const Tempest::Vec3& pos);
    /// a thing on a bone of the model of a character (Npc::setDecor), an empty mesh takes it away. false: there is none to take away.
    /// `fx`: the effect of the thing, its particles and its light go with the bone
    bool     decor (const std::string& mod, Npc& npc, std::string_view bone, MeshObjects::Mesh&& view, const VisualFx* fx = nullptr);
    /// the mod has stopped: its effects are gone, and what it has put on the characters
    void     clear (const std::string& mod);
    size_t   size() const { return items.size(); }

    void     tick(uint64_t dt);

  private:
    static constexpr size_t MaxEffects = 256;

    struct Item {
      uint32_t          id = 0;
      std::string       mod;
      PfxEmitter        pfx;
      LightGroup::Light light;
      MeshObjects::Mesh view;
      bool              loop = true;
      uint64_t          left = 0;
      };
    struct Decor {
      std::string mod;
      uint32_t    npc = 0;
      std::string bone;
      Effect      fx;
      };
    std::vector<Item>::iterator find(const std::string& mod, uint32_t id);

    World&            owner;
    std::vector<Item> items;
    std::vector<Decor> decors;
  };
