#include "physicvbo.h"

#include "graphics/mesh/submesh/packedmesh.h"
#include "collisionworld.h"

#include <algorithm>
#include <cctype>
#include <map>
#include <mutex>

namespace {

/// the materials that a mod switches. A world is loaded in a thread of its own
struct Materials {
  std::recursive_mutex       sync;
  std::vector<std::string>   begins;
  std::map<std::string,bool> collide;
  std::vector<PhysicVbo*>    meshes;   // the ones that have such a material
  };

Materials& materials() {
  static Materials m;
  return m;
  }

std::string upperName(std::string_view s) {
  std::string r(s);
  for(auto& c:r)
    c = char(std::toupper(uint8_t(c)));
  return r;
  }

}

PhysicVbo::PhysicVbo(PackedMesh&& packed)
  :PhysicVbo(packed.vertices) {
  id = std::move(packed.indices);
  for(auto& i:packed.subMeshes)
    if((!i.material.disable_collision || isSwitched(i.material.name)) && i.iboLength>0)
      addSegment(i.iboLength,i.iboOffset,i.material.group,nullptr);
  for(size_t i=0;i<id.size();i+=3){
    std::swap(id[i+1],id[i+2]);
    }
  adjustMesh();
  size_t segment = 0;
  for(auto& i:packed.subMeshes)
    if((!i.material.disable_collision || isSwitched(i.material.name)) && i.iboLength>0)
      addSwitched(segment++,i.material.name,i.material.disable_collision);
  }

PhysicVbo::~PhysicVbo() {
  if(switched.empty())
    return;
  auto& m = materials();
  std::lock_guard<std::recursive_mutex> g(m.sync);
  std::erase(m.meshes,this);
  }

void PhysicVbo::setSwitched(std::vector<std::string> begins) {
  auto& m = materials();
  std::lock_guard<std::recursive_mutex> g(m.sync);
  m.begins.clear();
  for(auto& i:begins)
    if(!i.empty())
      m.begins.push_back(upperName(i));
  m.collide.clear();
  // as the data says, also in the meshes that are kept for the next world
  for(auto* i:m.meshes)
    for(size_t k=0; k<i->switched.size(); ++k)
      i->applyCollision(i->switched[k].material);
  }

bool PhysicVbo::isSwitched(std::string_view material) {
  auto& m = materials();
  std::lock_guard<std::recursive_mutex> g(m.sync);
  if(m.begins.empty())
    return false;
  const auto name = upperName(material);
  return std::any_of(m.begins.begin(),m.begins.end(),[&](const std::string& b) { return name.starts_with(b); });
  }

size_t PhysicVbo::setCollision(std::string_view material, bool collide) {
  auto& m = materials();
  std::lock_guard<std::recursive_mutex> g(m.sync);
  const auto name = upperName(material);
  m.collide[name] = collide;
  size_t ret = 0;
  for(auto* i:m.meshes)
    ret += i->applyCollision(name);
  return ret;
  }

void PhysicVbo::setLastMaterial(std::string_view name, bool noCollision) {
  if(!segments.empty())
    addSwitched(segments.size()-1,name,noCollision);
  }

void PhysicVbo::addSwitched(size_t segment, std::string_view material, bool noCollision) {
  if(!isSwitched(material))
    return;
  Switched s;
  s.segment  = segment;
  s.material = upperName(material);
  s.data     = !noCollision;
  const auto& sg = segments[segment];
  s.index.assign(id.begin()+std::ptrdiff_t(sg.off),id.begin()+std::ptrdiff_t(sg.off+size_t(sg.size)*3));
  if(s.index.empty())
    return;
  s.lowest = *std::min_element(s.index.begin(),s.index.end(),[this](uint32_t a, uint32_t b) { return vert[a].y()<vert[b].y(); });
  switched.push_back(std::move(s));
  auto& m = materials();
  std::lock_guard<std::recursive_mutex> g(m.sync);
  if(std::find(m.meshes.begin(),m.meshes.end(),this)==m.meshes.end())
    m.meshes.push_back(this);
  }

void PhysicVbo::shapeIsBuilt() {
  if(switched.empty())
    return;
  std::lock_guard<std::recursive_mutex> g(materials().sync);
  built = true;
  for(auto& s:switched)
    applyCollision(s.material);
  }

size_t PhysicVbo::applyCollision(std::string_view material) {
  // The tree of the shape is built of all the triangles: a point of one of them is in its box as well
  if(!built)
    return 0;
  const auto& all  = materials().collide;
  size_t      ret  = 0;
  for(auto& s:switched) {
    if(s.material!=material)
      continue;
    ret = 1;
    const auto it   = all.find(s.material);
    const bool want = it==all.end() ? s.data : it->second;
    if(want==s.on)
      continue;
    s.on = want;
    const size_t off = segments[s.segment].off;
    // off: every triangle is one point, the lowest of the material. It has no surface that stops somebody
    for(size_t i=0; i<s.index.size(); ++i)
      id[off+i] = want ? s.index[i] : s.lowest;
    }
  return ret;
  }

PhysicVbo::PhysicVbo(const std::vector<Vertex>& v)
  :vStorage(v.size()), vert(vStorage) {
  for(size_t i=0;i<v.size();++i){
    vStorage[i] = CollisionWorld::toMeters(Tempest::Vec3(v[i].pos[0],v[i].pos[1],v[i].pos[2]));
    }
  }

PhysicVbo::PhysicVbo(const std::vector<btVector3>* v)
  :vert(*v) {
  }

void PhysicVbo::addIndex(const std::vector<uint32_t>& index, size_t iboOff, size_t iboLen, zenkit::MaterialGroup material) {
  addIndex(index,iboOff,iboLen,material,nullptr);
  }

void PhysicVbo::addIndex(const std::vector<uint32_t>& index, size_t iboOff, size_t iboLen, zenkit::MaterialGroup material,
                         const char* sector) {
  if(iboLen==0)
    return;

  size_t off = id.size();

  id.resize(off+iboLen);
  for(size_t i=0; i<iboLen; i+=3){
    id[off+i+0] = index[iboOff+i+0];
    id[off+i+1] = index[iboOff+i+2];
    id[off+i+2] = index[iboOff+i+1];
    }

  addSegment(iboLen,off,material,sector);
  adjustMesh();
  }

void PhysicVbo::addSegment(size_t indexSize, size_t offset, zenkit::MaterialGroup material, const char* sector) {
  btIndexedMesh meshIndex={};
  meshIndex.m_numTriangles = int(indexSize/3);
  meshIndex.m_numVertices  = int32_t(vert.size());

  meshIndex.m_indexType           = PHY_INTEGER;
  meshIndex.m_triangleIndexBase   = reinterpret_cast<const uint8_t*>(&id[0]);
  meshIndex.m_triangleIndexStride = 3 * sizeof(id[0]);

  meshIndex.m_vertexBase          = reinterpret_cast<const uint8_t*>(&vert[0]);
  meshIndex.m_vertexStride        = sizeof(btVector3);

  m_indexedMeshes.push_back(meshIndex);

  Segment sgm;
  sgm.off    = offset;
  sgm.size   = int(indexSize/3);
  sgm.mat    = material;
  sgm.sector = sector;
  segments.push_back(sgm);
  }

zenkit::MaterialGroup PhysicVbo::materialId(size_t segment) const {
  if(segment<segments.size())
    return segments[segment].mat;
  return zenkit::MaterialGroup::UNDEFINED;
  }

const char* PhysicVbo::sectorName(size_t segment) const {
  if(segment<segments.size())
    return segments[segment].sector;
  return nullptr;
  }

bool PhysicVbo::useQuantization() const {
  constexpr int maxParts = (1 << MAX_NUM_PARTS_IN_BITS);
  constexpr int maxTri   = (1 << (31 - MAX_NUM_PARTS_IN_BITS));
  if(segments.size()>maxParts)
    return false;
  for(auto& i:segments)
    if(i.size>maxTri)
      return false;
  return true;
  }

bool PhysicVbo::isEmpty() const {
  return segments.size()==0;
  }

void PhysicVbo::adjustMesh(){
  for(int i=0;i<m_indexedMeshes.size();++i) {
    btIndexedMesh& meshIndex=m_indexedMeshes[i];
    Segment&       sg       =segments[size_t(i)];

    meshIndex.m_triangleIndexBase = reinterpret_cast<const uint8_t*>(&id[sg.off]);
    meshIndex.m_numTriangles      = sg.size;
    }
  }

std::string_view PhysicVbo::validateSectorName(std::string_view name) const {
  if(name.empty())
    return "";
  for(auto& i:segments)
    if(name==i.sector)
      return i.sector;
  return "";
  }
