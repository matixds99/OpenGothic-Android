// The files that are read ahead into the free memory: which ones, and that a real run ends. See common/utils/readahead.h.
#include "utils/readahead.h"

#include <cstdio>
#include <cstdlib>
#include <fstream>

namespace fs = std::filesystem;

#define CHECK(cond) do { if(!(cond)) { std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); std::abort(); } } while(false)

int main() {
  constexpr uint64_t MB = 1024*1024;
  CHECK(ReadAhead::budget(0)==0 && ReadAhead::budget(900*MB)==0);      // a phone with little memory: nothing
  CHECK(ReadAhead::budget(4000*MB)==1000*MB);
  CHECK(ReadAhead::budget(32000*MB)==1536*MB);

  const auto dir = fs::temp_directory_path()/"og_readahead_test";
  fs::create_directories(dir);
  const auto make = [&](const char* name, size_t size) { std::ofstream(dir/name,std::ios::binary) << std::string(size,'x'); return dir/name; };
  const auto big = make("speech.vdf",3000), mid = make("sound.vdf",2000), low = make("anims.vdf",1000), none = make("empty.vdf",0);
  const std::vector<fs::path> all = {big,none,low,dir/"missing.vdf",mid};
  CHECK((ReadAhead::choose(all,1000000)==std::vector<fs::path>{low,mid,big}));
  CHECK((ReadAhead::choose(all,3500)==std::vector<fs::path>{low,mid}));
  CHECK(ReadAhead::choose(all,0).empty());

  ReadAhead r;
  for(int i=0; i<20; ++i)
    r.start(all);                                                      // a new list while the old one is read
  r.stop();
  r.stop();
  std::printf("readahead_test: ok\n");
  }
