#include "gamesession.h"
#include "savegameheader.h"
#include "savesymbols.h"

#include <Tempest/Log>
#include <Tempest/MemReader>
#include <Tempest/MemWriter>
#include <cctype>

#include "utils/string_frm.h"
#include "worldstatestorage.h"
#include "world/objects/npc.h"
#include "world/world.h"
#include "sound/soundfx.h"
#include "serialize.h"
#include "camera.h"
#include "modsave.h"
#include "scripting/modhost.h"
#include "gothic.h"
#include "utils/frameclock.h"
#include "scripting/engineplace.h"
#include "scripting/gameapi.h"

// oCGame::CallScriptInit of the original: the scripts STARTUP_ and INIT_ of a world
static Scripting::Place callScriptInitPlace("oCGame::CallScriptInit","");
// The hero leaves this world for another one (its file, the point of his arrival): everything is still there
static Scripting::Place changeLevelPlace("oCGame::ChangeLevel","text,text");
// The hero is in another world and its scripts of the enter have run (oCGame::EnterWorld): the point of his arrival when the world did not have it
// before them, otherwise nothing. A mod may give another point to the original
static Scripting::Place enterWorldPlace("oCGame::EnterWorld","text");
// oCGame::CallScriptStartup: the scripts STARTUP_ of a world, the first time only
static Scripting::Place callScriptStartupPlace("oCGame::CallScriptStartup","");

using namespace Tempest;

// rate 14.5 to 1
const uint64_t GameSession::multTime=14500;
const uint64_t GameSession::divTime =1000;

void GameSession::HeroStorage::save(Npc& npc) {
  storage.clear();
  Tempest::MemWriter wr{storage};
  Serialize          sr{wr};
  sr.setEntry("hero");

  npc.save(sr,0,"/npc/");
  }

void GameSession::HeroStorage::putToWorld(World& owner, std::string_view wayPoint) const {
  if(storage.size()==0)
    return;
  Tempest::MemReader rd{storage};
  Serialize          sr{rd};
  sr.setEntry("hero");

  if(auto pl = owner.player()) {
    pl->load(sr,0,"/npc/");
    auto pos = owner.findPoint(wayPoint);
    if(pos==nullptr) {
       // freemine.zen
       pos = &owner.startPoint();
      }
    pl->attachToPoint(pos);
    } else {
    auto ptr = std::make_unique<Npc>(owner,-1,wayPoint);
    ptr->load(sr,0,"/npc/");
    owner.insertPlayer(std::move(ptr),wayPoint);
    }

  if(auto pl = owner.player()) {
    if(auto pos = pl->currentWayPoint()) {
      pl->setPosition (pos->position() );
      pl->setDirection(pos->direction());
      }
    if(pl->isInAir()) {
      pl->stopAnim("");
      pl->setAnim(Npc::Anim::Idle);
      }
    pl->clearSpeed();
    pl->updateTransform();
    }
  }


GameSession::GameSession(std::string file) {
  ModSave::inst().clear(false);
  cam.reset(new Camera());

  Gothic::inst().setLoadingProgress(0);
  setupSettings();
  setTime(gtime(8,0));

  vm.reset(new GameScript(*this));
  initPerceptions();

  setWorld(std::unique_ptr<World>(new World(*this,std::move(file),true,[&](int v){
    Gothic::inst().setLoadingProgress(int(v*0.55));
    })));

  vm->initDialogs();
  Gothic::inst().setLoadingProgress(70);

  const bool testMode=false;

  std::string_view hero = testMode ? "PC_ROCKEFELLER" : Gothic::inst().defaultPlayer();
  //std::string_view hero = "PC_ROCKEFELLER";
  //std::string_view hero = "PC_HERO";
  //std::string_view hero = "FireGolem";
  //std::string_view hero = "Dragon_Undead";
  //std::string_view hero = "Wolf";
  //std::string_view hero = "Sheep";
  //std::string_view hero = "Giant_Bug";
  //std::string_view hero = "OrcWarrior_Rest";
  //std::string_view hero = "Snapper";
  //std::string_view hero = "Lurker";
  //std::string_view hero = "Scavenger";
  //std::string_view hero = "StoneGolem";
  //std::string_view hero = "Waran";
  //std::string_view hero = "FireWaran";
  //std::string_view hero = "Bloodfly";
  //std::string_view hero = "Gobbo_Skeleton";
  //std::string_view hero = "Swampshark";
  if(!Gothic::inst().isBenchmarkMode())
    wrld->createPlayer(hero);
  wrld->postInit();

  if(!testMode)
    initScripts(true);
  wrld->triggerOnStart(true);
  cam->reset(wrld->player());
  Gothic::inst().setLoadingProgress(96);
  ticks = 1;
  // wrld->setDayTime(8,0);
  }

GameSession::GameSession(Serialize &fin) {
  ModSave::inst().clear(true);
  Gothic::inst().setLoadingProgress(0);
  setupSettings();

  SaveGameHeader hdr;
  fin.setStage("header");
  fin.requireEntry("header");
  fin.read(hdr);
  fin.setGlobalVersion(hdr.version);
  Log::i("Loading the save-game: version ",hdr.version," (this program writes ",uint32_t(Serialize::Version::Current),"), world ",hdr.world,
         ", game ",int(hdr.isGothic2));
  if(hdr.version<Serialize::Version::MinVersion)
    throw SaveGameError("the save-game is too old: version "+std::to_string(hdr.version)+", the oldest supported is "+
                        std::to_string(uint32_t(Serialize::Version::MinVersion)));
  if(hdr.version>Serialize::Version::Current)
    throw SaveGameError("the save-game is made by a newer version of the program: version "+std::to_string(hdr.version)+
                        ", this program reads up to "+std::to_string(uint32_t(Serialize::Version::Current)));

  {
  uint16_t wssSize=0;
  fin.read(wssSize);
  visitedWorlds.resize(wssSize);
  for(size_t i=0; i<wssSize; ++i)
    fin.read(visitedWorlds[i].name);
  for(size_t i=0; i<wssSize; ++i) {
    fin.setStage("visited world "+visitedWorlds[i].name);
    visitedWorlds[i].load(fin);
    }
  }

  std::string    wname;
  fin.setStage("game/session");
  fin.requireEntry("game/session");
  fin.read(ticks,wrldTime,wrldTimePart,wname);
  playTimeOffset = hdr.playTime>ticks ? hdr.playTime-ticks : 0;

  cam.reset(new Camera());
  vm.reset(new GameScript(*this));
  vm->initDialogs();
  fin.setSymbolMap(SaveSymbols::build(fin,vm->getVm()));
  for(auto& i:visitedWorlds)
    i.symMap = SaveSymbols::compose(i.symMap,fin.symbolMap());

  if(true) {
    setWorld(std::unique_ptr<World>(new World(*this,wname,false,[&](int v){
      Gothic::inst().setLoadingProgress(int(v*0.55));
      })));
    fin.setStage("world "+wname);
    wrld->load(fin);
    }

  Gothic::inst().setLoadingProgress(70);

  fin.setStage("game/perc");
  if(fin.setEntry("game/perc"))
    vm->loadPerc(fin); else
    initPerceptions();

  fin.setStage("game/quests");
  fin.requireEntry("game/quests");
  vm->loadQuests(fin);
  if(fin.setEntry("game/questmarks"))
    vm->loadQuestMarks(fin);
  if(fin.setEntry("game/mods"))
    ModSave::inst().load(fin);

  fin.setStage("game/daedalus");
  fin.requireEntry("game/daedalus");
  vm->loadVar(fin);

  if(auto hero = wrld->player())
    vm->setInstanceNPC("HERO",*hero);

  if(vm->hasDma()) {
    // Ikarus and LeGo start again in a new process: the original engine calls the init functions of the scripts after
    // the loading of a savegame, and LeGo reads its handles from the file that it has put into the savegame
    initPerceptions(); // InitPerceptions of such mods starts Ikarus, which a loaded savegame skips in OpenGothic
    fin.setStage("game/dma");
    vm->dmaLoad(fin);
    initScripts(false,true);
    }

  fin.setStage("game/camera");
  fin.requireEntry("game/camera");
  cam->load(fin,wrld->player());
  Gothic::inst().setLoadingProgress(96);
  }

GameSession::~GameSession() {
  Scripting::game::settingUp(wrld.get(),false);
  }

void GameSession::save(Serialize &fout, std::string_view name, const Pixmap& screen) {
  // LeGo's archive callback and CoM's torch check may update script globals.
  // Run them before taking either the world or the Daedalus snapshot.
  vm->dmaBeforeSave();
  SaveGameHeader hdr;
  hdr.version   = Serialize::Version::Current;
  hdr.name      = name;
  hdr.world     = vm->dmaSaveWorldName(wrld->name());
  {
  time_t now = std::time(nullptr);
  tm*    tp  = std::localtime(&now);
  hdr.pcTime = *tp;
  }
  hdr.wrldTime  = wrldTime;
  hdr.playTime  = playTime();
  hdr.isGothic2 = Gothic::inst().version().game;

  fout.setEntry("header");
  fout.write(hdr);
  {
  uint16_t wssSize = uint16_t(visitedWorlds.size());
  fout.write(wssSize);
  for(auto& i:visitedWorlds)
    fout.write(i.name);
  }

  // what the list of the saves shows (older saves do not have it)
  {
  std::string topic;
  if(vm!=nullptr)
    topic = std::string(vm->questLog().lastUpdated());
  const int32_t chapter = vm!=nullptr ? int32_t(vm->chapter()) : 0;
  const Npc*    hero    = player();
  const int32_t level   = hero!=nullptr ? hero->level() : 0;
  fout.setEntry("info");
  fout.write(uint32_t(1),chapter,level,topic);
  }

  fout.setEntry("preview.jpg");
  fout.write(std::tie(screen,"jpg"));

  fout.setEntry("game/session");
  fout.write(ticks,wrldTime,wrldTimePart,wrld->name());

  fout.setEntry("game/camera");
  cam->save(fout);
  Gothic::inst().setLoadingProgress(5);

  for(auto& i:visitedWorlds) {
    fout.setEntry("worlds/",i.name);
    i.save(fout);
    }
  Gothic::inst().setLoadingProgress(25);

  wrld->save(fout);
  Gothic::inst().setLoadingProgress(60);

  fout.setEntry("game/perc");
  vm->savePerc(fout);

  fout.setEntry("game/quests");
  vm->saveQuests(fout);

  // what the mods keep, and the topics of the journal that the player has not read: older versions do not look at these files
  fout.setEntry("game/questmarks");
  vm->saveQuestMarks(fout);
  fout.setEntry("game/mods");
  ModSave::inst().save(fout);
  ModSave::inst().touch();

  fout.setEntry("game/daedalus");
  vm->saveVar(fout);
  SaveSymbols::write(fout,vm->getVm());
  vm->dmaSave(fout);
  Gothic::inst().setLoadingProgress(80);
  }

void GameSession::setupSettings() {
  const float soundVolume = Gothic::settingsSoundVolume();
  sound.setGlobalVolume(soundVolume);
  }

void GameSession::setWorld(std::unique_ptr<World> &&w) {
  if(wrld) {
    if(!isWorldKnown(wrld->name()))
      visitedWorlds.emplace_back(*wrld);
    }
  wrld = std::move(w);
  Scripting::game::settingUp(wrld.get());
  }

std::unique_ptr<World> GameSession::clearWorld() {
  if(wrld) {
    if(!isWorldKnown(wrld->name())) {
      visitedWorlds.emplace_back(*wrld);
      }
    }
  Scripting::game::settingUp(wrld.get(),false);
  return std::move(wrld);
  }

void GameSession::changeWorld(std::string_view world, std::string_view wayPoint) {
  chWorld.zen = world;
  chWorld.wp  = wayPoint;
  }

void GameSession::exitSession() {
  exitSessionFlg=true;
  }

const VersionInfo& GameSession::version() const {
  return Gothic::inst().version();
  }

WorldView *GameSession::view() const {
  if(wrld)
    return wrld->view();
  return nullptr;
  }

Tempest::SoundEffect GameSession::loadSound(const Tempest::Sound &raw) {
  try {
    return sound.load(raw);
    }
  catch(std::bad_alloc&) {
    Tempest::Log::d("Exceeding OpenAL source limit");
    return Tempest::SoundEffect();
    }
  }

Tempest::SoundEffect GameSession::loadSound(const SoundFx &fx, bool& looped) {
  try {
    return fx.load(sound,looped);
    }
  catch(std::bad_alloc&) {
    Tempest::Log::d("Exceeding OpenAL source limit");
    return Tempest::SoundEffect();
    }
  }

Npc* GameSession::player() {
  if(wrld)
    return wrld->player();
  return nullptr;
  }

void GameSession::updateListenerPos(const Camera::ListenerPos& lpos) {
  sound.setListenerPosition (lpos.pos);
  sound.setListenerDirection(lpos.front, lpos.up);
  }

void GameSession::setTime(gtime t) {
  wrldTime = t;
  }

void GameSession::tick(uint64_t dt) {
  wrld->scaleTime(dt);

  // apply ztime multiplyer
  dt = dt*timeMul + timeMulFract;
  timeMulFract = dt%1000;
  dt /= 1000;

  ticks+=dt;

  // Chronicles of Myrtana 2.0: the clock of the world stands in a scene with a camera
  if(vm->dmaCanProgressTime()) {
    // a mod may set the length of an hour (zMiscUtils)
    const float hour = Scripting::ModHost::inst().gameRules().hourSeconds;
    uint64_t add = dt*(hour>0.f ? uint64_t(3600.f*1000.f/hour) : multTime) + wrldTimePart;
    wrldTimePart = add%divTime;
    wrldTime.addMilis(add/divTime);
    }

  {
  FrameClock::Scope part(FrameClock::Ikarus);
  vm->tick(dt);
  }
  wrld->tick(dt);
  // std::this_thread::sleep_for(std::chrono::milliseconds(60));

  if(exitSessionFlg) {
    exitSessionFlg = false;
    // the menus (the dialog, the inventory) forget the characters first, while the world is still there: the end of the
    // credits of CoM (ExitSession) came during an open dialog and the dialog menu painted a character of the freed world
    Gothic::inst().onSessionEnding();
    Gothic::inst().clearGame();
    Gothic::inst().onSessionExit();
    return;
    }

  if(!chWorld.zen.empty()) {
    for(auto& c:chWorld.zen)
      c = char(std::tolower(c));
    size_t beg = chWorld.zen.rfind('\\');
    size_t end = chWorld.zen.rfind('.');

    std::string wname;
    if(beg!=std::string::npos && end!=std::string::npos)
      wname = chWorld.zen.substr(beg+1,end-beg-1);
    else if(end!=std::string::npos)
      wname = chWorld.zen.substr(0,end); else
      wname = chWorld.zen;

    const char *w = (beg!=std::string::npos) ? (chWorld.zen.c_str()+beg+1) : chWorld.zen.c_str();

    if(Resources::hasFile(w)) {
      if(changeLevelPlace.isWrapped())
        changeLevelPlace(nullptr,{chWorld.zen,chWorld.wp},[] { return 0; });
      string_frm name("LOADING_",wname,".TGA"); // format load-screen name, like "LOADING_OLDWORLD.TGA"
      const std::string banner = Gothic::loadingBannerName(vm.get(),name,chWorld.zen,false);

      Gothic::inst().startLoad(banner,[this](std::unique_ptr<GameSession>&& game){
        auto ret = implChangeWorld(std::move(game),chWorld.zen,chWorld.wp);
        chWorld.zen.clear();
        return ret;
        });
      }
    }
  }

void GameSession::setTimeMultiplyer(float t) {
  timeMul = uint64_t(t*1000);
  }

auto GameSession::implChangeWorld(std::unique_ptr<GameSession>&& game,
                                  std::string_view world, std::string_view wayPoint) -> std::unique_ptr<GameSession> {
  size_t           cut = world.rfind('\\');
  std::string_view w   = world;
  if(cut!=std::string::npos)
    w = world.substr(cut+1);

  if(!Resources::hasFile(w)) {
    Log::i("World not found[",world,"]");
    return std::move(game);
    }

  HeroStorage hdata;
  if(auto hero = wrld->player())
    hdata.save(*hero);
  vm->dmaChangeLevel(true);
  clearWorld();

  vm->resetVarPointers();

  const WorldStateStorage& wss = findStorage(w);
  // Update world name for non-empty wss in case we have a mixed-case world name - otherwise wss is empty for already visited world
  if(!wss.isEmpty())
    w = wss.name;

  auto loadProgress = [](int v) {
    Gothic::inst().setLoadingProgress(v);
    };

  initPerceptions();
  std::unique_ptr<World> ret = std::unique_ptr<World>(new World(*this,w,wss.isEmpty(),loadProgress));
  setWorld(std::move(ret));

  if(!wss.isEmpty()) {
    Tempest::MemReader rd {wss.storage.data(),wss.storage.size()};
    Serialize          fin{rd};
    fin.setSymbolMap(wss.symMap);
    wrld->load(fin);
    }

  const bool arrives = wayPoint.empty() || wrld->findPoint(wayPoint,false)!=nullptr;
  if(1) {
    // put hero to world
    hdata.putToWorld(*game->wrld,wayPoint);
    }
  if(auto hero = wrld->player())
    vm->setInstanceNPC("HERO",*hero);

  initScripts(wss.isEmpty());
  wrld->triggerOnStart(wss.isEmpty());
  vm->dmaChangeLevel(false);
  if(auto* hero = wrld->player(); hero!=nullptr && enterWorldPlace.isWrapped())
    enterWorldPlace(*hero,{arrives ? std::string() : std::string(wayPoint)},[&](const std::vector<Scripting::Place::Arg>& args) {
      const auto  name  = Scripting::Place::textOf(args,0,"");
      const auto* point = name.empty() ? nullptr : wrld->findPoint(name,false);
      if(point==nullptr)
        return 0;
      hero->setPosition (point->position());
      hero->setDirection(point->direction());
      hero->updateTransform();
      return 1;
      });

  for(auto& i:visitedWorlds)
    if(i.compareName(wrld->name())){
      i = std::move(visitedWorlds.back());
      visitedWorlds.pop_back();
      break;
      }

  cam->reset(wrld->player());
  Log::i("Done loading world[",world,"]");
  return std::move(game);
  }

const WorldStateStorage& GameSession::findStorage(std::string_view name) {
  for(auto& i:visitedWorlds)
    if(i.compareName(name))
      return i;
  static WorldStateStorage wss;
  return wss;
  }

void GameSession::updateAnimation(uint64_t dt) {
  if(wrld)
    wrld->updateAnimation(dt);
  }

std::vector<GameScript::DlgChoice> GameSession::updateDialog(const GameScript::DlgChoice &dlg, Npc& player, Npc& npc) {
  return vm->updateDialog(dlg,player,npc);
  }

void GameSession::dialogExec(const GameScript::DlgChoice &dlg, Npc& player, Npc& npc) {
  return vm->exec(dlg,player,npc);
  }

std::string_view GameSession::messageFromSvm(std::string_view id, int voice) const {
  if(!wrld)
    return "";
  return vm->messageFromSvm(id,voice);
  }

std::string_view GameSession::messageByName(std::string_view id) const {
  if(!wrld)
    return "";
  return vm->messageByName(id);
  }

uint32_t GameSession::messageTime(std::string_view id) const {
  if(!wrld)
    return 0;
  return vm->messageTime(id);
  }

AiOuputPipe *GameSession::openDlgOuput(Npc &player, Npc &npc) {
  AiOuputPipe* ret=nullptr;
  Gothic::inst().openDialogPipe(player, npc, ret);
  return ret;
  }

bool GameSession::isNpcInDialog(const Npc& npc) const {
  return Gothic::inst().isNpcInDialog(npc);
  }

bool GameSession::isInDialog() const {
  return Gothic::inst().isInDialog();
  }

bool GameSession::isWorldKnown(std::string_view name) const {
  for(auto& i:visitedWorlds)
    if(i.name==name)
      return true;
  return false;
  }

void GameSession::initPerceptions() {
  // NOTE: world is null at this point and most scrip-api will be prone to crash
  if(vm->hasSymbolName("initPerceptions"))
    vm->getVm().call_function("initPerceptions");
  }

void GameSession::initScripts(bool firstTime, bool afterLoad) {
  callScriptInitPlace(nullptr,{},[&] { implInitScripts(firstTime,afterLoad); return 0; });
  }

void GameSession::implInitScripts(bool firstTime, bool afterLoad) {
  auto wname = wrld->name();
  auto dot   = wname.rfind('.');
  auto name  = (dot==std::string::npos ? wname : wname.substr(0,dot));

  if(firstTime) {
    callScriptStartupPlace(nullptr,{},[&] {
      if(vm->hasSymbolName("startup_global"))
        vm->getVm().call_function("startup_global");

      string_frm startup("startup_", name);
      if(vm->hasSymbolName(startup))
        vm->getVm().call_function(startup);
      return 0;
      });
    }

  if(vm->hasSymbolName("init_global"))
    vm->getVm().call_function("init_global");

  string_frm init("init_",name);
  if(vm->hasSymbolName(init))
    vm->getVm().call_function(init);

  if(!afterLoad)
    wrld->resetPositionToTA(); else
    vm->dmaGameLoaded();
  }
