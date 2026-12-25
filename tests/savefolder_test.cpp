// The folder of the saves of a mod and the move of the old saves into it. See common/game/savefolder.h.
//   c++ -std=c++20 -I common tests/savefolder_test.cpp common/game/savefolder.cpp && ./a.out
#include "game/savefolder.h"

#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <random>

namespace fs = std::filesystem;

#define CHECK(cond) do { if(!(cond)) { std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); std::abort(); } } while(false)

static void write(const fs::path& p, const char* s) { std::ofstream(p,std::ios::binary) << s; }
static std::string read(const fs::path& p) { std::ifstream f(p,std::ios::binary); return {std::istreambuf_iterator<char>(f),{}}; }

int main() {
  CHECK(SaveFolder::name("/x/System/Odyssee_PL.ini")=="Odyssee_PL");
  CHECK(SaveFolder::name("C:\\System\\My mod 1.5 .INI")=="My mod 1.5");
  CHECK(SaveFolder::name("System/...ini").empty() && SaveFolder::name("").empty());

  const auto work = fs::temp_directory_path()/"og_savefolder_test"/std::to_string(std::random_device{}());
  fs::create_directories(work);
  const auto at = [&](const char* f) { return work/f; };
  for(auto f:{"save_slot_1.sav","g1_save_slot_1.sav","odysseeplus_save_slot_1.sav","odyssee_save_slot_x.sav","odyssee_save_slot_1.sav.tmp","Gothic.ini"})
    write(at(f),"other");
  write(at("odyssee_save_slot_1.sav"),"one");
  write(at("odyssee_save_slot_12.sav"),"twelve");
  write(at("odyssee_quicksave_3.sav"),"quick");

  size_t moved = 0;
  CHECK(SaveFolder::prepare(work,"Odyssee","odyssee_",moved)=="Saves/Odyssee/" && moved==3);
  CHECK(read(at("Saves/Odyssee/odyssee_save_slot_1.sav"))=="one" && read(at("Saves/Odyssee/odyssee_save_slot_12.sav"))=="twelve");
  CHECK(read(at("Saves/Odyssee/odyssee_quicksave_3.sav"))=="quick" && !fs::exists(at("odyssee_save_slot_1.sav")));
  for(auto f:{"save_slot_1.sav","g1_save_slot_1.sav","odysseeplus_save_slot_1.sav","odyssee_save_slot_x.sav","odyssee_save_slot_1.sav.tmp","Gothic.ini"})
    CHECK(read(at(f))=="other");
  CHECK(SaveFolder::prepare(work,"Odyssee","odyssee_",moved)=="Saves/Odyssee/" && moved==0);

  // the same slots again: nothing is written over
  write(at("odyssee_save_slot_1.sav"),"one again");
  write(at("odyssee_quicksave_3.sav"),"quick again");
  CHECK(!SaveFolder::prepare(work,"Odyssee","odyssee_",moved).empty() && moved==2);
  CHECK(read(at("Saves/Odyssee/odyssee_save_slot_1.sav"))=="one" && read(at("Saves/Odyssee/odyssee_quicksave_3.sav"))=="quick");
  CHECK(read(at("Saves/Odyssee/odyssee_save_slot_13.sav"))=="quick again" && read(at("Saves/Odyssee/odyssee_save_slot_14.sav"))=="one again");

  // no name of the mod in the files: the saves of Gothic II stay
  CHECK(SaveFolder::prepare(work,"Возвращение","",moved)=="Saves/Возвращение/" && moved==0 && fs::exists(at("save_slot_1.sav")));

  // the folder cannot be made
  write(at("Saves/File"),"x");
  write(at("file_save_slot_1.sav"),"stays");
  CHECK(SaveFolder::prepare(work,"File","file_",moved).empty() && read(at("file_save_slot_1.sav"))=="stays");
  std::puts("save folder: ok");
  }
