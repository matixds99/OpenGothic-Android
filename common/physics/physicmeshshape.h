#pragma once

#include "physics/physics.h"
#include "physicvbo.h"

class PhysicMeshShape final {
  public:
    PhysicMeshShape(const PhysicMeshShape&)=delete;

    float friction() const;

    static PhysicMeshShape* load(PackedMesh&& packed, std::string_view name);
    /// the file of the mesh that an object collides with, for the log. Empty: the mesh of the level, a box
    static std::string_view nameOf(const btCollisionObject* obj);

  private:
    PhysicMeshShape(PackedMesh&& packed, std::string_view name);

    std::string                    name;
    PhysicVbo                      mesh;
    mutable btBvhTriangleMeshShape shape;
    float                          frict = 0;

  friend class DynamicWorld;
  };
