#include "modoverlay.h"

#include <Tempest/Application>

#include <algorithm>
#include <cmath>

#include "resources.h"
#include "utils/gthfont.h"

using namespace Tempest;

static constexpr float    Virtual  = 8192.f;
static constexpr uint64_t LifeTime = 500;      // ms, a slow frame does not make the picture blink

ModOverlay& ModOverlay::inst() {
  static ModOverlay m;
  return m;
  }

void ModOverlay::set(const std::string& mod, std::vector<Item>&& items) {
  if(items.empty()) {
    pictures.erase(mod);
    return;
    }
  auto& p = pictures[mod];
  p.time  = Application::tickCount();
  p.items = std::move(items);
  }

void ModOverlay::setScreen(int iw, int ih, const Rect& gap) {
  w    = iw;
  h    = ih;
  free = gap;
  models.clear();
  }

void ModOverlay::setCamera(const Matrix4x4& vp, const Matrix4x4& view) {
  viewProj = vp;
  right    = Vec3(view.at(0,0),view.at(1,0),view.at(2,0));
  }

bool ModOverlay::isFresh(const Picture& p) const {
  return Application::tickCount()-p.time<LifeTime;
  }

float ModOverlay::fontScale() const {
  return std::max(0.1f,std::min(float(w)/800.f,float(h)/600.f));
  }

bool ModOverlay::isGapUsed() const {
  if(free.w<=0 || free.h<=0)
    return false;
  const float sx = float(w)/Virtual, sy = float(h)/Virtual;
  for(auto& [mod,p]:pictures) {
    if(!isFresh(p))
      continue;
    for(auto& i:p.items)
      if(i.font.empty() && !i.inWorld && i.x*sx<float(free.x+free.w) && (i.x+i.w)*sx>float(free.x) &&
         i.y*sy<float(free.y+free.h) && (i.y+i.h)*sy>float(free.y))
        return true;
    }
  return false;
  }

void ModOverlay::paint(Painter& p) {
  for(auto it=pictures.begin(); it!=pictures.end();) {
    if(!isFresh(it->second)) {
      it = pictures.erase(it);
      continue;
      }
    paint(p,it->second.items);
    ++it;
    }
  }

void ModOverlay::paintTalk(Painter& p) {
  std::vector<Item> items;
  for(auto& [mod,pic]:pictures)
    if(isFresh(pic))
      std::copy_if(pic.items.begin(),pic.items.end(),std::back_inserter(items),[](const Item& i){ return i.talk; });
  paint(p,items);
  }

void ModOverlay::paint(Painter& p, const std::vector<Item>& items) {
  const float sx = float(w)/Virtual, sy = float(h)/Virtual;
  for(auto& i:items) {
    float ox = i.x*sx, oy = i.y*sy;
    if(i.inWorld) {
      Vec3  pos = i.at+right*i.side;
      float pw  = 1.f;
      viewProj.project(pos.x,pos.y,pos.z,pw);
      if(pw<=0.f || std::abs(pos.x/pw)>1.3f || std::abs(pos.y/pw)>1.3f)
        continue;
      ox += (0.5f*pos.x/pw+0.5f)*float(w);
      oy += (0.5f*pos.y/pw+0.5f)*float(h);
      }
    const Color color(float((i.color>>16)&0xFF)/255.f,float((i.color>>8)&0xFF)/255.f,float(i.color&0xFF)/255.f,float(i.color>>24)/255.f);
    if(!i.font.empty()) {
      // a copy with another size: Resources::font keeps a font for every size, and the numbers of the damage grow in every frame
      auto fnt = Resources::font(i.font,Resources::FontType::Normal,fontScale()).tinted(color);
      if(i.scale!=1.f)
        fnt.setScale(fontScale()*i.scale);
      fnt.drawText(p,int(ox),int(oy)+fnt.pixelSize(),i.name);
      continue;
      }
    const int  iw  = int(i.w*sx), ih = int(i.h*sy);
    if(!i.model.visual.empty()) {
      if(iw>0 && ih>0) {
        models.push_back(i.model);
        auto& m = models.back();
        m.x = int(ox); m.y = int(oy); m.w = iw; m.h = ih;
        }
      continue;
      }
    if(i.fill) {
      p.setBrush(Brush(color));
      p.drawRect(int(ox),int(oy),iw,ih);
      continue;
      }
    const auto tex = iw>0 && ih>0 ? Resources::loadTexture(i.name) : nullptr;
    if(tex==nullptr)
      continue;
    p.setBrush(Brush(*tex,color,i.add ? Painter::Add : Painter::Alpha));
    p.drawRect(int(ox),int(oy),iw,ih,0,0,tex->w(),tex->h());
    }
  p.setBrush(Color(1.0));
  }
