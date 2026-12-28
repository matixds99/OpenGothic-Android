#include "inventorymenu.h"
#include "ui/cursorshape.h"

#include <Tempest/Application>
#include <Tempest/Painter>
#include <Tempest/SoundEffect>

#include "utils/string_frm.h"
#include "world/objects/npc.h"
#include "world/objects/interactive.h"
#include "world/objects/item.h"
#include "world/world.h"
#include "utils/gthfont.h"
#include "utils/keycodec.h"
#include "gothic.h"
#include "resources.h"
#include "scripting/engineplace.h"
#include "scripting/gameapi.h"
#include "scripting/modutil.h"

// a container opens for the player (oCMobContainer::Open of the original): the hooks of the plugins are told, the game opens it
static Scripting::Place containerOpenPlace("oCMobContainer::Open",Interactive::MOB_ARGS);

using namespace Tempest;

static Scripting::Place descriptionPlace("oCItem::GetDescription","item");
static Scripting::Place equipPlace("oCNpc::Equip","item");   // the player puts an item on or takes it off in the inventory

// CoM's TXT_INV_CAT/INV_CAT_GROUPS order differs from the UI enum at magic/artifacts.
static const InventoryMenu::Category CategoryOrder[InventoryMenu::CatCount] = {
  InventoryMenu::CatAll,     InventoryMenu::CatWeapons, InventoryMenu::CatArmor,     InventoryMenu::CatMagic,
  InventoryMenu::CatJewelry, InventoryMenu::CatFood,    InventoryMenu::CatPotion,    InventoryMenu::CatDocuments,
  InventoryMenu::CatMisc
  };

namespace {
/// the difference of a row, `worse`: a larger number is not better (what the weapon asks for)
struct Delta { int32_t value = 0; bool worse = false; };

Delta compareRow(const Item& it, const Item* worn, size_t row) {
  Delta d;
  if(worn==nullptr || row+1==Item::MAX_UI_ROWS)          // the last row is the price
    return d;
  const auto label = it.uiText(row);
  if(label.empty())
    return d;
  for(size_t i=0; i+1<Item::MAX_UI_ROWS; ++i) {
    if(worn->uiText(i)!=label)
      continue;
    d.value = it.uiValue(row)-worn->uiValue(i);
    for(auto c:it.handle().cond_value)
      if(c>0 && c==it.uiValue(row) && c!=it.handle().damage_total)
        d.worse = true;
    break;
    }
  return d;
  }

Color deltaColor(const Delta& d) {
  return (d.value>0)!=d.worse ? Color(0.45f,1.f,0.45f,1.f) : Color(1.f,0.45f,0.35f,1.f);
  }

std::string deltaText(const Delta& d) {
  return std::string(d.value>0 ? " (+" : " (")+std::to_string(d.value)+")";
  }
}

struct InventoryMenu::Page {
  Page()=default;
  Page(const Page&)=delete;
  virtual ~Page()=default;

  Category category = CatAll;
  uint32_t scriptMask = 0;
  // a mod has categories of its own: the place of the tab, and the text of the search
  bool             mod  = false;
  int              tab  = 0;
  std::string_view text;

  bool matches(const Item& item) const {
    if(mod)
      return Scripting::game::inventoryMatches(item,tab,text);
    if(category==CatAll)
      return true;

    const uint32_t flags   = uint32_t(item.mainFlag());
    if(scriptMask!=0)
      return (flags & scriptMask)!=0;
    const bool     weapons = (flags & (ITM_CAT_NF | ITM_CAT_FF | ITM_CAT_MUN))!=0;
    const bool     armor   = item.isArmor();
    const bool     jewelry = item.isRing() || (uint32_t(item.itemFlag()) & ITM_AMULET)!=0;
    const bool     magic   = item.isSpellOrRune();
    const bool     food    = (flags & ITM_CAT_FOOD)!=0;
    const bool     potion  = (flags & ITM_CAT_POTION)!=0;
    const bool     docs    = (flags & ITM_CAT_DOCS)!=0;
    switch(category) {
      case CatWeapons:   return weapons;
      case CatArmor:     return armor;
      case CatJewelry:   return jewelry;
      case CatMagic:     return magic;
      case CatFood:      return food;
      case CatPotion:    return potion;
      case CatDocuments: return docs;
      case CatMisc:      return !weapons && !armor && !jewelry && !magic && !food && !potion && !docs;
      default:           return true;
      }
    }

  /// Iterators below skip items that do not belong to the current category
  Inventory::Iterator first() const {
    auto it = iterator();
    while(it.isValid() && !matches(*it))
      ++it;
    return it;
    }

  void next(Inventory::Iterator& it) const {
    if(it.isValid())
      ++it;
    while(it.isValid() && !matches(*it))
      ++it;
    }

  size_t size() const {
    if(is(nullptr))
      return 0;
    size_t ret = 0;
    for(auto it = first(); it.isValid(); next(it))
      ret++;
    return ret;
    }

  Inventory::Iterator get(size_t id) const {
    auto it = first();
    for(size_t i=0; i<id && it.isValid(); ++i)
      next(it);
    return it;
    }

  virtual bool                is(const Inventory* i) const { return i==nullptr; }
  virtual Inventory::Iterator iterator() const { throw std::runtime_error("index out of range");  }
  };

struct InventoryMenu::InvPage : InventoryMenu::Page {
  InvPage(const Inventory& i):inv(i){}

  bool                is(const Inventory* i) const override { return &inv==i; }
  Inventory::Iterator iterator() const override {
    return inv.iterator(Inventory::T_Inventory);
    }

  const Inventory& inv;
  };

struct InventoryMenu::TradePage : InventoryMenu::Page {
  TradePage(const Inventory& i):inv(i){}

  bool                is(const Inventory* i) const override { return &inv==i; }
  Inventory::Iterator iterator() const override {
    return inv.iterator(Inventory::T_Trade);
    }

  const Inventory& inv;
  };

struct InventoryMenu::RansackPage : InventoryMenu::Page {
  RansackPage(const Inventory& i):inv(i){}

  bool                is(const Inventory* i) const override { return &inv==i; }
  Inventory::Iterator iterator() const override {
    return inv.iterator(Inventory::T_Ransack);
    }

  const Inventory& inv;
  };

InventoryMenu::InventoryMenu(const KeyCodec& key)
  :keycodec(key) {
  slot = Resources::loadTexture("INV_SLOT.TGA");
  selT = Resources::loadTexture("INV_SLOT_HIGHLIGHTED.TGA");
  selU = Resources::loadTexture("INV_SLOT_EQUIPPED.TGA");
  tex  = Resources::loadTexture("INV_BACK.TGA"); // INV_TITEL.TGA


  int invMaxColumns = Gothic::settingsGetI("GAME","invMaxColumns");
  if(invMaxColumns>0)
    columsCount = size_t(invMaxColumns); else
    columsCount = 5;

  setFocusPolicy(NoFocus);
  setCursorShape(HiddenCursor);
  takeTimer.timeout.bind(this,&InventoryMenu::onTakeStuff);
  }

InventoryMenu::~InventoryMenu() {
  }

void InventoryMenu::close() {
  infoItem.reset();
  if(state!=State::Closed) {
    if(state==State::Trade) {
      Gothic::inst().emitGlobalSound("TRADE_CLOSE");
      if(auto* pl = Gothic::inst().player())
        pl->world().script().dmaTrade(*pl,nullptr);
      } else {
      Gothic::inst().emitGlobalSound("INV_CLOSE");
      }
    }
  renderer.reset(true);
  takeTimer.stop();
  state  = State::Closed;
  typing = false;
  search.clear();
  searchKey.clear();
  Scripting::game::inventoryClosed();
  }

void InventoryMenu::open(Npc &pl) {
  infoItem.reset();
  if(pl.isDown() || pl.isMonster() || pl.isInAir() || pl.isSlide() || (pl.interactive()!=nullptr))
    return;
  if(pl.bodyStateMasked()==BS_UNCONSCIOUS || pl.bodyStateMasked()==BS_LIE)
    return;
  if(pl.weaponState()!=WeaponState::NoWeapon) {
    pl.stopAnim("");
    pl.closeWeapon(false);
    }
  state  = State::Equip;
  player = &pl;
  trader = nullptr;
  chest  = nullptr;
  page   = 0;
  pagePl .reset(new InvPage  (pl.inventory()));
  pageOth.reset();
  syncScriptCategory(false);
  applyModCategory(false);
  adjustScroll();
  update();

  Gothic::inst().emitGlobalSound("INV_OPEN");
  //Gothic::inst().emitGlobalSound("INV_CHANGE");
  pl.world().script().dmaInventoryOpen(pl);
  }

void InventoryMenu::trade(Npc &pl, Npc &tr) {
  infoItem.reset();
  if(pl.isDown())
    return;
  state  = State::Trade;
  player = &pl;
  trader = &tr;
  chest  = nullptr;
  page   = 0;
  pagePl .reset(new InvPage  (pl.inventory()));
  pageOth.reset(new TradePage(tr.inventory()));
  syncScriptCategory(true);
  applyModCategory(true);
  adjustScroll();
  update();
  Gothic::inst().emitGlobalSound("TRADE_OPEN");
  pl.world().script().dmaTrade(pl,&tr);
  }

bool InventoryMenu::ransack(Npc &pl, Npc &tr) {
  infoItem.reset();
  if(pl.isDown())
    return false;
  auto it = tr.inventory().iterator(Inventory::T_Ransack);
  if(!it.isValid())
    return false;
  state  = State::Ransack;
  player = &pl;
  trader = &tr;
  chest  = nullptr;
  page   = 0;
  pagePl .reset(new InvPage    (pl.inventory()));
  pageOth.reset(new RansackPage(tr.inventory()));
  syncScriptCategory(true);
  applyModCategory(true);
  adjustScroll();
  update();
  Gothic::inst().emitGlobalSound("INV_OPEN");
  return true;
  }

void InventoryMenu::open(Npc &pl, Interactive &ch) {
  infoItem.reset();
  if(pl.isDown())
    return;
  const bool needToPicklock = ch.needToLockpick(pl);
  if(!pl.setInteraction(&ch))
    return;

  if(needToPicklock && !ch.isCracked()) {
    state = State::LockPicking;
    } else {
    state = State::Chest;
    containerOpenPlace(pl,ch.placeArgs(),[] { return 0; });
    }

  player = &pl;
  trader = nullptr;
  chest  = &ch;
  page   = 0;
  pagePl .reset(new InvPage(pl.inventory()));
  pageOth.reset(new InvPage(ch.inventory()));
  syncScriptCategory(true);
  applyModCategory(true);
  adjustScroll();
  update();
  }

InventoryMenu::State InventoryMenu::isOpen() const {
  return state;
  }

bool InventoryMenu::isActive() const {
  return state!=State::Closed;
  }

void InventoryMenu::onWorldChanged() {
  close();
  player = nullptr;
  trader = nullptr;
  chest  = nullptr;
  }

void InventoryMenu::tick(uint64_t /*dt*/) {
  if(state!=State::Closed && state!=State::LockPicking) {
    syncScriptCategory(false);
    // a mod was started, stopped or set up in another way while the inventory is open
    if(pagePl!=nullptr && (pagePl->mod!=modActive() || (pagePl->mod && pagePl->tab>=tabsCount())))
      applyModCategory(false);
    auto& host = Scripting::ModHost::inst();
    if(host.searchAsked) {
      host.searchAsked = false;
      if(hasSearch()) {
        typing = false;
        setSearch("");
        } else {
        typing = modActive();
        }
      }
    if(modActive())
      Scripting::game::inventorySelect(selectedItem());
    }
  if(player!=nullptr && (player->isDown() || player->bodyStateMasked()==BS_UNCONSCIOUS)) {
    close();
    return;
    }

  if(state==State::LockPicking) {
    if(chest->isCracked()) {
      state = State::Chest;
      return;
      }
    }

  if(state==State::Ransack) {
    if(trader==nullptr){
      close();
      return;
      }

    if(!trader->isDown()) {
      close();
      return;
      }

    auto it = trader->inventory().iterator(Inventory::T_Ransack);
    if(!it.isValid())
      close();
    }

  if(state==State::Closed) {
    if(player!=nullptr){
      if(!player->setInteraction(nullptr))
         return;
      player = nullptr;
      chest  = nullptr;
      }

    page = 0;
    renderer.reset();
    pagePl .reset();
    pageOth.reset();
    update();
    }
  }

void InventoryMenu::processMove(KeyEvent& e) {
  auto key = keycodec.tr(e);
  if(key==KeyCodec::Forward)
    moveUp();
  else if(key==KeyCodec::Back)
    moveDown();
  else if(key==KeyCodec::Left || key==KeyCodec::RotateL)
    moveLeft(true);
  else if(key==KeyCodec::Right || key==KeyCodec::RotateR)
    moveRight(true);
  }

void InventoryMenu::moveLeft(bool usePage) {
  auto& sel = activePageSel();

  if(usePage && sel.sel%columns()==0 && page>0)
    page--;
  else if(sel.sel>0)
    sel.sel--;
  }

void InventoryMenu::moveRight(bool usePage) {
  auto&        pg     = activePage();
  auto&        sel    = activePageSel();
  const size_t pCount = pagesCount();

  if(usePage && ((sel.sel+1u)%columns()==0 || sel.sel+1u==pg.size() || pg.size()==0) && page+1u<pCount)
    page++;
  else if(sel.sel+1<pg.size())
    sel.sel++;
  }

void InventoryMenu::moveUp() {
  auto& sel = activePageSel();

  if(sel.sel>=columns())
    sel.sel -= columns();
  else
    moveLeft(false);
  }

void InventoryMenu::moveDown() {
  auto& pg  = activePage();
  auto& sel = activePageSel();

  if(sel.sel+columns()<pg.size())
    sel.sel += columns();
  else
    moveRight(false);
  }

void InventoryMenu::keyDownEvent(KeyEvent &e) {
  if(state==State::Closed || state==State::LockPicking){
    e.ignore();
    return;
    }

  // A tap of the touch screen is a press that is released at once: it moves one stack of items once. Only a key that is
  // really held (a keyboard, a gamepad) repeats the transfer.
  keyFromTouch = e.code>=0x110000u;
  if(typing && typeKey(e)) {
    update();
    return;
    }

#ifndef OPENGOTHIC_TOUCH_UI
  if(int dir = categoryKeyDir(e)) {
    shiftCategory(dir);
    adjustScroll();
    update();
    return;
    }
  if(catInvKey(e)) {
    adjustScroll();
    update();
    return;
    }
#endif

  processMove(e);

  if(keycodec.tr(e)==KeyCodec::Jump) {
    lootMode = LootMode::Stack;
    startTakeTimer();
    onTakeStuff();
    }
  else if (keycodec.tr(e)==KeyCodec::ActionGeneric || e.key==KeyEvent::K_Return) {
    onItemAction(Item::NSLOT);
    }
  else if((KeyEvent::K_3<=e.key && e.key<=KeyEvent::K_9) || e.key==KeyEvent::K_0) {
    uint8_t slot = 10;
    if((KeyEvent::K_3<=e.key && e.key<=KeyEvent::K_9))
      slot = uint8_t(e.key-KeyEvent::K_0);
    onItemAction(slot);
    }
  else if(e.key==KeyEvent::K_ESCAPE || keycodec.tr(e)==KeyCodec::Inventory){
    close();
    }
  else if(e.key==KeyEvent::K_Space) {
    lootMode = LootMode::Normal;
    startTakeTimer();
    onTakeStuff();
    }
  else if(e.key==KeyEvent::K_Z) {
    lootMode = LootMode::Ten;
    startTakeTimer();
    onTakeStuff();
    }
  else if(e.key==KeyEvent::K_X) {
    lootMode = LootMode::Hundred;
    startTakeTimer();
    onTakeStuff();
    }

  adjustScroll();
  update();
  }

void InventoryMenu::keyRepeatEvent(KeyEvent& e) {
  if(state==State::LockPicking || state==State::Closed)
    return;
  if(typing) {
    typeKey(e);
    update();
    return;
    }
#ifndef OPENGOTHIC_TOUCH_UI
  if(categoryKeyDir(e)!=0)
    return;
#endif
  processMove(e);
  adjustScroll();
  update();
  }

void InventoryMenu::keyUpEvent(KeyEvent&) {
  takeTimer.stop();
  lootMode = LootMode::Normal;
  takeCount = 0;
  }

void InventoryMenu::mouseDownEvent(MouseEvent &e) {
#ifdef OPENGOTHIC_TOUCH_UI
  // Touches are taken by AndroidInput, see mobileTap
  e.ignore();
  return;
#endif
  if(player==nullptr || state==State::Closed) {
    e.ignore();
    return;
    }

  if(state==State::LockPicking)
    return;

  keyFromTouch = false;
  if (e.button==MouseEvent::ButtonLeft)
    onItemAction(Item::NSLOT);
  else if (e.button==MouseEvent::ButtonRight)
    close();

  adjustScroll();
  }

void InventoryMenu::mouseUpEvent(MouseEvent&) {
  takeTimer.stop();
  takeCount=0;
  }

void InventoryMenu::mouseWheelEvent(MouseEvent &e) {
  if(state==State::Closed) {
    e.ignore();
    return;
    }

  if(state==State::LockPicking)
    return;

  scrollDelta += e.delta;
  if(scrollDelta>0) {
    for(int i=0;i<scrollDelta/120;++i)
      moveUp();
    scrollDelta %= 120;
    } else {
    for(int i=0;i<-scrollDelta/120;++i)
      moveDown();
    scrollDelta %= 120;
    }
  adjustScroll();
  }

size_t InventoryMenu::columns() const {
#ifdef OPENGOTHIC_TOUCH_UI
  return size_t(mobileTabs().size.columns);
#else
  return columsCount;
#endif
  }

size_t InventoryMenu::rowsCount() const {
#ifdef OPENGOTHIC_TOUCH_UI
  return size_t(mobileTabs().size.rows);
#else
  int iy=30+34+70;
  return size_t((h()-iy-infoHeight()-20)/slotSize().h);
#endif
  }

void InventoryMenu::paintEvent(PaintEvent &e) {
  if(player==nullptr || state==State::Closed)
    return;
  renderer.reset();

  Painter p(e);
  drawAll(p,*player,DrawPass::Back);
  }

void InventoryMenu::paintNumOverlay(PaintEvent& e) {
  if(player==nullptr || state==State::Closed)
    return;

  Painter p(e);
  drawAll(p,*player,DrawPass::Front);
  }

Size InventoryMenu::slotSize() const {
#ifdef OPENGOTHIC_TOUCH_UI
  const int side = std::max(40,int(touchLayout().side));
  return Size(side,side);
#else
  const float scale = Gothic::interfaceScale(this);
  const float cell  = float(Gothic::options().inventoryCellSize);
  return Size(int(cell*scale),int(cell*scale));
#endif
  }

#ifdef OPENGOTHIC_TOUCH_UI
float InventoryMenu::touchUnit() const {
  return std::min(float(w())/1000.f,float(h())/500.f);
  }

float InventoryMenu::touchTextScale() const {
  return 1.3f*Gothic::interfaceScale(this)*mobileTabs().size.text;
  }

Mobile::InventoryLayout InventoryMenu::touchLayout() const {
  return Mobile::inventoryLayout(float(w()),float(h()),pageOth!=nullptr,Gothic::interfaceScale(this),mobileTabs());
  }
#endif

int InventoryMenu::infoHeight() const {
  const float scale = Gothic::interfaceScale(this);
  return (Item::MAX_UI_ROWS+2)*int(float(Resources::font(scale).pixelSize()))+int(scale*10)/*padding bottom*/;
  }

size_t InventoryMenu::pagesCount() const {
  if(state==State::Chest || state==State::Trade)
    return 2;
  return 1;
  }

const InventoryMenu::Page &InventoryMenu::activePage() {
  if(pageOth!=nullptr)
    return *(page==0 ? pageOth : pagePl);
  if(pagePl)
    return *pagePl;

  static Page n;
  return n;
  }

InventoryMenu::PageLocal &InventoryMenu::activePageSel() {
  if(pageOth!=nullptr)
    return (page==0 ? pageLocal[0] : pageLocal[1]);
  return pageLocal[1];
  }
  
void InventoryMenu::startTakeTimer() {
  if(keyFromTouch) {
    takeTimer.stop();
    return;
    }
  takeTimer.start(200);
  }

void InventoryMenu::onItemAction(uint8_t slotHint) {
  infoItem.reset();
  auto& page = activePage();
  auto& sel  = activePageSel();

  auto it = page.get(sel.sel);
  if(!it.isValid())
    return;

  if(state==State::Equip) {
    const size_t clsId = it->clsId();
    // oCNpc::Equip of the original: the player puts an item on or takes it off
    equipPlace(*player,{const_cast<Item*>(&*it)},[&] {
      if(it.isEquipped() && slotHint==Item::NSLOT) {
        player->unequipItem(clsId);
        } else {
        player->useItem(clsId,slotHint,false);
        auto it2 = page.get(sel.sel);
        if((!it2.isValid() || it2->clsId()!=clsId) && sel.sel>0)
          --sel.sel;
        }
      return 0;
      });
    }
  else if(state==State::Chest || state==State::Trade || state==State::Ransack) {
    lootMode = LootMode::Normal;
    startTakeTimer();
    onTakeStuff();
    }
  }

void InventoryMenu::onTakeStuff() {
  infoItem.reset();
  size_t itemCount = 0;
  auto& page = activePage();
  auto& sel  = activePageSel();
  if(sel.sel >= page.size())
    return;
  auto it = page.get(sel.sel);
  if(lootMode==LootMode::Normal) {
    ++takeCount;
    itemCount = uint32_t(std::pow(10,takeCount / 10));
    if(it.count() <= itemCount) {
      itemCount = uint32_t(it.count());
      takeCount = 0;
      }
    }
  else if(lootMode==LootMode::Stack) {
    itemCount = it.count();
    }
  else if(lootMode==LootMode::Ten) {
    itemCount = 10;
    }
  else if(lootMode==LootMode::Hundred) {
    itemCount = 100;
    }

  if(it.count() < itemCount) {
    itemCount = it.count();
    }

  if(state==State::Chest) {
    if(page.is(&player->inventory())) {
      player->moveItem(it->clsId(),*chest,itemCount);
      } else {
      player->addItem (it->clsId(),*chest,itemCount);
      }
    }
  else if(state==State::Trade) {
    if(page.is(&player->inventory())) {
      player->sellItem(it->clsId(),*trader,itemCount);
      } else {
      player->buyItem (it->clsId(),*trader,itemCount);
      }
    }
  else if(state==State::Ransack) {
    if(page.is(&trader->inventory())) {
      player->addItem(it->clsId(),*trader,itemCount);
      }
    }
  else if(state==State::Equip) {
    player->dropItem(it->clsId(),itemCount);
    }
  adjustScroll();
  }

void InventoryMenu::adjustScroll() {
  adjustScrollRows();
#ifdef OPENGOTHIC_TOUCH_UI
  // the first visible row follows the selection, the list moves to it
  auto&       sel  = activePageSel();
  const float side = float(std::max(1,slotSize().h));
  if(size_t(sel.scrollPx/side)!=sel.scroll)
    sel.scrollPx = float(sel.scroll)*side;
#endif
  }

void InventoryMenu::adjustScrollRows() {
  auto& page = activePage();
  auto& sel  = activePageSel();
  sel.sel = std::min(sel.sel, std::max<size_t>(page.size(),1)-1);
  while(sel.sel<sel.scroll*columns()) {
    if(sel.scroll<=1){
      sel.scroll=0;
      return;
      }
    sel.scroll-=1;
    }

  const size_t hcount=rowsCount();
  while(sel.sel>=(sel.scroll+hcount)*columns()) {
    sel.scroll+=1;
    }
  }

void InventoryMenu::drawAll(Painter &p, Npc &player, DrawPass pass) {
#ifdef OPENGOTHIC_TOUCH_UI
  drawAllTouch(p,player,pass);
  return;
#else
  const int padd    = 43;
  const int iy      = 30+34+70;
  const int headerY = 70;
  const int goldW   = 2*slotSize().w;

  if(state==State::LockPicking)
    return;

  const int wcount = int(columns());
  const int hcount = int(rowsCount());

  if(chest!=nullptr){
    if(pass==DrawPass::Back)
      drawHeader(p,chest->displayName(),padd,headerY);
    drawItems(p,pass,*pageOth,pageLocal[0],padd,iy,wcount,hcount);
    }

  if(trader!=nullptr) {
    if(pass==DrawPass::Back)
      drawHeader(p,trader->displayName(),padd,headerY);
    drawItems(p,pass,*pageOth,pageLocal[0],padd,iy,wcount,hcount);
    }

  if(state!=State::Ransack) {
    if(pass==DrawPass::Back)
      drawGold (p,player,w()-padd-goldW,headerY);
    drawItems(p,pass,*pagePl,pageLocal[1],w()-padd-wcount*slotSize().w,iy,wcount,hcount);
    if(pass==DrawPass::Back)
      drawCategoryTitle(p,w()-padd-goldW,headerY);
    }

  if(pass==DrawPass::Back)
    drawInfo(p);
#endif
  }

void InventoryMenu::drawItems(Painter &p, DrawPass pass,
                              const Page &inv, const PageLocal& sel, int x0, int y, int wcount, int hcount) {
  if(state==State::LockPicking)
    return;

#ifndef OPENGOTHIC_TOUCH_UI
  if(tex!=nullptr && pass==DrawPass::Back) {
    p.setBrush(*tex);
    p.drawRect(x0,y,slotSize().w*wcount,slotSize().h*hcount,
               0,0,tex->w(),tex->h());
    }
#endif

  int rowsToDraw = hcount;
#ifdef OPENGOTHIC_TOUCH_UI
  // the list is moved by pixels: the first row is cut, one more row shows below
  const int firstRow = int(sel.scrollPx)/std::max(1,slotSize().h);
  y -= int(sel.scrollPx)-firstRow*slotSize().h;
  rowsToDraw = hcount+1;
  touchClip  = Tempest::Rect(x0,y+(int(sel.scrollPx)-firstRow*slotSize().h),slotSize().w*wcount,slotSize().h*hcount);
  p.setScissor(touchClip.x,touchClip.y,touchClip.w,touchClip.h);
#else
  const int firstRow = int(sel.scroll);
#endif
  auto   it = inv.first();
  size_t id = 0;
  for(size_t i=0; it.isValid() && i<size_t(firstRow)*size_t(wcount); ++i) {
    inv.next(it);
    ++id;
    }
  for(int i=0;i<rowsToDraw;++i) {
    for(int r=0;r<wcount;++r) {
      const int x = x0 + r*slotSize().w;
      if(pass==DrawPass::Back) {
        if(modActive() && !Scripting::ModHost::inst().inventoryOptions().slot.empty()) {
          drawModSlot(p,Scripting::ModHost::inst().inventoryOptions().slot,x,y);
          } else {
#ifdef OPENGOTHIC_TOUCH_UI
        p.setBrush(Brush(Color(0.01f,0.018f,0.025f,0.90f)));
        p.drawRect(x+1,y+1,slotSize().w-2,slotSize().h-2);
        p.setBrush(Brush(touchSlot));
        p.drawRect(float(x),float(y),float(slotSize().w),float(slotSize().h),0.f,0.f,float(touchSlot.w()),float(touchSlot.h()));
#else
        p.setBrush(*slot);
        p.drawRect(x,y,slotSize().w,slotSize().h,
                   0,0,slot->w(),slot->h());
#endif
          }
        }
      if(it.isValid()) {
        drawSlot(p,pass, it,inv,sel, x,y, id);
        inv.next(it);
        ++id;
        }
      }
    y += slotSize().h;
    }
#ifdef OPENGOTHIC_TOUCH_UI
  p.setScissor(0,0,w(),h());
#endif
  }

void InventoryMenu::drawSlot(Painter &p, DrawPass pass, const Inventory::Iterator &it,
                             const Page& page, const PageLocal &sel,
                             int x, int y, size_t id) {
  if(!slot)
    return;

  auto& active = activePage();
#ifdef OPENGOTHIC_TOUCH_UI
  const float scale = touchTextScale();
#else
  const float scale = Gothic::interfaceScale(this);
#endif

  const auto& look  = Scripting::ModHost::inst().inventoryOptions();
  const bool  skin  = modActive() && !look.slot.empty();
  const bool  isSel = id==sel.sel && &page==&active;
  if(pass==DrawPass::Back) {
    const bool worn = it.isEquipped() || isUsedAmmo(*it,page);
    if(skin) {
      if(isSel || worn)
        drawModSlot(p,isSel ? (worn && !look.slotEquippedSelected.empty() ? look.slotEquippedSelected : look.slotSelected) : look.slotEquipped,x,y);
      }
    else if((!it.isValid() && id==0) || isSel) {
#ifdef OPENGOTHIC_TOUCH_UI
      p.setBrush(Brush(touchSelected));
      p.drawRect(float(x),float(y),float(slotSize().w),float(slotSize().h),0.f,0.f,float(touchSelected.w()),float(touchSelected.h()));
#else
      p.setBrush(*selT);
      p.drawRect(x,y,slotSize().w,slotSize().h,
                 0,0,selT->w(),selT->h());
#endif
      }

    if(worn && selU!=nullptr && !skin) {
      p.setBrush(*selU);
      p.drawRect(x,y,slotSize().w,slotSize().h,
                 0,0,selU->w(),selU->h());
      }

    if(Scripting::ModHost::inst().hudOptions().labelBehind)
      drawLabel(p,*it,x,y,id==sel.sel);
    drawIcons(p,*it,page,x,y,true);
    const int dsz = (id==sel.sel ? 5 : 0);
#ifdef OPENGOTHIC_TOUCH_UI
    renderer.drawItem(x-dsz, y-dsz, slotSize().w+2*dsz, slotSize().h+2*dsz, *it, &touchClip);
#else
    renderer.drawItem(x-dsz, y-dsz, slotSize().w+2*dsz, slotSize().h+2*dsz, *it);
#endif
    } else {
    drawIcons(p,*it,page,x,y,false);
    if(!Scripting::ModHost::inst().hudOptions().labelBehind)
      drawLabel(p,*it,x,y,id==sel.sel);
    auto fnt = Resources::font(scale);

    if(it.count()>1) {
      string_frm vint(int(it.count()));
#ifdef OPENGOTHIC_TOUCH_UI
      fnt.fit(vint,slotSize().w-12,slotSize().h/2);
#endif
      auto sz = fnt.textSize(vint);
      fnt.drawText(p,x+slotSize().w-sz.w-10,
                   y+slotSize().h-10,
                   vint);
      }

    if(modActive() && !look.newText.empty() && player!=nullptr && page.is(&player->inventory()) && Scripting::game::inventoryMarked(*it)) {
      auto mark = fnt.tinted(Color(0.45f,1.f,0.45f,1.f));
      mark.fit(look.newText,slotSize().w-12,slotSize().h/4);
      mark.drawText(p,x+6,y+6+mark.pixelSize(),look.newText);
      }

    auto number = it.slot();
    if(player!=nullptr && page.is(&player->inventory()) && number==Item::NSLOT)
      number = player->quickSlotFor(it->clsId());
    if(number!=Item::NSLOT) {
      fnt = Resources::font(Resources::FontType::Red, scale);

      string_frm vint(int(number%10));
      auto sz = fnt.textSize(vint);
      fnt.drawText(p,x+10,
                   y+slotSize().h/2+sz.h/2,
                   vint);
      }
    }
  }

/// the pictures of a mod: a document that was not read, a new item (inventory.icons)
void InventoryMenu::drawIcons(Painter& p, const Item& it, const Page& page, int x, int y, bool behind) {
  const bool own = player!=nullptr && page.is(&player->inventory());
  Scripting::game::inventoryIcons(it,own,behind,[&](const Scripting::InventoryOptions::Icon& i) {
    auto* t = Resources::loadTexture(i.image);
    if(t==nullptr)
      return;
    const float sx = float(slotSize().w)/8192.f, sy = float(slotSize().h)/8192.f;
    p.setBrush(Brush(*t,Color(1.f,1.f,1.f,i.alpha),Painter::Alpha));
    p.drawRect(x+int(float(i.box[0])*sx),y+int(float(i.box[1])*sy),int(float(i.box[2]-i.box[0])*sx),int(float(i.box[3]-i.box[1])*sy),
               0,0,t->w(),t->h());
    p.setBrush(Color(1.0));
    });
  }

/// a sign of the kind of the item in the corner of its slot, a mod chooses it (hud:label)
void InventoryMenu::drawLabel(Painter& p, const Item& it, int x, int y, bool selected) {
  const auto* l = Scripting::game::itemLabel(it);
  if(l==nullptr)
    return;
  auto* t = Resources::loadTexture(l->image);
  if(t==nullptr)
    return;
  // the units of the original: 2000 of 8192 of the slot
  const float side = float(slotSize().w);
  const int   at   = int(side*(selected ? 500.f : 250.f)/8192.f);
  const int   size = int(side*2000.f/8192.f*Scripting::ModHost::inst().hudOptions().labelScale);
  p.setBrush(Brush(*t,Color(float((l->color>>16)&0xFF)/255.f,float((l->color>>8)&0xFF)/255.f,float(l->color&0xFF)/255.f,1.f),Painter::Alpha));
  p.drawRect(x+at,y+at,size,size,0,0,t->w(),t->h());
  p.setBrush(Color(1.0));
  }

/// the arrows or the bolts of the bow that the player carries
bool InventoryMenu::isUsedAmmo(const Item& it, const Page& page) const {
  if(!Scripting::ModHost::inst().hudOptions().usedAmmo || player==nullptr || state==State::Trade || !page.is(&player->inventory()))
    return false;
  const auto* bow = player->currentRangedWeapon();
  return bow!=nullptr && bow->handle().munition>0 && size_t(bow->handle().munition)==it.clsId();
  }

void InventoryMenu::drawGold(Painter &p, Npc &player, int x, int y) {
  if(!slot)
    return;
  auto           w    = Gothic::inst().world();
  auto           txt  = w ? w->script().currencyName() : "";
  const size_t   gold = player.inventory().goldCount();
  if(txt.empty())
    txt="Gold";

  string_frm vint(txt," : ",int(gold));
#ifdef OPENGOTHIC_TOUCH_UI
  (void)x;
  (void)y;
  drawTouchHeader(p,vint,touchLayout().header[1]);
#else
  drawHeader(p,vint,x,y);
#endif
  }

void InventoryMenu::drawHeader(Painter &p, std::string_view title, int x, int y) {
#ifdef OPENGOTHIC_TOUCH_UI
  const float scale = touchUnit();
#else
  const float scale = Gothic::interfaceScale(this);
#endif
  auto&       fnt   = Resources::font(scale);

  const int   tw    = fnt.textSize(title).w;
  const int   th    = fnt.textSize(title).h;
  const int   padd  = int(8*scale);
  const int   dw    = std::max(slotSize().w*2, tw+padd*2);
  const int   dh    = int(34*scale);

  if(tex) {
    p.setBrush(*tex);
    p.drawRect(x,y,dw,dh, 0,0,tex->w(),tex->h());
    }
  if(slot) {
    p.setBrush(*slot);
    p.drawRect(x,y,dw,dh, 0,0,slot->w(),slot->h());
    }

  fnt.drawText(p,x+(dw-tw)/2,y+dh/2+th/2,title);
  }

void InventoryMenu::drawInfo(Painter &p) {
#ifdef OPENGOTHIC_TOUCH_UI
  drawInfoTouch(p);
  return;
#else
  const float scale = Gothic::interfaceScale(this);
  const int   dh    = infoHeight();
  const int   dw    = std::min(w(), int(720*scale));
  const int   x     = (w()-dw)/2;
  const int   y     = h()-dh-20;

  auto& pg  = activePage();
  auto& sel = activePageSel();

  auto it = pg.get(sel.sel);
  if(!it.isValid())
    return;

  auto& r = *pg.get(sel.sel);
  updateItemInfo(r);
  if(tex) {
    p.setBrush(*tex);
    p.drawRect(x,y,dw,dh,
               0,0,tex->w(),tex->h());
    }

  auto& fnt = Resources::font(scale);
  auto  desc = r.description();
  int   tw   = fnt.textSize(desc).w;

  fnt.drawText(p,x+(dw-tw)/2,y+int(fnt.pixelSize()),desc);

  for(size_t i=0;i<Item::MAX_UI_ROWS;++i){
    auto    txt = r.uiText(i);
    int32_t val = r.uiValue(i);

    if(txt.empty())
      continue;

    if(i+1==Item::MAX_UI_ROWS && state==State::Trade && player!=nullptr && pg.is(&player->inventory())){
      val = r.sellCost();
      }

    string_frm vint(val);
    int tw = fnt.textSize(vint).w;

    fnt.drawText(p, x+20,  y+int(i+2)*fnt.pixelSize(), txt);
    if(val!=0)
      fnt.drawText(p,x+dw-tw-20,y+int(i+2)*fnt.pixelSize(),vint);
    if(const auto d = compareRow(r,wornLike(r),i); d.value!=0) {
      const auto text = deltaText(d);
      fnt.tinted(deltaColor(d)).drawText(p,x+dw-tw-20-fnt.textSize(text).w-4,y+int(i+2)*fnt.pixelSize(),text);
      }
    }

  const int sz = dh;
  if(Scripting::ModHost::inst().hudOptions().largeItem) {
    // in the middle of the screen, next to the list of a chest or of a trader
    const int big = std::min(dh*5/2,h()/2);
    renderer.drawItem((w()-big)/2,(h()-big)/2,big,big,r);
    return;
    }
  renderer.drawItem(x+dw-sz-sz/2,y,sz,sz,r);
#endif
  }

/// a texture of a mod in a slot
void InventoryMenu::drawModSlot(Painter& p, const std::string& image, int x, int y) {
  auto* t = image.empty() ? nullptr : Resources::loadTexture(image);
  if(t==nullptr)
    return;
  p.setBrush(Brush(*t,Painter::Alpha));
  p.drawRect(x,y,slotSize().w,slotSize().h,0,0,t->w(),t->h());
  p.setBrush(Color(1.0));
  }

/// the name of the item under its slot
void InventoryMenu::drawTip(Painter& p, const Item& it, int x, int y) {
  const auto& o = Scripting::ModHost::inst().inventoryOptions();
#ifdef OPENGOTHIC_TOUCH_UI
  auto fnt = Resources::font(touchTextScale());
#else
  auto fnt = Resources::font(Gothic::interfaceScale(this));
#endif
  const auto name = it.displayName();
  fnt.fit(name,slotSize().w*3,slotSize().h);
  const auto sz   = fnt.textSize(name);
  const int  pad  = std::max(2,sz.h/4);
  const int  bw   = sz.w+2*pad, bh = sz.h+2*pad;
  int        bx   = std::clamp(x+(slotSize().w-bw)/2,0,std::max(0,w()-bw));
  int        by   = y+slotSize().h;
  if(by+bh>h())
    by = y-bh;
  p.setBrush(Brush(Color(0.f,0.f,0.f,0.72f)));
  p.drawRect(bx,by,bw,bh);
  const auto c = o.tipsColor;
  fnt.tinted(Color(float((c>>16)&0xFF)/255.f,float((c>>8)&0xFF)/255.f,float(c&0xFF)/255.f,1.f)).drawText(p,bx+pad,by+pad+sz.h,name);
  }

/// the columns of text of a mod
void InventoryMenu::drawPanel(Painter& p, int x, int y, int dw, int dh) {
  const auto& panel = Scripting::ModHost::inst().inventoryOptions().panel;
  size_t      rows  = 0;
  for(auto& c:panel)
    rows = std::max(rows,c.size());
  if(rows==0 || dw<=0 || dh<=0)
    return;
  p.setBrush(Brush(Color(0.01f,0.015f,0.02f,0.62f)));
  p.drawRect(x,y,dw,dh);
#ifdef OPENGOTHIC_TOUCH_UI
  auto base = Resources::font(touchTextScale());
#else
  auto base = Resources::font(Gothic::interfaceScale(this));
#endif
  const int pad  = std::max(4,dh/24);
  const int colW = (dw-pad)/int(panel.size());
  // as many rows as fit with letters that can still be read
  const int least = std::max(8,base.pixelSize()*2/3);
  const int show  = std::min(int(rows),std::max(1,(dh-2*pad)/(least*5/4)));
  const int rowH  = std::min((dh-2*pad)/show,base.pixelSize()*5/4);
  for(size_t c=0; c<panel.size(); ++c)
    for(int i=0; i<show && i<int(panel[c].size()); ++i) {
      auto&      l   = panel[c][size_t(i)];
      auto       fnt = base.tinted(Color(float((l.color>>16)&0xFF)/255.f,float((l.color>>8)&0xFF)/255.f,float(l.color&0xFF)/255.f,1.f));
      if(l.text.empty())
        continue;
      fnt.fit(l.text,colW-pad,rowH*4/5);
      fnt.drawText(p,x+pad+int(c)*colW,y+pad+(i+1)*rowH-rowH/5,l.text);
      }
  }

/// The numbers of a weapon are compared with the ones of the weapon that is worn, of the same kind
const Item* InventoryMenu::wornLike(const Item& it) {
  if(!modActive() || !Scripting::ModHost::inst().inventoryOptions().compare || player==nullptr)
    return nullptr;
  const auto  flag = it.mainFlag();
  const Item* worn = (flag&ITM_CAT_NF)!=0 ? player->currentMeleeWeapon() : (flag&ITM_CAT_FF)!=0 ? player->currentRangedWeapon() : nullptr;
  if(worn==nullptr || worn->clsId()==it.clsId())
    return nullptr;
  return worn;
  }

void InventoryMenu::draw(Tempest::Encoder<CommandBuffer>& cmd) {
  renderer.draw(cmd);
  }

#ifdef OPENGOTHIC_TOUCH_UI
bool InventoryMenu::touchHit(float px, float py, uint8_t& list, int& column, int& row) const {
  const auto lay = touchLayout();
  for(uint8_t i=0; i<2; ++i) {
    if((i==1 && state==State::Ransack) || (i==0 && pageOth==nullptr))
      continue;
    const auto& r = lay.list[i];
    if(!r.contains(px,py))
      continue;
    list   = i;
    column = std::min(int((px-r.x)/lay.side),lay.columns-1);
    row    = int((py-r.y+pageLocal[i].scrollPx)/lay.side);   // of the whole list
    return true;
    }
  return false;
  }

void InventoryMenu::mobileTap(float px, float py) {
  if(player==nullptr || state==State::Closed || state==State::LockPicking)
    return;

  uint8_t list   = 0;
  int     column = 0, row = 0;
  if(!touchHit(px,py,list,column,row))
    return;

  Page*      selected = list==1 ? pagePl.get() : pageOth.get();
  PageLocal* local    = &pageLocal[list];
  page = list==1 ? (pageOth ? 1 : 0) : 0;

  const size_t id = size_t(row)*columns()+size_t(column);
  if(selected==nullptr || id>=selected->size())
    return;
  local->sel = id;
  adjustScroll();
  update();
  }

InventoryMenu::PageLocal* InventoryMenu::touchList(float px, float py, const Page*& list, uint8_t& index) {
  int column = 0, row = 0;
  if(!touchHit(px,py,index,column,row))
    return nullptr;
  list = index==1 ? pagePl.get() : pageOth.get();
  return &pageLocal[index];
  }

float InventoryMenu::touchMaxScroll(const Page& list) const {
  const size_t rows = (list.size()+columns()-1)/columns();
  const size_t view = rowsCount();
  return rows>view ? float(rows-view)*float(slotSize().h) : 0.f;
  }

/// The list under the finger follows it. Phases: 0 - down, 1 - move, 2 - up, 3 - cancelled.
void InventoryMenu::mobileTouch(float x, float y, int phase) {
  if(player==nullptr || state==State::Closed || state==State::LockPicking) {
    touchDrag = TouchDrag();
    return;
    }

  if(phase==0) {
    const Page* list  = nullptr;
    uint8_t     index = 0;
    auto*       local = touchList(x,y,list,index);
    touchDrag = TouchDrag();
    if(local==nullptr)
      return;
    touchDrag.active      = true;
    touchDrag.list        = index;
    touchDrag.startY      = y;
    touchDrag.startScroll = local->scrollPx;
    return;
    }

  if(!touchDrag.active)
    return;
  if(phase>=2) {
    touchDrag = TouchDrag();
    return;
    }

  const Page* list = touchDrag.list==1 ? pagePl.get() : pageOth.get();
  if(list==nullptr)
    return;

  // The list follows the finger, dragging up reveals the lower rows
  auto&       local = pageLocal[touchDrag.list];
  const float side  = float(std::max(1,slotSize().h));
  local.scrollPx = std::clamp(touchDrag.startScroll+(touchDrag.startY-y),0.f,touchMaxScroll(*list));
  local.scroll   = size_t(local.scrollPx/side);

  // The selected item stays on the screen, so the buttons never act on a hidden one
  const size_t first = local.scroll*columns();
  const size_t last  = (local.scroll+rowsCount())*columns();
  if(local.sel<first)
    local.sel = first; else
  if(local.sel>=last)
    local.sel = last-1;
  local.sel = std::min(local.sel,std::max<size_t>(list->size(),1)-1);
  update();
  }

void InventoryMenu::drawAllTouch(Painter& p, Npc& player, DrawPass pass) {
  if(state==State::LockPicking)
    return;

  const auto lay   = touchLayout();
  const int  wcount = int(columns());
  const int  hcount = int(rowsCount());

  auto list = [&](const Page& inv, const PageLocal& sel, size_t index) {
    const auto& r = lay.list[index];
    drawItems(p,pass,inv,sel,int(r.x),int(r.y),wcount,hcount);
    if(pass==DrawPass::Front)
      drawScrollHints(p,inv,sel,r);
    };

  if(chest!=nullptr) {
    if(pass==DrawPass::Back)
      drawTouchHeader(p,chest->displayName(),lay.header[0]);
    list(*pageOth,pageLocal[0],0);
    }

  if(trader!=nullptr) {
    if(pass==DrawPass::Back)
      drawTouchHeader(p,trader->displayName(),lay.header[0]);
    list(*pageOth,pageLocal[0],0);
    }

  if(state!=State::Ransack) {
    if(pass==DrawPass::Back)
      drawGold(p,player,0,0);
    list(*pagePl,pageLocal[1],1);
    }

  if(pass==DrawPass::Back) {
    if(const auto title = tabTitle(); !title.empty() && lay.title.w>0)
      drawTouchHeader(p,title,lay.title);
    // the columns of a mod take the place of the description, the buttons under it stay
    if(modActive() && !Scripting::ModHost::inst().inventoryOptions().panel.empty())
      drawPanel(p,int(lay.info.x),int(lay.info.y),int(lay.info.w),int(lay.use.y-lay.info.y-0.01f*float(h()))); else
      drawInfo(p);
    }
  if(pass==DrawPass::Front && modActive()) {
    if(Scripting::ModHost::inst().inventoryOptions().tips && hasSelectedItem()) {
      const size_t index = pageOth!=nullptr && page==0 ? 0 : 1;
      const auto&  local = pageLocal[index];
      const int    row   = int(local.sel/columns()), col = int(local.sel%columns());
      const float  y0    = lay.list[index].y+float(row)*lay.side-local.scrollPx;
      if(y0>=lay.list[index].y-lay.side*0.5f && y0<lay.list[index].y+lay.list[index].h-lay.side*0.5f)
        drawTip(p,*activePage().get(local.sel),int(lay.list[index].x+float(col)*lay.side),int(y0));
      }
    }
  }

void InventoryMenu::drawTouchHeader(Painter& p, std::string_view title, const Mobile::Rect& r) {
  const int x = int(r.x), y = int(r.y), dw = int(r.w), dh = int(r.h);
  const int border = std::max(2,dh/16);

  p.setBrush(Brush(Color(0.50f,0.52f,0.55f,0.95f)));
  p.drawRect(x,y,dw,dh);
  p.setBrush(Brush(Color(0.03f,0.10f,0.19f,0.96f)));
  p.drawRect(x+border,y+border,dw-2*border,dh-2*border);

  auto fnt = Resources::font(touchTextScale());
  fnt.fit(title,dw-2*border,dh-2*border);
  const auto sz = fnt.textSize(title);
  fnt.drawText(p,x+(dw-sz.w)/2,y+dh/2+sz.h/2,title);
  }

/// Arrows over the lists, when there are items out of sight
void InventoryMenu::drawScrollHints(Painter& p, const Page& inv, const PageLocal& sel, const Mobile::Rect& r) {
  const float side = r.w/float(columns());
  const float a    = side*0.14f;
  const float cx   = r.x+r.w/2;

  p.setBrush(Brush(Color(1.f,1.f,1.f,0.75f)));
  if(sel.scrollPx<touchMaxScroll(inv)-1.f) {
    const float y = r.y+r.h-side*0.16f;
    p.drawTriangle(cx-a*1.4f,y-a*0.7f,0.f,0.f, cx+a*1.4f,y-a*0.7f,0.f,0.f, cx,y+a*0.7f,0.f,0.f);
    }
  if(sel.scrollPx>1.f) {
    const float y = r.y+side*0.16f;
    p.drawTriangle(cx-a*1.4f,y+a*0.7f,0.f,0.f, cx+a*1.4f,y+a*0.7f,0.f,0.f, cx,y-a*0.7f,0.f,0.f);
    }
  }

void InventoryMenu::drawInfoTouch(Painter& p) {
  auto& pg  = activePage();
  auto& sel = activePageSel();
  auto  it  = pg.get(sel.sel);
  if(!it.isValid())
    return;
  auto& item = *pg.get(sel.sel);
  updateItemInfo(item);

  const auto  lay = touchLayout();
  const auto& r   = lay.info;
  if(r.w<=0)
    return;

  const float H   = float(h());
  const int   x   = int(r.x);
  const int   y   = int(r.y);
  const int   dw  = int(r.w);
  const int   dh  = int(r.h);
  const int   in  = int(float(w())*0.0126f);

  p.setBrush(Brush(Color(0.01f,0.015f,0.02f,0.62f)));
  p.drawRect(x,y,dw,dh);

  auto desc = item.description();

  // The panel is as wide as the space between the two lists: on a screen of another proportion (a tablet, a phone with
  // a big font) the text of the item did not fit and ran over the lists. The scale goes down in steps (the fonts are
  // cached by the scale, so there are only a few of them) until the widest line fits.
  const Item* worn      = wornLike(item);
  float       textScale = touchTextScale();
  {
    const int avail = std::max(1,dw-2*in);
    for(int n=0; n<12; ++n) {
      auto& f = Resources::font(textScale);
      auto& t = Resources::font(textScale*1.05f);
      bool  fits = t.textSize(desc).w<=avail;
      for(size_t i=0; i<Item::MAX_UI_ROWS && fits; ++i) {
        auto txt = item.uiText(i);
        if(txt.empty())
          continue;
        int32_t val = item.uiValue(i);
        if(i+1==Item::MAX_UI_ROWS && state==State::Trade && player!=nullptr && pg.is(&player->inventory()))
          val = item.sellCost();
        int need = f.textSize(txt).w;
        if(val!=0) {
          string_frm vint(val);
          need += f.textSize(vint).w+in;
          }
        if(const auto d = compareRow(item,worn,i); d.value!=0)
          need += f.textSize(deltaText(d)).w;
        fits = need<=avail;
        }
      if(mobileTabs().size.active && fits) {
        // a mod may make the window lower: the title and all the rows are over the buttons
        int lines = 0;
        for(size_t i=0; i<Item::MAX_UI_ROWS; ++i)
          lines += item.uiText(i).empty() ? 0 : 1;
        const int pix = f.pixelSize();
        fits = int(H*0.05f)+t.pixelSize()*(worn!=nullptr ? 2 : 1)+lines*(pix+pix/3)<=int(lay.use.y-H*0.038f)-y;
        }
      if(fits)
        break;
      textScale *= 0.9f;
      }
    }

  auto& fnt = Resources::font(textScale);
  const int pix = fnt.pixelSize();

  // title in the center
  auto& title = Resources::font(textScale*1.05f);
  title.drawText(p,x+(dw-title.textSize(desc).w)/2,y+int(H*0.05f)+title.pixelSize()/2,desc);

  if(worn!=nullptr) {
    // what the numbers in the brackets are compared with
    const auto text = Scripting::ModHost::inst().inventoryOptions().compareText+std::string(worn->displayName());
    auto       f    = Resources::font(textScale*0.9f).tinted(Color(0.72f,0.70f,0.64f,1.f));
    f.fit(text,dw-2*in,f.pixelSize());
    f.drawText(p,x+(dw-f.textSize(text).w)/2,y+int(H*0.05f)+title.pixelSize()/2+f.pixelSize()*5/4,text);
    }

  // The separator of the actions. Properties are packed above it.
  const int sepY = int(lay.use.y-H*0.022f);
  p.setBrush(Brush(Color(0.62f,0.58f,0.50f,0.85f)));
  p.drawRect(x,sepY,dw,std::max(2,int(H*0.002f)));

  int rows = 0;
  for(size_t i=0; i<Item::MAX_UI_ROWS; ++i) {
    if(!item.uiText(i).empty())
      ++rows;
    }
  const int rowH = pix+pix/3;
  int       ry   = sepY-int(H*0.016f)-(rows-1)*rowH;
  const int propsTop = ry-rowH;
  for(size_t i=0; i<Item::MAX_UI_ROWS; ++i) {
    auto    txt = item.uiText(i);
    int32_t val = item.uiValue(i);
    if(txt.empty())
      continue;
    if(i+1==Item::MAX_UI_ROWS && state==State::Trade && player!=nullptr && pg.is(&player->inventory()))
      val = item.sellCost();

    fnt.drawText(p,x+in,ry,txt);
    int right = x+dw-in;
    if(const auto d = compareRow(item,worn,i); d.value!=0) {
      const auto text = deltaText(d);
      right -= fnt.textSize(text).w;
      fnt.tinted(deltaColor(d)).drawText(p,right,ry,text);
      }
    if(val!=0) {
      string_frm vint(val);
      fnt.drawText(p,right-fnt.textSize(vint).w,ry,vint);
      }
    ry += rowH;
    }

  // The model fills the space between the title and the properties
  const int top = y+title.pixelSize()*(worn!=nullptr ? 3 : 2);
  const bool large = Scripting::ModHost::inst().hudOptions().largeItem;
  const int sz  = large ? std::min(propsTop-top,dw) : std::min({propsTop-top,int(float(lay.info.h)*0.55f),dw/2});
  if(sz>int(H*0.05f))
    renderer.drawItem(x+(dw-sz)/2,top+(large ? (propsTop-top-sz)/2 : 0),sz,sz,item);
  }

std::string_view InventoryMenu::mobileActionLabel() {
  if(player==nullptr || state==State::Closed || state==State::LockPicking)
    return "";
  auto& pg  = activePage();
  auto& sel = activePageSel();
  auto  it  = pg.get(sel.sel);
  if(!it.isValid())
    return "";

  const bool own = pg.is(&player->inventory());
  switch(state) {
    case State::Chest:   return own ? "Store" : "Take";
    case State::Trade:   return own ? "Sell"  : "Buy";
    case State::Ransack: return "Take";
    default:             break;
    }

  if(it.isEquipped())
    return "Unequip";
  const auto flag = it->mainFlag();
  if(flag&(ITM_CAT_NF|ITM_CAT_FF|ITM_CAT_MUN|ITM_CAT_ARMOR|ITM_CAT_RUNE|ITM_CAT_LIGHT|ITM_CAT_MAGIC))
    return "Equip";
  if(flag&ITM_CAT_DOCS)
    return "Read";
  return "Use";
  }
#endif

void InventoryMenu::mobileScroll(float dy) {
  if(player==nullptr || state==State::Closed)
    return;
  if(dy<0)
    moveDown(); else
    moveUp();
  adjustScroll();
  update();
  }

bool InventoryMenu::canAssignHotbar() {
  if(state!=State::Equip || !hasSelectedItem())
    return false;
  auto it = activePage().get(activePageSel().sel);
  return it.isValid() && ((it->mainFlag()&(ITM_CAT_FOOD|ITM_CAT_POTION)) || it->isSpellOrRune());
  }

const Item* InventoryMenu::selectedItem() {
  if(player==nullptr || state==State::Closed || state==State::LockPicking)
    return nullptr;
  auto it = activePage().get(activePageSel().sel);
  return it.isValid() ? &*it : nullptr;
  }

bool InventoryMenu::hasSelectedItem() {
  return player!=nullptr && state!=State::Closed && activePageSel().sel<activePage().size();
  }

#ifndef OPENGOTHIC_TOUCH_UI
bool InventoryMenu::hasCategories() const {
  return player!=nullptr && (modActive() || player->world().script().inventoryCategoryNames().size()>=size_t(CatCount));
  }

/// Shift with the arrows or with A and D: -1 and 1, 0 for the other keys (and for the games without the categories)
int InventoryMenu::categoryKeyDir(const KeyEvent& e) const {
  if((e.modifier&Event::M_Shift)==0 || state==State::Closed || state==State::LockPicking || !hasCategories())
    return 0;
  if(e.key==KeyEvent::K_Right || e.key==KeyEvent::K_D)
    return 1;
  if(e.key==KeyEvent::K_Left || e.key==KeyEvent::K_A)
    return -1;
  return 0;
  }

/// The category does not wrap, as CATINV_SETCATEGORY of the mod: the first and the last stay
void InventoryMenu::shiftCategory(int dir) {
  if(modActive()) {
    shiftTab(dir);
    return;
    }
  int now = 0;
  for(int i=0; i<int(CatCount); ++i)
    if(CategoryOrder[i]==category())
      now = i;
  const int next = std::clamp(now+dir,0,int(CatCount)-1);
  if(next==now)
    return;
  setCategory(CategoryOrder[next]);
  Gothic::inst().emitGlobalSound("INV_CHANGE");
  }

bool InventoryMenu::catInvKey(const KeyEvent& e) {
  if(state==State::Closed || state==State::LockPicking || !hasCategories())
    return false;
  if(e.key==KeyEvent::K_Home || e.key==KeyEvent::K_End) {
    const bool first = (e.key==KeyEvent::K_Home);
    if((e.modifier&Event::M_Shift)!=0) {
      // CATINV_SETCATEGORYFIRST and LAST: the script keeps the first category of the G1 mode
      const int before = tabIndex();
      if(modActive())
        selectTab(first ? 0 : tabsCount()-1); else
        setCategory(CategoryOrder[first ? 0 : int(CatCount)-1]);
      if(tabIndex()!=before)
        Gothic::inst().emitGlobalSound("INV_CHANGE");
      } else {
      auto&        sel = activePageSel();
      const size_t n   = activePage().size();
      sel.sel = (first || n==0) ? 0 : n-1;
      }
    return true;
    }
  if(keycodec.tr(e)==KeyCodec::Weapon && pagesCount()>1) {
    // CATINV_SWITCHCONTAINER: oCItemContainer::ActivateNextContainer to the other side
    page = (page==0 ? 1 : 0);
    return true;
    }
  return false;
  }

/// The name of the category is a box on the left of the gold, as in CoM
void InventoryMenu::drawCategoryTitle(Painter& p, int goldX, int y) {
  if(modActive()) {
    const auto  title = tabTitle();
    const float scale = Gothic::interfaceScale(this);
    if(!title.empty())
      drawHeader(p,title,goldX-std::max(slotSize().w*2,Resources::font(scale).textSize(title).w+int(16*scale))-int(4*scale),y);
    return;
    }
  if(!hasCategories() || category()==CatAll)
    return;
  int index = 0;
  for(int i=0; i<int(CatCount); ++i)
    if(CategoryOrder[i]==category())
      index = i;
  const auto& names = player->world().script().inventoryCategoryNames();
  if(index>=int(names.size()) || names[size_t(index)].empty())
    return;

  const float scale = Gothic::interfaceScale(this);
  auto&       fnt   = Resources::font(scale);
  const auto& title = names[size_t(index)];
  const int   tw    = fnt.textSize(title).w;
  const int   padd  = int(8*scale);
  const int   dw    = std::max(slotSize().w*2, tw+padd*2);
  drawHeader(p,title,goldX-dw-int(4*scale),y);
  }
#endif

bool InventoryMenu::modActive() const {
  return Scripting::ModHost::inst().inventoryOptions().active;
  }

int InventoryMenu::tabsCount() const {
  return modActive() ? int(Scripting::ModHost::inst().inventoryOptions().categories.size()) : int(CatCount);
  }

int InventoryMenu::tabIndex() const {
  if(!modActive())
    return category();
  if(!search.empty())
    return -1;                                             // the search looks through all of them
  return modCategory[pageOth!=nullptr && page==0 ? 0 : 1];
  }

/// The name of the category, the text of the search, or what a mod wants to say
std::string_view InventoryMenu::tabTitle() const {
  if(!modActive() || state==State::Closed || state==State::LockPicking)
    return "";
  const auto& o = Scripting::ModHost::inst().inventoryOptions();
  static std::string text;
  if(typing || !search.empty()) {
    text = search.empty() ? o.searchText : search;
    if(typing && !search.empty())
      text += "_";
    return text;
    }
  if(!o.message.empty())
    return o.message;
  const int t = tabIndex();
  return t>=0 && t<int(o.categories.size()) ? std::string_view(o.categories[size_t(t)].name) : std::string_view();
  }

/// The pages of a new state get the categories of the mod. The player's own inventory remembers its category, the lists of a chest and of a
/// trade begin with everything.
void InventoryMenu::applyModCategory(bool reset) {
  const bool on = modActive();
  const auto& o = Scripting::ModHost::inst().inventoryOptions();
  int        all = 0;
  for(size_t i=0; i<o.categories.size(); ++i)
    if(o.categories[i].all) {
      all = int(i);
      break;
      }
  for(auto& c:modCategory)
    if(reset || c<0 || c>=int(o.categories.size()))
      c = all;
  if(pageOth==nullptr)
    modCategory[0] = modCategory[1];
  Page* pages[2] = {pageOth.get(),pagePl.get()};
  for(int i=0; i<2; ++i)
    if(pages[i]!=nullptr) {
      pages[i]->mod  = on;
      pages[i]->tab  = modCategory[i];
      pages[i]->text = searchKey;
      }
  filled.clear();
  }

void InventoryMenu::selectTab(int index) {
  if(!modActive()) {
    setCategory(index);
    return;
    }
  if(index<0 || index>=tabsCount() || state==State::Closed || state==State::LockPicking)
    return;
  if(!Scripting::game::inventoryTab(index,selectedItem())) {
    filled.clear();
    adjustScroll();
    update();
    return;
    }
  takeTimer.stop();
  takeCount = 0;
  typing    = false;
  search.clear();
  searchKey.clear();
  const int now = pageOth!=nullptr && page==0 ? 0 : 1;
  for(int i=0; i<2; ++i)
    if(i==now || pageOth==nullptr || Scripting::ModHost::inst().inventoryOptions().sync) {
      modCategory[i] = index;
      pageLocal[i]   = PageLocal();
      }
  applyModCategory(false);
  adjustScroll();
  update();
  }

void InventoryMenu::shiftTab(int dir) {
  const int  count = tabsCount();
  if(count<=0)
    return;
  const bool cycle = !modActive() || Scripting::ModHost::inst().inventoryOptions().cycle;
  const int  now   = std::max(0,tabIndex());
  const int  next  = cycle ? (now+dir+count)%count : std::clamp(now+dir,0,count-1);
  if(next==now)
    return;
  selectTab(next);
  Gothic::inst().emitGlobalSound("INV_CHANGE");
  }

bool InventoryMenu::tabHasItems(int index) {
  if(!modActive() || pagePl==nullptr)
    return true;
  const auto now = Tempest::Application::tickCount();
  if(filled.empty() || now-filledAt>300) {
    filledAt = now;
    filled.assign(size_t(tabsCount()),false);
    const Page& pg = activePage();
    size_t      missing = filled.size();
    for(auto it = pg.iterator(); it.isValid() && missing>0; ++it)
      for(size_t i=0; i<filled.size(); ++i)
        if(!filled[i] && Scripting::game::inventoryMatches(*it,int(i),"")) {
          filled[i] = true;
          --missing;
          }
    }
  return index>=0 && size_t(index)<filled.size() && filled[size_t(index)];
  }

void InventoryMenu::pressExtra(int index) {
  if(!modActive() || index<0 || state==State::Closed || state==State::LockPicking)
    return;
  Scripting::game::inventoryButton(size_t(index),selectedItem());
  filled.clear();
  adjustScroll();
  update();
  }

void InventoryMenu::setSearch(std::string text) {
  search       = std::move(text);
  searchKey    = Scripting::game::searchKey(search);
  pageLocal[0] = PageLocal();
  pageLocal[1] = PageLocal();
  applyModCategory(false);
  adjustScroll();
  update();
  }

/// A key while the player types a name; false: the key is for the inventory
bool InventoryMenu::typeKey(KeyEvent& e) {
  if(e.key==KeyEvent::K_ESCAPE) {
    typing = false;
    setSearch("");
    return true;
    }
  if(e.key==KeyEvent::K_Return) {
    typing = false;                                        // the items that were found stay
    return true;
    }
  if(e.key==KeyEvent::K_Back) {
    if(!search.empty())
      setSearch(search.substr(0,search.size()-1));
    return true;
    }
  if(e.code<' ' || e.code>=0x110000u)
    return e.code<0x110000u;                               // the arrows of the touch screen still move
  if(search.size()<32) {
    std::string ch;                                        // UTF-8 of one letter
    const uint32_t c = e.code;
    if(c<0x80)
      ch = char(c);
    else if(c<0x800) {
      ch  = char(0xC0|(c>>6));
      ch += char(0x80|(c&0x3F));
      }
    else
      return true;
    setSearch(search+Scripting::utf8ToGame(ch));
    }
  return true;
  }

#ifdef OPENGOTHIC_TOUCH_UI
Mobile::InventoryTabs InventoryMenu::mobileTabs() const {
  Mobile::InventoryTabs t;
  t.size = Scripting::ModHost::inst().inventorySize();
  if(!modActive())
    return t;
  const auto& o = Scripting::ModHost::inst().inventoryOptions();
  t.count  = o.tabs ? int(o.categories.size()) : 0;
  t.side   = o.side;
  t.extras = int(o.buttons.size());
  return t;
  }
#endif

void InventoryMenu::setCategory(int category) {
  takeTimer.stop();
  takeCount = 0;

  auto c = Category(std::clamp(category,0,int(CatCount)-1));
  uint32_t mask = 0;
  if(player!=nullptr) {
    auto& script = player->world().script();
    for(int i=0; i<int(CatCount); ++i) {
      if(CategoryOrder[i]!=c)
        continue;
      script.setInventoryScriptCategory(i);
      const int actual = script.inventoryScriptCategory();
      if(actual>=0 && actual<int(CatCount))
        c = CategoryOrder[actual];
      mask = script.inventoryCategoryMask(actual>=0 ? actual : i);
      break;
      }
    }
  if(pagePl!=nullptr) {
    pagePl->category = c;
    pagePl->scriptMask = mask;
    }
  if(pageOth!=nullptr) {
    pageOth->category = c;
    pageOth->scriptMask = mask;
    }
  pageLocal[0] = PageLocal();
  pageLocal[1] = PageLocal();
  adjustScroll();
  update();
  }

void InventoryMenu::setScriptCategory(int index) {
  setCategory(CategoryOrder[std::clamp(index,0,int(CatCount)-1)]);
  }

void InventoryMenu::syncScriptCategory(bool reset) {
  if(player==nullptr)
    return;
  auto& script = player->world().script();
  if(script.inventoryScriptCategory()<0)
    return;
  if(reset)
    script.setInventoryScriptCategory(0);
  const auto index = std::clamp(script.inventoryScriptCategory(),0,int(CatCount)-1);
  const auto next = CategoryOrder[index];
  if(category()!=next || reset)
    setCategory(next);
  }

void InventoryMenu::updateItemInfo(const Item& item) {
  if(player==nullptr || infoItem.lock()==item.handlePtr())
    return;
  // what is known of the item is shown: a mod may write its text before
  descriptionPlace(*player,{const_cast<Item*>(&item)},[&] { player->world().script().dmaItemInfo(item); return 0; });
  infoItem = item.handlePtr();
  }

std::string InventoryMenu::debugState() const {
  static const char* names[] = {"Closed","Equip","Chest","Trade","Ransack","LockPicking"};
  std::string ret = "{\"state\":\"";
  ret += names[size_t(state)];
  ret += "\",\"category\":" + std::to_string(category());
  int script = -1;
  if(player!=nullptr)
    script = player->world().script().inventoryScriptCategory();
  ret += ",\"scriptCategory\":" + std::to_string(script);
  ret += ",\"active\":\"";
  ret += (pageOth!=nullptr && page==0) ? "other" : "mine";
  ret += "\",\"sel\":" + std::to_string((pageOth!=nullptr && page==0) ? pageLocal[0].sel : pageLocal[1].sel);
  auto list = [&](const Page* pg) {
    std::string s = "[";
    if(pg!=nullptr && player!=nullptr) {
      bool firstItem = true;
      for(auto it = pg->first(); it.isValid(); pg->next(it)) {
        auto* sym = player->world().script().findSymbol(it->clsId());
        s += firstItem ? "\"" : ",\"";
        s += sym!=nullptr ? sym->name() : std::to_string(it->clsId());
        s += ":" + std::to_string(it.count()) + "\"";
        firstItem = false;
        }
      }
    return s + "]";
    };
  ret += ",\"mine\":"  + list(pagePl.get());
  ret += ",\"other\":" + list(pageOth.get());
  return ret + "}";
  }

int InventoryMenu::category() const {
  if(pagePl!=nullptr)
    return pagePl->category;
  if(pageOth!=nullptr)
    return pageOth->category;
  return CatAll;
  }
