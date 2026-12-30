#include "scriptpage.h"

#include <Tempest/Painter>

#include <algorithm>
#include <cmath>

#include "gothic.h"
#include "panelrows.h"
#include "scripting/modutil.h"

#ifdef OPENGOTHIC_TOUCH_UI

using namespace Tempest;
using namespace touchdraw;
using Scripting::MenuRow;

ScriptPage::ScriptPage(const Scripting::MenuPageRef& page, std::string_view language)
  :ref(page), language(language) {
  load();
  }

void ScriptPage::load() {
  auto&      host  = Scripting::ModHost::inst();
  const auto title = page.title;
  host.viewMenu(ref,language,page);
  revision = host.menuRevision();
  // another page of the mod begins at its top
  if(title!=page.title && above<0) {
    offset   = 0;
    selected = 0;
    }
  slider = -1;
  update();
  }

void ScriptPage::standUnder(int rows, int offs) {
  if(above<0)
    selected = -1;
  above  = rows;
  offset = offs-rows;
  }

void ScriptPage::onTick() {
  if(revision!=Scripting::ModHost::inst().menuRevision() && slider<0)
    load();
  }

void ScriptPage::change(const std::string& id, MenuRow::Type type, double value) {
  Scripting::ModHost::inst().changeMenu(ref,id,type,value);
  load();
  }

bool ScriptPage::closeInner() {
  if(!page.back)
    return false;
  Gothic::inst().emitGlobalSound(Gothic::inst().loadSoundFx("MENU_ESC"));
  change("back",MenuRow::Button,0);
  return true;
  }

int ScriptPage::rowAt(float x, float y) const {
  const PanelGeom g(w(),h());
  if(x<0 || x>float(w()) || y<float(g.rowsTop) || y>=float(g.rowsTop+g.rowH*g.visible))
    return -1;
  const int n = offset+int((y-float(g.rowsTop))/float(g.rowH));
  return n>=0 && size_t(n)<page.rows.size() ? n : -1;
  }

void ScriptPage::mobileTouch(float x, float y, int phase) {
  const PanelGeom g(w(),h());
  if(phase==3) {
    slider   = -1;
    dragging = false;
    consumed = false;
    return;
    }
  if(phase==0) {
    slider   = -1;
    dragging = false;
    consumed = false;
    startX   = x;
    startY   = y;
    const int r = rowAt(x,y);
    if(r<0 || page.rows[size_t(r)].type!=MenuRow::Slider || x<float(g.trackX0)-float(h())*0.04f)
      return;
    slider   = r;
    selected = r;
    preview  = float(std::max(0.0,page.rows[size_t(r)].value));
    return;
    }
  if(slider<0)
    return;

  // as in the menus of the game: a swipe up or down scrolls the list, it does not move the slider
  const float dx = std::abs(x-startX);
  const float dy = std::abs(y-startY);
  if(!dragging && dy>float(h())*0.035f && dy>dx) {
    slider = -1;
    return;
    }
  if(dx>float(h())*0.02f && dx>dy*1.25f)
    dragging = true;
  if(dragging || phase==2)
    preview = g.valueAt(x);
  update();
  if(phase==2 && size_t(slider)<page.rows.size()) {
    consumed = true;
    const std::string id = page.rows[size_t(slider)].id;
    slider = -1;
    change(id,MenuRow::Slider,double(preview));
    }
  }

void ScriptPage::mobileTap(float x, float y) {
  if(consumed) {
    consumed = false;
    return;
    }
  const int r = rowAt(x,y);
  if(r<0)
    return;
  const auto row = page.rows[size_t(r)];
  if(row.type==MenuRow::Text || row.type==MenuRow::Slider)
    return;
  selected = r;
  if(row.type==MenuRow::Button) {
    Gothic::inst().emitGlobalSound(Gothic::inst().loadSoundFx("MENU_SELECT"));
    change(row.id,row.type,0);
    return;
    }
  if(row.type==MenuRow::Switch) {
    change(row.id,row.type,row.value>0 ? 0 : 1);
    return;
    }
  const int n = int(row.items.size());
  if(n==0)
    return;
  const PanelGeom g(w(),h());
  const int  now  = int(row.value);
  const bool prev = x<float(g.trackX0+g.trackX1)/2;
  change(row.id,row.type,now<0 ? (prev ? n-1 : 0) : (now+(prev ? n-1 : 1))%n);
  }

void ScriptPage::mobileScroll(float dy) {
  if(slider>=0 || consumed || above>=0)
    return;
  const PanelGeom g(w(),h());
  offset = std::clamp(offset+(dy<0 ? 2 : -2),0,std::max(0,int(page.rows.size())-g.visible));
  update();
  }

void ScriptPage::paintEvent(PaintEvent& e) {
  Painter p(e);
  // the triangles need the place on the screen, see GameMenu::paintPanel
  Point place;
  for(const Widget* wx=this; wx->owner()!=nullptr; wx=wx->owner())
    place += wx->pos();
  Origin originGuard(place);

  const int W = w();
  const int H = h();
  const PanelGeom g(W,H);
  if(above<0) {
    frame(p,Rect(0,0,W,H),1,PanelLine,PanelFill);
    offset = std::clamp(offset,0,std::max(0,int(page.rows.size())-g.visible));
    }

  const auto text = [](const std::string& s) { return Scripting::utf8ToGame(s); };
  if(above<0)
    panelTitle(p,g,W,H,text(page.title.empty() ? ref.label : page.title));

  auto fLabel = fontOf(true, int(float(H)*0.058f),Cream);
  auto fText  = fontOf(true, int(float(H)*0.050f),Grey);
  auto fHint  = fontOf(false,int(float(H)*0.030f),Grey);
  auto fValue = fontOf(false,int(float(H)*0.036f),Gold);

  for(int i=std::max(0,-offset); i<g.visible && size_t(offset+i)<page.rows.size(); ++i) {
    const int   index = offset+i;
    const auto& row   = page.rows[size_t(index)];
    const int   top   = g.rowsTop+i*g.rowH;
    const int   yc    = top+g.rowH/2;

    if(index==selected && row.type!=MenuRow::Text)
      bar(p,1,top,W-2,g.rowH,Color(0.84f,0.70f,0.40f,0.07f));

    // the button and the text have the whole row
    const bool wide  = row.type==MenuRow::Button || row.type==MenuRow::Text;
    const int  right = wide ? g.valueR-int(float(W)*0.03f) : g.trackX0-int(float(W)*0.03f);
    const int  yl    = row.hint.empty() ? yc : yc-int(float(H)*0.018f);
    auto&      f     = row.type==MenuRow::Text ? fText : fLabel;
    f.drawText(p,g.padX,yl+f.pixelSize()/2,fit(f,text(row.label),right-g.padX));
    if(!row.hint.empty())
      fHint.drawText(p,g.padX,yc+int(float(H)*0.034f)+fHint.pixelSize()/2,fit(fHint,text(row.hint),right-g.padX));

    const int  at    = int(row.value);
    const auto value = at>=0 && size_t(at)<row.items.size() ? text(row.items[size_t(at)]) : std::string(at<0 ? "-" : "");
    switch(row.type) {
      case MenuRow::Text:   break;
      case MenuRow::Button: panelButton(p,g,H,yc);                                                    break;
      case MenuRow::Switch: panelSwitch(p,g,fValue,W,H,yc,at>0,value);                                break;
      case MenuRow::Choice: panelChoice(p,g,fValue,H,yc,value);                                       break;
      case MenuRow::Slider: panelSlider(p,g,fValue,H,yc,index==slider ? preview : float(row.value)); break;
      }
    bar(p,g.padX,top+g.rowH-1,W-2*g.padX,1,Hairline);
    }
  if(above<0)
    panelScroll(p,g,W,int(page.rows.size()),offset);
  }

#endif
