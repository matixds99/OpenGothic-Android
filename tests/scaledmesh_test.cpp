// The collision of a vob that the world has made smaller or larger (common/physics/scaledmesh.h)
//   g++ -std=c++20 -Icommon -Ilib/bullet3/src -Ilib/Tempest/Engine/include tests/scaledmesh_test.cpp <libBulletDynamics.a> <libBulletCollision.a> <libLinearMath.a> -o scaledmesh_test
#undef NDEBUG
#include <cassert>
#include <cstdio>

#include "physics/scaledmesh.h"

struct Hit : btCollisionWorld::ContactResultCallback {
  int count = 0;
  btScalar addSingleResult(btManifoldPoint&, const btCollisionObjectWrapper*, int, int, const btCollisionObjectWrapper*, int, int) override { ++count; return 0; }
  };

int main() {
  std::setbuf(stdout,nullptr);
  btDefaultCollisionConfiguration conf;
  btCollisionDispatcher           disp(&conf);
  btDbvtBroadphase                broad;
  btCollisionWorld                world(&disp,&broad,&conf);

  // a table of 4 x 1 x 2 meters, a side is seen from the outside
  btTriangleMesh box;
  const btVector3 h(2,0.5f,1);
  for(int axis=0; axis<3; ++axis)
    for(int s:{-1,1}) {
      const int u=(axis+1)%3, v=(axis+2)%3;
      btVector3 p[4];
      for(int i=0; i<4; ++i) {
        p[i][axis] = h[axis]*btScalar(s);
        p[i][u]    = h[u]*btScalar((i==1 || i==2) ? 1 : -1);
        p[i][v]    = h[v]*btScalar(i>=2 ? 1 : -1);
        }
      if(s<0)
        std::swap(p[1],p[3]);
      box.addTriangle(p[0],p[1],p[2]);
      box.addTriangle(p[0],p[2],p[3]);
      }
  btBvhTriangleMeshShape mesh(&box,true);
  btCapsuleShape         man(0.3f,1.f);
  btCollisionObject      human; human.setCollisionShape(&man);

  // how far from the middle a man is stopped and how high the top is, along the long side of the table
  auto measure = [&](btScalar scale, bool fixed, float& side, float& top) {
    btMatrix3x3 rot(btQuaternion(btVector3(0,1,0),btScalar(0.6)));
    btTransform at(rot.scaled(btVector3(scale,scale,scale)),btVector3(10,0,5));
    btCollisionObject table; table.setCollisionShape(&mesh);
    btCollisionShape* owned = nullptr;
    if(fixed) {
      const auto sz = ScaledMesh::takeScale(at);
      assert(std::abs(sz.x()-scale)<0.001f);
      ScaledMesh::setScale(table,sz,owned);
      assert(ScaledMesh::mesh(table.getCollisionShape())==&mesh);
      }
    table.setWorldTransform(at);
    world.addCollisionObject(&table);
    const auto dir = rot*btVector3(0,0,1); // over the short side
    side = 0;
    for(float d=8; d>0; d-=0.02f) {
      btTransform t; t.setIdentity(); t.setOrigin(at.getOrigin()+dir*d);
      human.setWorldTransform(t);
      Hit hit;
      world.contactPairTest(&human,&table,hit);
      if(hit.count>0) { side = d; break; }
      }
    const btVector3 a = at.getOrigin()+btVector3(0,10,0), b = at.getOrigin();
    btCollisionWorld::ClosestRayResultCallback ray(a,b);
    world.rayTest(a,b,ray);
    top = ray.hasHit() ? ray.m_hitPointWorld.y() : -1;
    world.removeCollisionObject(&table);
    delete owned;
    };

  for(float scale:{1.f,0.5f,0.75f,2.f}) {
    float side=0, top=0, wasSide=0, wasTop=0;
    measure(scale,false,wasSide,wasTop);
    measure(scale,true, side,   top);
    std::printf("scale %.2f: stopped at %.2f m, top %.2f m; before %.2f m, %.2f m\n",double(scale),double(side),double(top),double(wasSide),double(wasTop));
    // the radius of the man and the margins of the shapes
    assert(std::abs(side-(1.f*scale+0.4f))<0.04f);
    assert(std::abs(top-0.5f*scale)<0.01f);
    if(scale==1.f)
      assert(std::abs(side-wasSide)<0.001f && std::abs(top-wasTop)<0.001f);
    }
  std::puts("scaledmesh_test: ok");
  return 0;
  }
