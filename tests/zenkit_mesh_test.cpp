// The header of a binary archive and the counts of a world mesh (patches/zenkit-opengothic.patch): a count that begins with the byte of a new line
// (10, 266, 522... materials) is read whole, and a count that cannot be is an error. It needs the sources of ZenKit with the patch:
//   g++ -std=c++20 -Ilib/ZenKit/include tests/zenkit_mesh_test.cpp <libzenkit.a> <libsquish.a>
#include <zenkit/Mesh.hh>
#include <zenkit/Stream.hh>
#include <zenkit/Archive.hh>
#include <cstdio>
using namespace zenkit;
int main() {
  int bad = 0;
  for(uint32_t n : {1u,9u,10u,11u,266u,522u,2570u}) {
    Mesh m; m.name = "TEST";
    for(uint32_t i=0;i<n;++i) { Material x; x.name = "MATERIAL"+std::to_string(i); x.texture = "KM_"+std::to_string(i)+".TGA"; m.materials.push_back(x); }
    m.vertices.resize(3);
    std::vector<std::byte> out; { auto w = Write::to(&out); m.save(w.get(),GameVersion::GOTHIC_2); }
    // the count as the game would take it, without making the materials
    try {
      Mesh r; auto rd = Read::from(&out); r.load(rd.get(),false);
      const bool ok = r.materials.size()==n && (n==0 || r.materials[n-1].texture==m.materials[n-1].texture) && r.vertices.size()==3;
      printf("%u materials: %s (%zu)\n",n,ok ? "ok" : "WRONG",r.materials.size()); bad += !ok;
      }
    catch(const std::exception& e) { printf("%u materials: %s\n",n,e.what()); ++bad; }
    }
  // a damaged file: a count that cannot be
  Mesh m; m.vertices.resize(5); std::vector<std::byte> out; { auto w = Write::to(&out); m.save(w.get(),GameVersion::GOTHIC_2); }
  for(size_t i=0;i+10<out.size();++i) if(out[i]==std::byte(0x30) && out[i+1]==std::byte(0xB0)) { out[i+9]=std::byte(0x70); break; }
  try { Mesh r; auto rd = Read::from(&out); r.load(rd.get(),false); printf("a wrong count: not seen\n"); ++bad; } catch(const std::exception& e) { printf("a wrong count: %s\n",e.what()); }
  return bad;
}
