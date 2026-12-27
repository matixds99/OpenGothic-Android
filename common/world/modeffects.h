#pragma once

#include <Tempest/Matrix4x4>
#include <Tempest/Vec>

#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

#include "graphics/lightgroup.h"
#include "graphics/meshobjects.h"
#include "world/objects/pfxemitter.h"

class World;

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
    std::vector<Item>::iterator find(const std::string& mod, uint32_t id);

    World&            owner;
    std::vector<Item> items;
  };
