#pragma once

#include <cmath>

#include "physics/physics.h"

/// The matrix of a vob can hold a scale: the worlds of the mods have vobs that were made smaller or larger. Bullet takes only a rotation there, its
/// inverse is the transposed one: a mesh drawn at half of its size had a collision of twice the size, cut by the box of the small one.
/// The rotation stays in the transform, the scale goes to the shape
namespace ScaledMesh {
  /// takes the scale out of the transform
  inline btVector3 takeScale(btTransform& t) {
    auto      basis = t.getBasis();
    btVector3 scale(1,1,1);
    for(int i=0; i<3; ++i) {
      const btScalar len = basis.getColumn(i).length();
      if(std::abs(len-btScalar(1))>btScalar(0.01) && len>btScalar(0.0001) && std::isfinite(len))
        scale[i] = len;
      }
    if(scale==btVector3(1,1,1))
      return scale;
    for(int r=0; r<3; ++r)
      basis[r] = basis[r]/scale;
    t.setBasis(basis);
    return scale;
    }

  /// the mesh as it was loaded: of a mesh or of a scaled mesh, else null
  inline const btBvhTriangleMeshShape* mesh(const btCollisionShape* shape) {
    if(shape==nullptr)
      return nullptr;
    if(shape->getShapeType()==SCALED_TRIANGLE_MESH_SHAPE_PROXYTYPE)
      return static_cast<const btScaledBvhTriangleMeshShape*>(shape)->getChildShape();
    if(shape->getShapeType()==TRIANGLE_MESH_SHAPE_PROXYTYPE)
      return static_cast<const btBvhTriangleMeshShape*>(shape);
    return nullptr;
    }

  /// gives the scale to the mesh of an object. owned: the scaled shape of the object, made at the first need
  inline void setScale(btCollisionObject& obj, const btVector3& scale, btCollisionShape*& owned) {
    auto* shape = obj.getCollisionShape();
    if(shape->getShapeType()==SCALED_TRIANGLE_MESH_SHAPE_PROXYTYPE) {
      shape->setLocalScaling(scale);
      return;
      }
    if(shape->getShapeType()!=TRIANGLE_MESH_SHAPE_PROXYTYPE || scale==btVector3(1,1,1) || owned!=nullptr)
      return;
    owned = new btScaledBvhTriangleMeshShape(static_cast<btBvhTriangleMeshShape*>(shape),scale);
    obj.setCollisionShape(owned);
    }
  }
