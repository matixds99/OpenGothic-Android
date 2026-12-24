#include "readahead.h"

#include <Tempest/Log>

#include <algorithm>
#include <cstdio>
#include <system_error>

#include "utils/workers.h"

#if defined(__linux__)
#include <fcntl.h>
#include <sys/resource.h>
#include <unistd.h>
#endif

static constexpr uint64_t MB = 1024u*1024u;

uint64_t ReadAhead::budget(uint64_t available) {
  if(available<1024*MB)
    return 0;
  return std::min<uint64_t>(available/4,1536*MB);
  }

std::vector<std::filesystem::path> ReadAhead::choose(std::vector<std::filesystem::path> files, uint64_t budget) {
  std::vector<std::pair<uint64_t,std::filesystem::path>> all;
  for(auto& f:files) {
    std::error_code ec;
    const auto size = std::filesystem::file_size(f,ec);
    if(!ec && size>0)
      all.emplace_back(uint64_t(size),std::move(f));
    }
  std::stable_sort(all.begin(),all.end(),[](const auto& a, const auto& b) { return a.first<b.first; });

  std::vector<std::filesystem::path> ret;
  for(auto& f:all) {
    if(f.first>budget)
      break;
    budget -= f.first;
    ret.push_back(std::move(f.second));
    }
  return ret;
  }

#if defined(__linux__)
/// what the system can give without swapping, the files in the memory count as free
static uint64_t availableMemory() {
  uint64_t kb = 0;
  if(FILE* f = std::fopen("/proc/meminfo","r")) {
    char line[256];
    while(std::fgets(line,sizeof(line),f)!=nullptr) {
      unsigned long long v = 0;
      if(std::sscanf(line,"MemAvailable: %llu kB",&v)==1) {
        kb = v;
        break;
        }
      }
    std::fclose(f);
    }
  return kb*1024;
  }

void ReadAhead::start(std::vector<std::filesystem::path> files) {
  stop();
  stopped = false;
  try {
    th = std::thread([this,files = std::move(files)]() mutable noexcept {
      try {
        run(std::move(files));
        }
      catch(const std::exception&) {
        // no memory: the files are read when the game needs them, as before
        }
      });
    }
  catch(const std::system_error&) {
    }
  }

void ReadAhead::run(std::vector<std::filesystem::path> files) {
  Workers::setThreadName("Read ahead");
  setpriority(PRIO_PROCESS,id_t(gettid()),10);             // of this thread only: the game goes first

  std::vector<char> part(1024*1024);
  uint64_t          total = 0, sinceCheck = 0;
  for(auto& file:choose(std::move(files),budget(availableMemory()))) {
    const int fd = open(file.c_str(),O_RDONLY|O_CLOEXEC);
    if(fd<0)
      continue;
    while(!stopped) {
      const auto n = read(fd,part.data(),part.size());
      if(n<=0)
        break;
      total      += uint64_t(n);
      sinceCheck += uint64_t(n);
      if(sinceCheck>=32*MB) {
        sinceCheck = 0;
        if(availableMemory()<768*MB)
          stopped = true;                                  // another program needs the memory now
        }
      }
    close(fd);
    if(stopped)
      break;
    }
  Tempest::Log::i("read ahead: ",total/MB," MB of the archives are in the memory");
  }
#else
void ReadAhead::start(std::vector<std::filesystem::path>) {}
void ReadAhead::run(std::vector<std::filesystem::path>) {}
#endif

void ReadAhead::stop() {
  stopped = true;
  if(th.joinable())
    th.join();
  }
