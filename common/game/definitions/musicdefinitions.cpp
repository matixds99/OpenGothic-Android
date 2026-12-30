#include "musicdefinitions.h"

#include <Tempest/Log>

#include "gothic.h"
#include "resources.h"
#include <algorithm>
#include <cctype>

using namespace Tempest;

MusicDefinitions::MusicDefinitions() {
  vm = Gothic::inst().createPhoenixVm("Music.dat");

  vm->enumerate_instances_by_class_name("C_MusicTheme", [this](zenkit::DaedalusSymbol& s) {
    themes.push_back(vm->init_instance<zenkit::IMusicTheme>(&s));
    });
  try {
    loadRecordedMusic("OGG",{"02"});
    }
  catch(const std::exception& e) {
    recorded.clear();
    recordedIds.clear();
    recordedThemes.clear();
    Log::e("CoM music definitions: ",e.what());
    }
  }

MusicDefinitions::~MusicDefinitions() {
  }

const zenkit::IMusicTheme* MusicDefinitions::operator [](std::string_view name) const {
  std::string key(name);
  for(auto& c:key)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  if(auto it = recordedThemes.find(key); it!=recordedThemes.end())
    return &it->second;
  if(!vm)
    return nullptr;

  auto id = vm->find_symbol_by_name(name);
  if(id==nullptr)
    return nullptr;
  for(auto& i:themes) {
    auto* sym = vm->find_symbol_by_instance(i);
    if(sym->index() == id->index())
      return i.get();
    }
  return nullptr;
  }

const MusicDefinitions::RecordedTrack* MusicDefinitions::recordedTrack(std::string_view file) const {
  auto it = recorded.find(std::string(file));
  return it!=recorded.end() ? &it->second : nullptr;
  }

const MusicDefinitions::RecordedTrack* MusicDefinitions::recordedTrack(uint32_t instance) const {
  auto it = recordedIds.find(instance);
  return it!=recordedIds.end() ? recordedTrack(it->second) : nullptr;
  }

bool MusicDefinitions::useRecordedMusic(std::string_view ext, const std::vector<std::string>& menu) {
  if(hasRecordedMusic() || menu.empty())
    return false;
  try {
    loadRecordedMusic(ext,menu);
    }
  catch(const std::exception& e) {
    recorded.clear();
    recordedIds.clear();
    recordedThemes.clear();
    Log::e("CoM music definitions: ",e.what());
    }
  return hasRecordedMusic();
  }

void MusicDefinitions::loadRecordedMusic(std::string_view ext, const std::vector<std::string>& menuFiles) {
  // CoM's KmLib reads MUSICTRACK/MUSICZONE from GOTHIC.DAT, not MUSIC.DAT.
  // A temporary VM initializes just these data instances; no mod startup runs.
  const auto path = [&](const std::string& file) { return "_WORK/DATA/MUSIC/KM/"+file+"."+std::string(ext); };
  for(auto& i:menuFiles)
    if(!Resources::hasFile(i+"."+std::string(ext)))
      return;
  auto scripts = Gothic::inst().createPhoenixVm(Gothic::inst().defaultGameDatFile());
  auto trackClass = scripts->find_symbol_by_name("MUSICTRACK");
  auto zoneClass  = scripts->find_symbol_by_name("MUSICZONE");
  if(trackClass==nullptr || zoneClass==nullptr)
    return;
  // the editions have different members, so the classes are not bound to structures of the engine
  scripts->register_as_opaque(trackClass);
  scripts->register_as_opaque(zoneClass);
  const auto member = [&](const char* name) { return scripts->find_symbol_by_name(name); };
  const auto number = [](const zenkit::DaedalusSymbol* s, const std::shared_ptr<zenkit::DaedalusInstance>& i) {
    return s!=nullptr ? s->get_int(0,i.get()) : 0;
    };
  const auto* file     = member("MUSICTRACK.FILENAME");
  const auto* loopFrom = member(menuFiles.size()==1 ? "MUSICTRACK.LOOPOFFSETDURATION" : "MUSICTRACK.LOOPSTARTINGPOSITION");
  const auto* fadeOut  = member("MUSICTRACK.FADEOUTSLIDEDURATION");
  const auto* fadeIn   = member("MUSICTRACK.FADEINSLIDEDURATION");
  if(file==nullptr)
    return;
  scripts->enumerate_instances_by_class_name("MUSICTRACK",[&](zenkit::DaedalusSymbol& sym) {
    auto       t    = scripts->init_opaque_instance(&sym);
    const auto name = file->get_string(0,t.get());
    if(name.empty())
      return;
    RecordedTrack track;
    track.theme.file = path(name);
    track.theme.vol = 1.f;
    track.theme.loop = 1;
    track.loopStart = std::max(number(loopFrom,t),0);
    track.fadeOut = std::max(number(fadeOut,t),0);
    track.fadeIn = std::max(number(fadeIn,t),0);
    recordedIds[sym.index()] = track.theme.file;
    recorded[track.theme.file] = std::move(track);
    });
  const char* members[] = {"MUSICZONE.DAY","MUSICZONE.NIGHT","MUSICZONE.DAYFIGHT","MUSICZONE.NIGHTFIGHT"};
  const char* suffix[]  = {"_DAY_STD","_NGT_STD","_DAY_FGT","_NGT_FGT"};
  scripts->enumerate_instances_by_class_name("MUSICZONE",[&](zenkit::DaedalusSymbol& sym) {
    auto z = scripts->init_opaque_instance(&sym);
    for(size_t i=0; i<4; ++i)
      if(const auto* track = recordedTrack(uint32_t(number(member(members[i]),z))))
        recordedThemes[sym.name()+suffix[i]] = track->theme;
    });
  if(menuFiles.size()==1) {
    RecordedTrack menu;
    menu.theme.file = path(menuFiles[0]);
    menu.theme.vol = 1.f;
    menu.theme.loop = 1;
    menu.fadeIn = 1000;
    menu.fadeOut = 2000;
    recordedThemes["SYS_MENU"] = menu.theme;
    recorded[menu.theme.file] = std::move(menu);
    } else {
    // the first one plays once, then the second one again and again, as their instances say. The names of their zones are
    // only for the menu: MENU.DAT would begin them again when it is opened in the game
    for(auto& i:menuFiles) {
      auto& t = recorded[path(i)];
      t.theme.file = path(i);
      t.theme.vol  = 1.f;
      std::erase_if(recordedThemes,[&](const auto& z) { return z.second.file==t.theme.file; });
      }
    recorded[path(menuFiles[0])].next = path(menuFiles[1]);
    recordedThemes["SYS_MENU"] = recorded[path(menuFiles[0])].theme;
    }
  Log::i("CoM music: ",recorded.size()," ",ext," tracks, ",recordedThemes.size()," zone/menu themes");
  }
