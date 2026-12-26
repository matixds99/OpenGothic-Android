#include "cscamera.h"

#include <Tempest/Log>
#include <cassert>
#include "game/definitions/cameradefinitions.h"
#include "utils/dbgpainter.h"
#include "gothic.h"
#include "camera.h"
#include "world/objects/npc.h"

using namespace Tempest;

Vec3 CsCamera::KeyFrame::position(float u) const {
  return ((c[0]*u + c[1])*u + c[2])*u + c[3];
  }

float CsCamera::KeyFrame::arcLength() const {
  float len  = 0;
  Vec3  prev = c[3];
  for(int i=1; i<=100; ++i) {
    Vec3 at = position(float(i)/100.f);
    len += (at-prev).length();
    prev = at;
    }
  return len;
  }


CsCamera::KbSpline::KbSpline(const std::vector<std::shared_ptr<zenkit::VCameraTrajectoryFrame>>& frames, const float duration, std::string_view vobName) {
  keyframe.reserve(frames.size());
  for(auto& f : frames) {
    KeyFrame kF;
    kF.c[3]  = Vec3(f->original_pose[3][0],f->original_pose[3][1],f->original_pose[3][2]);
    kF.at    = Vec3(f->original_pose[2][0],f->original_pose[2][1],f->original_pose[2][2]);
    kF.time  = f->time;
    kF.motionType = f->motion_type;
    if(kF.time<0) {
      Log::e("CsCamera: \"", vobName, "\" - negative frame duration");
      }
    keyframe.push_back(kF);
    }

  const size_t size = keyframe.size();
  for(size_t i=0; i+1<size; ++i) {
    auto& kF0 = i==0 ? keyframe[i+0] : keyframe[i-1];
    auto& kF1 = keyframe[i+0];
    auto& kF2 = keyframe[i+1];
    auto& kF3 = i+2==size ? kF2 : keyframe[i+2];

    auto& p0  = kF0.c[3];
    auto& p1  = kF1.c[3];
    auto& p2  = kF2.c[3];
    auto& p3  = kF3.c[3];

    // two keys at the same time gave 0/0: the position was NaN and the screen black
    const auto part = [](float a, float b) { return b>0.f ? a/b : 0.f; };
    float dt  = kF2.time-kF1.time;
    Vec3  dd  = (p2-p0) * part(dt,kF2.time-kF0.time);
    Vec3  sd  = (p3-p1) * part(dt,kF3.time-kF1.time);

    auto& kF  = keyframe[i];
    kF.c[0] =  2 * p1 - 2*p2 +   dd + sd;
    kF.c[1] = -3 * p1 + 3*p2 - 2*dd - sd;
    kF.c[2] = std::move(dd);
    }

  if(size<2)
    return;

  if(keyframe.front().time!=0) {
    Log::e("CsCamera: \"", vobName, "\" - invalid first frame");
    }
  }

Vec3 CsCamera::KbSpline::position(const uint64_t time) const {
  const float t = float(time)/1000.f;

  if(t>=keyframe.back().time) {
    // duration may be longer then keyframe sequence
    return keyframe.back().position(1.f);
    }

  //TODO: lower bound
  uint32_t n = 0;
  while(n+1<keyframe.size() && t>=keyframe[n+1].time) {
    ++n;
    }

  auto& kF0 = keyframe[n];
  auto& kF1 = keyframe[n+1];
  float u   = (t - kF0.time) / (kF1.time - kF0.time);

  const float k = 1.005f;
  if(kF0.motionType==zenkit::CameraMotion::SLOW && kF1.motionType!=zenkit::CameraMotion::SLOW) {
    // slow -> non-slow = accelerate
    u = std::pow(u, k);
    }
  else if(kF0.motionType!=zenkit::CameraMotion::SLOW && kF1.motionType==zenkit::CameraMotion::SLOW) {
    // non-slow -> slow = deccelerate
    u = std::pow(u, 1.f/k);
    }

  assert(0<=u && u<=1);
  return keyframe[n].position(u);
  }

Vec3 CsCamera::KbSpline::direction(const uint64_t time) const {
  if(keyframe.empty())
    return Vec3();
  const float t = float(time)/1000.f;
  if(keyframe.size()==1 || t>=keyframe.back().time)
    return keyframe.back().at;
  uint32_t n = 0;
  while(n+1<keyframe.size() && t>=keyframe[n+1].time)
    ++n;
  auto&       kF0 = keyframe[n];
  auto&       kF1 = keyframe[n+1];
  const float len = kF1.time-kF0.time;
  const float u   = len>0.f ? std::clamp((t-kF0.time)/len,0.f,1.f) : 0.f;
  return kF0.at + (kF1.at-kF0.at)*u;
  }


CsCamera::CsCamera(Vob* parent, World& world, const zenkit::VCutsceneCamera& cam, Flags flags)
  :AbstractTrigger(parent,world,cam,flags) {
  if(cam.position_count<1 || cam.total_duration<=0)
    return;

  if(cam.trajectory_for==zenkit::CameraCoordinateReference::OBJECT || cam.target_trajectory_for==zenkit::CameraCoordinateReference::OBJECT) {
    Log::d("Object camera not implemented, \"", name() , "\"");
    return;
    }

  duration      = uint64_t(cam.total_duration * 1000.f);
  delay         = uint64_t(cam.auto_untrigger_last_delay * 1000.f);
  autoUntrigger = cam.auto_untrigger_last;
  playerMovable = cam.auto_player_movable;

  posSpline    = KbSpline(cam.trajectory_frames, cam.total_duration, cam.vob_name);
  targetSpline = KbSpline(cam.target_frames, cam.total_duration, cam.vob_name);

  // the start of New Balance (the tower of Xardas): the camera goes round the hero, its keys have no target and no turn. It looked one
  // way all the time, at the walls, and the hero and Xardas were not seen
  if(targetSpline.size()==0 && posSpline.size()>2) {
    const auto& k0 = posSpline.keyframe[0];
    bool same = true;
    wayMin = wayMax = k0.c[3];
    for(auto& k:posSpline.keyframe) {
      same = same && (k.at-k0.at).length()<0.001f;
      wayMin = Vec3(std::min(wayMin.x,k.c[3].x),std::min(wayMin.y,k.c[3].y),std::min(wayMin.z,k.c[3].z));
      wayMax = Vec3(std::max(wayMax.x,k.c[3].x),std::max(wayMax.y,k.c[3].y),std::max(wayMax.z,k.c[3].z));
      }
    const Vec3 size = wayMax-wayMin;
    lookAtMiddle = same && std::max(size.x,size.z)>100.f;
    if(lookAtMiddle)
      Log::d("CsCamera: \"",cam.vob_name,"\" goes round without a target, it looks at the middle of its way");
    }
  }

bool CsCamera::isPlayerMovable() const {
  return playerMovable;
  }

void CsCamera::debugDraw(DbgPainter& p) const {
  static bool dbg = false;
  if(!dbg)
    return;

  if(posSpline.size()<=1)
    return;

  auto at = posSpline.keyframe[0].position(0);
  for(size_t i=1; i<posSpline.size(); ++i) {
    auto& k   = posSpline.keyframe[i];
    p.setPen(Color(0,0,1));
    for(size_t r=0; r<100; ++r) {
      auto  pos = k.position(float(r)/100.f);
      p.drawLine(at, pos);
      at = pos;
      }

    auto  pt = k.position(0);
    float l  = 30;
    p.setPen(Color(1,0,1));
    p.drawLine(pt-Vec3(l,0,0),pt+Vec3(l,0,0));
    p.drawLine(pt-Vec3(0,l,0),pt+Vec3(0,l,0));
    p.drawLine(pt-Vec3(0,0,l),pt+Vec3(0,0,l));
    }
  }

void CsCamera::onTrigger(const TriggerEvent& evt) {
  if(hasTicksEnabled() || posSpline.size()==0)
    return;

  if(auto cs = world.currentCs())
    cs->onUntrigger(evt);

  timeTrigger = world.tickCount();
  world.setCurrentCs(this);
  world.script().dmaCsCamera(true);   // mods of Ikarus and LeGo hook the cameras of the cutscenes
  enableTicks();

  auto& camera = world.gameSession().camera();
  if(!camera.isCutscene()) {
    auto cPos = position();
    camera.setMode(Camera::Mode::Cutscene);
    camera.setPosition(cPos);
    camera.setAngles(spin(cPos));
    }
  }

void CsCamera::onUntrigger(const TriggerEvent& evt) {
  if(!hasTicksEnabled())
    return;
  disableTicks();

  if(world.currentCs()!=this)
    return;

  world.setCurrentCs(nullptr);
  world.script().dmaCsCamera(false);

  auto& camera = world.gameSession().camera();
  camera.setMode(Camera::Mode::Normal);
  if(auto pl = Gothic::inst().player()) {
    camera.reset(pl);
    } else {
    camera.setMarvinMode(Camera::M_Free);
    }

  if(Gothic::inst().isBenchmarkMode())
    Gothic::inst().onBenchmarkFinished();
  }

void CsCamera::tick(uint64_t /*dt*/) {
  const uint64_t time = world.tickCount() - timeTrigger;
  if(time>duration+delay && (autoUntrigger || vobName=="TIMEDEMO")) {
    TriggerEvent e("","",TriggerEvent::T_Untrigger);
    onUntrigger(e);
    return;
    }

  if(time>duration)
    return;

  auto& camera = world.gameSession().camera();
  if(camera.isCutscene()) {
    auto cPos = position();
    camera.setPosition(cPos);
    camera.setAngles(spin(cPos));
    }
  }

Vec3 CsCamera::position() {
  Vec3 pos;
  if(posSpline.size()==1) {
    pos = posSpline.keyframe[0].c[3];
    } else {
    const uint64_t time = std::min(world.tickCount() - timeTrigger, duration);
    pos = posSpline.position(time);
    }
  return pos;
  }

PointF CsCamera::spin(Tempest::Vec3& d) {
  const uint64_t now = std::min(world.tickCount() - timeTrigger, duration);
  if(lookAtMiddle && Camera::unionRuns()) {
    Vec3 at = (wayMin+wayMax)*0.5f;
    at.y = wayMin.y-150.f;
    if(auto pl = Gothic::inst().player()) {
      const Vec3 p = pl->position();
      if(p.x>=wayMin.x && p.x<=wayMax.x && p.z>=wayMin.z && p.z<=wayMax.z)
        at = pl->cameraBone();
      }
    d = at - d;
    }
  else if(targetSpline.size()==0) {
    // no keys of a target: the camera looks as its keys look, as in the original. The camera stands at the position already, so the
    // difference was 0, asin(0/0) NaN, and the picture black (the camera of the start of New Balance)
    const Vec3 at = posSpline.direction(now);
    if(at.length()>0.001f)
      d = at; else
      d = d - Gothic::inst().camera()->originLwc();
    }
  else if(targetSpline.size()==1)
    d = targetSpline.keyframe[0].c[3] - d;
  else if(targetSpline.size()>1) {
    d = targetSpline.position(now) - d;
    }

  // the target at the place of the camera: the angles stay
  const float len = d.length();
  if(!(len>0.001f) || !std::isfinite(len))
    return world.gameSession().camera().viewAngles();

  float k     = 180.f/float(M_PI);
  float spinX = k * std::asin(std::clamp(d.y/len,-1.f,1.f));
  float spinY = 0;
  if(d.x!=0.f || d.z!=0.f)
    spinY = k * std::atan2(d.z,d.x);

  return {-spinX, spinY};
  }
