#pragma once

#include "touchdraw.h"

/// The rows of a panel of the options on a phone: a switch, a slider, a list of choices. The menus of the scripts of the game
/// (gamemenu_options.cpp) and the pages of the mods (scriptpage.cpp) are drawn with them.
namespace touchdraw {

inline const Color Track(0.26f,0.31f,0.36f,0.95f);
inline const Color Knob (0.98f,0.92f,0.76f,1.00f);

struct PanelGeom {
  int rowsTop = 0, rowH = 1, visible = 1, padX = 0, trackX0 = 0, trackX1 = 0, valueR = 0;

  PanelGeom() = default;
  PanelGeom(int w, int h) {
    const float W = float(w);
    const float H = float(h);
    rowH    = std::max(1,int(H*0.113f));
    rowsTop = int(H*0.19f);
    visible = std::max(1,int((H-float(rowsTop)-H*0.03f)/float(rowH)));
    padX    = int(W*0.052f);
    trackX0 = int(W*0.566f);
    trackX1 = int(W*0.876f);
    valueR  = int(W*0.95f);
    }

  float valueAt(float px) const { return std::clamp((px-float(trackX0))/float(std::max(1,trackX1-trackX0)),0.f,1.f); }
  };

inline void panelTitle(Painter& p, const PanelGeom& g, int w, int h, const std::string& title) {
  auto f = fontOf(true,int(float(h)*0.092f),Cream);
  f.drawText(p,g.padX,int(float(h)*0.074f)+f.pixelSize()/2,fit(f,title,w-2*g.padX));
  }

inline void panelSlider(Painter& p, const PanelGeom& g, const GthFont& f, int h, int yc, float value) {
  const int   th  = std::max(2,int(float(h)*0.0075f));
  const float v   = std::clamp(value,0.f,1.f);
  const int   len = g.trackX1-g.trackX0;
  bar(p,g.trackX0,yc-th/2,len,th,Track);
  bar(p,g.trackX0,yc-th/2,int(float(len)*v),th,Gold);
  disc(p,float(g.trackX0)+float(len)*v,float(yc),float(h)*0.017f,Knob);

  const std::string num = std::to_string(int(v*100.f+0.5f))+"%";
  f.drawText(p,g.valueR-f.textSize(num).w,yc+f.pixelSize()/2,num);
  }

inline void panelSwitch(Painter& p, const PanelGeom& g, const GthFont& f, int w, int h, int yc, bool on, const std::string& text) {
  const int   pw   = int(float(h)*0.086f);
  const int   ph   = int(float(h)*0.03f);
  const int   px   = g.trackX0;
  const float rr   = float(ph)/2;
  const Color fill = on ? Gold : Color(0.19f,0.24f,0.29f,1.f);
  bar(p,px+int(rr),yc-ph/2,pw-int(rr)*2,ph,fill);
  disc(p,float(px)+rr,float(yc),rr,fill);
  disc(p,float(px+pw)-rr,float(yc),rr,fill);
  disc(p,on ? float(px+pw)-rr : float(px)+rr,float(yc),rr*0.72f,on ? Knob : Grey);
  const int tx = px+pw+int(float(w)*0.03f);
  f.drawText(p,tx,yc+f.pixelSize()/2,fit(f,text,g.valueR-tx));
  }

inline void panelChoice(Painter& p, const PanelGeom& g, const GthFont& f, int h, int yc, const std::string& text) {
  const float ch  = float(h)*0.03f;
  const float th  = std::max(2.f,float(h)*0.0035f);
  const float mid = float(g.trackX0+g.trackX1)/2;
  chevron(p,float(g.trackX0)+ch*0.5f,float(yc),ch,th,false,Gold);
  chevron(p,float(g.trackX1)-ch*0.5f,float(yc),ch,th,true,Gold);
  const auto shown = fit(f,text,g.trackX1-g.trackX0-int(ch*3));
  f.drawText(p,int(mid)-f.textSize(shown).w/2,yc+f.pixelSize()/2,shown);
  }

/// a button that opens a page
inline void panelButton(Painter& p, const PanelGeom& g, int h, int yc) {
  chevron(p,float(g.valueR),float(yc),float(h)*0.034f,std::max(2.f,float(h)*0.0035f),true,Gold);
  }

inline void panelScroll(Painter& p, const PanelGeom& g, int w, int rows, int offset) {
  if(rows<=g.visible)
    return;
  const int bw = std::max(3,int(float(w)*0.004f));
  const int ah = g.rowH*g.visible;
  const int bh = std::max(bw*4,int(float(ah)*float(g.visible)/float(rows)));
  const int by = g.rowsTop+int(float(ah-bh)*float(offset)/float(rows-g.visible));
  bar(p,w-bw-4,by,bw,bh,Gold);
  }

}
