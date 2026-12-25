#include "savefolder.h"

#include <algorithm>
#include <cctype>
#include <system_error>
#include <vector>

namespace fs = std::filesystem;

static std::string lower(std::string s) {
  for(auto& c:s)
    c = char(std::tolower(static_cast<unsigned char>(c)));
  return s;
  }

/// the number in "<head>12.sav", -1 for another file
static long numberOf(const std::string& low, const std::string& head) {
  if(low.size()<head.size()+5 || low.compare(0,head.size(),head)!=0 || low.compare(low.size()-4,4,".sav")!=0)
    return -1;
  long n = 0;
  for(size_t i=head.size(); i<low.size()-4; ++i) {
    if(low[i]<'0' || low[i]>'9' || i-head.size()>8)
      return -1;
    n = n*10+(low[i]-'0');
    }
  return n;
  }

std::string SaveFolder::name(std::string_view ini) {
  if(auto s = ini.find_last_of("/\\"); s!=std::string_view::npos)
    ini.remove_prefix(s+1);
  if(auto d = ini.find_last_of('.'); d!=std::string_view::npos)
    ini = ini.substr(0,d);
  std::string ret;
  for(char c:ini)
    ret.push_back(static_cast<unsigned char>(c)<0x20 || std::string_view(":*?\"<>|").find(c)!=std::string_view::npos ? '_' : c);
  // the storage of a phone does not keep a dot or a space at the end of a name
  while(!ret.empty() && (ret.back()==' ' || ret.back()=='.'))
    ret.pop_back();
  return ret;
  }

std::string SaveFolder::prepare(const fs::path& work, const std::string& name, const std::string& prefix, size_t& moved) {
  moved = 0;
  if(name.empty())
    return "";
  const std::string rel = "Saves/"+name+"/";
  const fs::path    dir = work/"Saves"/fs::path(name);
  std::error_code   ec;
  fs::create_directories(dir,ec);
  if(!fs::is_directory(dir,ec))
    return "";
  if(prefix.empty())
    return rel;   // "save_slot_1.sav" is a save of Gothic II

  const std::string     slot = prefix+"save_slot_", quick = prefix+"quicksave_";
  std::vector<fs::path> files;
  for(fs::directory_iterator it(work,ec), end; !ec && it!=end; it.increment(ec)) {
    std::error_code   e;
    const std::string low = lower(it->path().filename().string());
    if((numberOf(low,slot)>=0 || numberOf(low,quick)>=0) && it->is_regular_file(e))
      files.push_back(it->path());
    }
  std::sort(files.begin(),files.end());

  for(auto& f:files) {
    fs::path        to = dir/f.filename();
    std::error_code e;
    if(fs::exists(to,e)) {
      long next = 1;
      for(fs::directory_iterator it(dir,e), end; !e && it!=end; it.increment(e))
        next = std::max(next,numberOf(lower(it->path().filename().string()),slot)+1);
      to = dir/(slot+std::to_string(next)+".sav");
      if(e || fs::exists(to,e))
        continue;
      }
    fs::rename(f,to,e);
    if(!e)
      ++moved;
    }
  return rel;
  }
