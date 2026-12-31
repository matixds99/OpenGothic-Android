#include "gamemenu.h"

#include <algorithm>
#include <cctype>
#include <cstdio>

#include "ui/menuroot.h"
#include "ui/panelrows.h"
#include "ui/scriptpage.h"
#include "utils/keycodec.h"
#include "scripting/modutil.h"
#include "scripting/gameapi.h"
#include "gothic.h"
#include "resources.h"

#ifdef OPENGOTHIC_TOUCH_UI

using namespace Tempest;
using namespace touchdraw;

namespace {

const Color Inactive(0.78f,0.82f,0.86f,1.00f);

/// the place of a category in the list on the left, `count` is how many there are: more than six come closer to each other
Rect categoryRect(const Rect& s, int i, int count) {
  const float step = std::min(0.116f,0.755f/float(std::max(1,count)));
  const int   x    = s.x+int(float(s.w)*0.065f);
  const int   w    = int(float(s.w)*0.872f);
  const int   y    = s.y+int(float(s.h)*0.218f)+i*int(float(s.h)*step);
  return Rect(x,y,w,int(float(s.h)*step*0.94f));
  }

}

Rect GameMenu::optionsSidebar() const {
  return Rect(int(float(w())*0.015f),int(float(h())*0.126f),int(float(w())*0.249f),int(float(h())*0.7545f));
  }

Rect GameMenu::optionsPaneRect() const {
  return Rect(int(float(w())*0.3018f),int(float(h())*0.126f),int(float(w())*0.6382f),int(float(h())*0.7545f));
  }

bool GameMenu::scanPolish() const {
  static bool known = false;
  if(known)
    return true;
  if(Gothic::settingsGetI("GAME","language")==2) {
    known = true;
    return true;
    }
  static const char* words[] = {"Nowa gra","Wczytaj","Zapisz","Ustawienia","Opcje","Wyj\x9C" "ie","Wyjd\x9F","Autorzy","Wprowadzenie","Wstecz","Wr\xF3\xE6","Wzn\xF3" "w"};
  for(const auto& it:hItems) {
    if(!it.handle)
      continue;
    for(auto* word:words)
      if(it.handle->text[0].find(word)==0) {
        known = true;
        return true;
        }
    }
  return false;
  }

PanelGeom GameMenu::panelGeom() const {
  return PanelGeom(w(),h());
  }

int GameMenu::optionsCount() const {
  return int(optView.cats.size()+optView.pages.size());
  }

/// The menu that a button of a category opens
static std::string targetOf(const zenkit::IMenuItem& h) {
  std::string target;
  for(size_t a=0; a<zenkit::IMenuItem::select_action_count; ++a)
    if(h.on_sel_action[a]==int(zenkit::MenuItemSelectAction::START_MENU))
      target = h.on_sel_action_s[a];
  return target;
  }

static bool sameMenu(std::string_view a, std::string_view b) {
  return !a.empty() && std::equal(a.begin(),a.end(),b.begin(),b.end(),[](char x, char y) {
    return std::toupper(uint8_t(x))==std::toupper(uint8_t(y));
    });
  }

/// The categories are the buttons of the menu that open another menu. The menu of the chosen one is made as a part of this screen.
void GameMenu::optionsUpdate() {
  if(!optView.built && vm!=nullptr) {
    optView.built = true;
    for(uint32_t i:touchRows()) {
      const auto& h = hItems[i].handle;
      for(size_t a=0; a<zenkit::IMenuItem::select_action_count; ++a) {
        if(h->on_sel_action[a]==int(zenkit::MenuItemSelectAction::START_MENU) &&
           vm->find_symbol_by_name(h->on_sel_action_s[a])!=nullptr) {
          optView.cats.push_back(i);
          break;
          }
        }
      }
    // a mod may hide categories (menu:categories)
    std::vector<Scripting::game::MenuCategory> list;
    for(uint32_t i:optView.cats)
      list.push_back({targetOf(*hItems[i].handle),hItems[i].handle->text[0]});
    Scripting::game::menuCategories(list);
    if(std::any_of(list.begin(),list.end(),[](const auto& c) { return !c.hidden; }))
      for(size_t i=list.size(); i-->0;)
        if(list[i].hidden)
          optView.cats.erase(optView.cats.begin()+std::ptrdiff_t(i));
    // the pages of the mods stand under the categories of the game
    optView.pages.clear();
    optView.instead.clear();
    optView.under.clear();
    for(auto& page:Scripting::ModHost::inst().menuPages()) {
      // a page that comes in place of a menu of the game has the category of that menu
      const auto find = [&](std::string_view menu) {
        return std::find_if(optView.cats.begin(),optView.cats.end(),[&](uint32_t i) { return sameMenu(menu,targetOf(*hItems[i].handle)); });
        };
      const auto cat  = find(page.replaces);
      auto       into = optView.cats.end();
      for(size_t i=0; i<page.into.size() && into==optView.cats.end(); ++i)
        into = find(page.into[i]);
      if(cat!=optView.cats.end())
        optView.instead[size_t(cat-optView.cats.begin())] = page; else
      if(into==optView.cats.end() || !optView.under.emplace(size_t(into-optView.cats.begin()),page).second)
        optView.pages.push_back(page);
      }
    // a menu that another mod has made anew has no rows of the game any more
    for(auto i=optView.under.begin(); i!=optView.under.end();) {
      if(optView.instead.count(i->first)==0) {
        ++i;
        continue;
        }
      optView.pages.push_back(i->second);
      i = optView.under.erase(i);
      }
    if(optionsCount()>0)
      optionsSelect(0);
    }

  if(optView.pane!=nullptr) {
    const auto r = optionsPaneRect();
    optView.pane->setPosition(r.x,r.y);
    optView.pane->resize(r.w,r.h);
    }
  if(optView.page!=nullptr) {
    const auto r = optionsPaneRect();
    optView.page->setPosition(r.x,r.y);
    optView.page->resize(r.w,r.h);
    optView.page->onTick();
    }
  if(optView.extra!=nullptr) {
    optView.extra->onTick();
    optionsExtra();
    }
  }

/// the rows of a mod under the ones of the menu: they stand and scroll with them
void GameMenu::optionsExtra() {
  if(optView.extra==nullptr || optView.pane==nullptr)
    return;
  const auto r = optionsPaneRect();
  optView.extra->setPosition(r.x,r.y);
  optView.extra->resize(r.w,r.h);
  optView.pane->rowsUnder = optView.extra->rowCount();
  optView.extra->standUnder(int(optView.pane->touchRows().size()),optView.pane->touch.offset);
  }

static std::string_view optionsLanguage(bool polish) {
  static const char* names[] = {"en","de","pl","ru","fr","es","it","cs"};
  const int  lang = Gothic::settingsGetI("GAME","language");
  return polish ? "pl" : lang>=0 && lang<8 ? names[lang] : "en";
  }

void GameMenu::optionsSelect(int category) {
  if(category<0 || category>=optionsCount() || vm==nullptr)
    return;
  if(category==optView.active && (optView.pane!=nullptr || optView.page!=nullptr))
    return;

  const auto instead = optView.instead.find(size_t(category));
  if(size_t(category)>=optView.cats.size() || instead!=optView.instead.end()) {
    removeAllWidgets();
    optView.pane   = nullptr;
    optView.extra  = nullptr;
    optView.active = category;
    optView.page = new ScriptPage(instead!=optView.instead.end() ? instead->second : optView.pages[size_t(category)-optView.cats.size()],
                                  optionsLanguage(scanPolish()));
    addWidget(optView.page);
    const auto r = optionsPaneRect();
    optView.page->setPosition(r.x,r.y);
    optView.page->resize(r.w,r.h);
    update();
    return;
    }

  const auto& h      = hItems[optView.cats[size_t(category)]].handle;
  const auto  target = targetOf(*h);
  if(target.empty())
    return;

  removeAllWidgets();
  optView.pane   = nullptr;
  optView.page   = nullptr;
  optView.extra  = nullptr;
  optView.active = category;

  auto* g = new GameMenu(owner,keyCodec,*vm,target,kClose);
  g->embedded   = true;
  g->panelTitle = h->text[0];
  addWidget(g);
  optView.pane = g;

  const auto r = optionsPaneRect();
  g->setPosition(r.x,r.y);
  g->resize(r.w,r.h);
  if(const auto under = optView.under.find(size_t(category)); under!=optView.under.end()) {
    optView.extra = new ScriptPage(under->second,optionsLanguage(scanPolish()));
    addWidget(optView.extra);
    optionsExtra();
    }
  update();
  }

void GameMenu::optionsTouch(float x, float y, int phase) {
  if(optView.pane==nullptr && optView.page==nullptr)
    return;
  const auto r = optionsPaneRect();
  if(phase==0)
    optView.drag = r.contains(int(x),int(y));
  if(!optView.drag)
    return;
  if(optView.page!=nullptr)
    optView.page->mobileTouch(x-float(r.x),y-float(r.y),phase);
  else
    optView.pane->mobileTouch(x-float(r.x),y-float(r.y),phase);
  if(optView.extra!=nullptr)
    optView.extra->mobileTouch(x-float(r.x),y-float(r.y),phase);
  if(phase>=2)
    optView.drag = false;
  update();
  }

void GameMenu::optionsTap(float x, float y) {
  const auto s = optionsSidebar();
  for(int i=0; i<optionsCount(); ++i) {
    if(!categoryRect(s,i,optionsCount()).contains(int(x),int(y)))
      continue;
    if(i!=optView.active) {
      Gothic::inst().emitGlobalSound(Gothic::inst().loadSoundFx("MENU_BROWSE"));
      optionsSelect(i);
      }
    return;
    }

  const auto r = optionsPaneRect();
  if(optView.pane!=nullptr && r.contains(int(x),int(y))) {
    if(optView.extra!=nullptr)
      optView.extra->mobileTap(x-float(r.x),y-float(r.y));
    optView.pane->mobileTap(x-float(r.x),y-float(r.y));   // the last one: a button may open another menu
    update();
    }
  if(optView.page!=nullptr && r.contains(int(x),int(y))) {
    optView.page->mobileTap(x-float(r.x),y-float(r.y));
    update();
    }
  }

void GameMenu::paintOptionsHost(Painter& p) {
  const int  W  = w();
  const int  H  = h();
  const auto s  = optionsSidebar();
  const bool pl = scanPolish();

  bar(p,0,0,W,H,Dim);
  frame(p,s,1,PanelLine,PanelFill);

  const int pad = int(float(s.w)*0.07f);
  auto fTiny    = fontOf(false,int(float(s.h)*0.026f),Grey);
  drawSpaced(p,fTiny,s.x+pad,s.y+int(float(s.h)*0.062f)+fTiny.pixelSize()/2,
             pl ? "DOSTOSUJ PRZYGOD\xCA" : "CUSTOMIZE YOUR ADVENTURE",std::max(1,int(float(H)*0.0035f)));

  // the heading of the menu is its first text
  std::string heading;
  {
    int best = 1800;
    for(const auto& candidate:hItems) {
      if(!candidate.handle || !candidate.visible || candidate.handle->type!=zenkit::MenuItemType::TEXT ||
         candidate.handle->text[0].empty() || isSelectable(candidate.handle) || candidate.handle->pos_y>=best)
        continue;
      best    = candidate.handle->pos_y;
      heading = candidate.handle->text[0];
      }
  }
  auto fTitle = fontOf(true,int(float(s.h)*0.088f),Cream);
  fTitle.drawText(p,s.x+pad,s.y+int(float(s.h)*0.126f)+fTitle.pixelSize()/2,fit(fTitle,heading,s.w-2*pad));

  auto fItem = fontOf(true,int(float(s.h)*0.052f),Inactive);
  auto fHi   = fontOf(true,int(float(s.h)*0.052f),Cream);
  for(size_t i=0; i<size_t(optionsCount()); ++i) {
    const auto  r      = categoryRect(s,int(i),optionsCount());
    const bool  active = int(i)==optView.active;
    const auto  label  = i<optView.cats.size() ? std::string(hItems[optView.cats[i]].handle->text[0]) :
                                                 Scripting::utf8ToGame(optView.pages[i-optView.cats.size()].label);
    if(active) {
      bar(p,r.x,r.y,r.w,r.h,RowSel);
      bar(p,r.x,r.y,std::max(2,int(float(H)*0.0035f)),r.h,Gold);
      }
    auto& f = active ? fHi : fItem;
    f.drawText(p,r.x+int(float(s.w)*0.053f),r.y+r.h/2+f.pixelSize()/2,fit(f,label,r.w-int(float(s.w)*0.1f)));
    }
  }

/// The menu of a category in the panel: the title, the rows with their values
void GameMenu::paintPanel(Painter& p) {
  // the place of the panel on the screen, the triangles need it
  // the window itself is not counted: its place is the place on the desktop, the painter starts inside of it
  Point place;
  for(const Widget* wx=this; wx->owner()!=nullptr; wx=wx->owner())
    place += wx->pos();
  Origin originGuard(place);

  const int W = w();
  const int H = h();
  frame(p,Rect(0,0,W,H),1,PanelLine,PanelFill);

  const auto g    = panelGeom();
  const auto rows = touchRows();
  touch.offset = std::clamp(touch.offset,0,std::max(0,int(rows.size())+rowsUnder-g.visible));

  touchdraw::panelTitle(p,g,W,H,panelTitle);

  auto fLabel = fontOf(true,int(float(H)*0.058f),Cream);
  auto fOff   = fontOf(true,int(float(H)*0.058f),Grey);
  auto fValue = fontOf(false,int(float(H)*0.036f),Gold);

  for(int r=0; r<g.visible && size_t(touch.offset+r)<rows.size(); ++r) {
    const uint32_t index     = rows[size_t(touch.offset+r)];
    const uint32_t controlId = touchControl(index);
    auto&          item      = hItems[index];
    auto&          control   = hItems[controlId];
    const bool     enabled   = isEnabled(item.handle);
    const int      top       = g.rowsTop+r*g.rowH;
    const int      yc        = top+g.rowH/2;

    if(&item==selectedItem() && enabled)
      bar(p,1,top,W-2,g.rowH,Color(0.84f,0.70f,0.40f,0.07f));

    auto& fnt = enabled ? fLabel : fOff;
    fnt.drawText(p,g.padX,yc+fnt.pixelSize()/2,fit(fnt,touchRowLabel(index,controlId),g.trackX0-g.padX-int(float(W)*0.03f)));

    const auto type = control.handle->type;
    if(type==zenkit::MenuItemType::SLIDER) {
      const float value = int(controlId)==touch.slider ? touch.preview :
        Gothic::settingsGetF(control.handle->on_chg_set_option_section,control.handle->on_chg_set_option);
      panelSlider(p,g,fValue,H,yc,value);
      } else
    if(type==zenkit::MenuItemType::CHOICEBOX) {
      getText(control,textBuf);
      const std::string text = textBuf.data();
      if(strEnumSize(control.handle->text[0])==2) {
        // a switch
        const bool on = Gothic::settingsGetI(control.handle->on_chg_set_option_section,control.handle->on_chg_set_option)!=0;
        panelSwitch(p,g,fValue,W,H,yc,on,text);
        } else {
        panelChoice(p,g,fValue,H,yc,text);
        }
      } else
    if(type==zenkit::MenuItemType::INPUT && control.handle->on_chg_set_option_section=="KEYS") {
      const std::string keys{std::string_view(KeyCodec::keysStr(Gothic::settingsGetS(control.handle->on_chg_set_option_section,control.handle->on_chg_set_option)))};
      fValue.drawText(p,g.trackX0,yc+fValue.pixelSize()/2,fit(fValue,keys,g.valueR-g.trackX0));
      } else
    if(type==zenkit::MenuItemType::INPUT && !control.handle->text[0].empty()) {
      // a key that is only a text of the menu (the additional keys of New Balance), as the original menu shows it
      fValue.drawText(p,g.trackX0,yc+fValue.pixelSize()/2,fit(fValue,control.handle->text[0],g.valueR-g.trackX0));
      } else {
      // a button that opens a menu
      panelButton(p,g,H,yc);
      }

    bar(p,g.padX,top+g.rowH-1,W-2*g.padX,1,Hairline);
    }

  panelScroll(p,g,W,int(rows.size())+rowsUnder,touch.offset);
  }

#endif
