#pragma once

#include <zenkit/DaedalusVm.hh>
#include <zenkit/addon/daedalus.hh>

#include <unordered_map>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include "graphics/visualfx.h"

class ParticleFx;

class ParticlesDefinitions final {
  public:
    ParticlesDefinitions();
    ~ParticlesDefinitions();

    const ParticleFx* get(std::string_view name, bool relaxed);
    const ParticleFx* get(const ParticleFx* base, const VisualFx::Key* key);
    /// a particle effect of a mod, it goes before the one of the game of the same name
    void              define(std::string_view name, const zenkit::IParticleEffect& decl);

  private:
    std::recursive_mutex                sync;
    std::unique_ptr<zenkit::DaedalusVm> vm;

    std::unordered_map<std::string,          std::unique_ptr<ParticleFx>> pfx;
    std::unordered_map<const VisualFx::Key*, std::unique_ptr<ParticleFx>> pfxKey;
    std::unordered_map<std::string,          std::unique_ptr<ParticleFx>> own;      // of the mods, the names in upper case
    std::vector<std::unique_ptr<ParticleFx>>                              replaced; // an emitter may still use them

    const ParticleFx* implGet(std::string_view name, bool relaxed);
    const ParticleFx* implGet(const ParticleFx& base, const VisualFx::Key& key);

    std::shared_ptr<zenkit::IParticleEffect> implGetDirect(std::string_view name, bool relaxed);
  };
