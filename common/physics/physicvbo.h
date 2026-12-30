#pragma once

#include <vector>
#include <cstdint>
#include <string>
#include <string_view>

#include <zenkit/Material.hh>

#include "physics/physics.h"
#include "resources.h"

class PackedMesh;

class PhysicVbo : public btTriangleIndexVertexArray {
  public:
    using Vertex = Resources::Vertex;

    PhysicVbo(PackedMesh&& packed);
    PhysicVbo(const std::vector<btVector3>* v);

    ~PhysicVbo();

    /// The materials that a mod wants to switch, by the begin of their names: they stay in the meshes of the collision that are made from now
    /// on, also when the data says that they do not collide. None: every mesh is as before
    static void             setSwitched(std::vector<std::string> begins);
    /// a switched material without a collision in the data
    static bool             isSwitched(std::string_view material);
    /// zCMaterial::noCollDet of a switched material in all the meshes, now and in the ones that come -> how many meshes have it
    static size_t           setCollision(std::string_view material, bool collide);

    PhysicVbo(const PhysicVbo&)=delete;
    PhysicVbo(PhysicVbo&&)=delete;

    void                    addIndex(const std::vector<uint32_t>& index, size_t iboOff, size_t iboLen, zenkit::MaterialGroup material);
    void                    addIndex(const std::vector<uint32_t>& index, size_t iboOff, size_t iboLen, zenkit::MaterialGroup material, const char* sector);
    /// the material of the part that was added last, it is off until setCollision when the data says so
    void                    setLastMaterial(std::string_view name, bool noCollision);
    /// the shape has its tree of all the triangles now: the materials that do not collide are switched off
    void                    shapeIsBuilt();
    zenkit::MaterialGroup   materialId(size_t segment) const;
    auto                    sectorName(size_t segment) const -> const char*;
    bool                    useQuantization() const;
    bool                    isEmpty() const;

    void                    adjustMesh();

    std::string_view        validateSectorName(std::string_view name) const;

  private:
    PhysicVbo(const std::vector<Vertex>& v);

    void addSegment(size_t indexSize,size_t offset, zenkit::MaterialGroup material, const char* sector);

    struct Segment {
      size_t                off;
      int                   size;
      zenkit::MaterialGroup mat;
      const char*           sector=nullptr;
      };
    struct Switched {
      size_t                segment = 0;
      std::string           material;
      bool                  on      = true;      // does it collide now
      bool                  data    = true;      // and in the data
      std::vector<uint32_t> index;               // its triangles
      uint32_t              lowest  = 0;         // the lowest corner of them
      };

    void   addSwitched(size_t segment, std::string_view material, bool noCollision);
    size_t applyCollision(std::string_view material);

    std::vector<btVector3>        vStorage;
    const std::vector<btVector3>& vert;
    std::vector<uint32_t>         id;
    std::vector<Segment>          segments;
    std::vector<Switched>         switched;
    bool                          built = false;
  };
