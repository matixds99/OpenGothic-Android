#pragma once

#include <Tempest/Matrix4x4>
#include <zenkit/vobs/MovableObject.hh>

#include "graphics/mesh/animationsolver.h"
#include "graphics/objvisual.h"
#include "world/triggers/abstracttrigger.h"
#include "game/inventory.h"
#include "utils/keycodec.h"
#include "vob.h"
#include "scripting/engineplace.h"

class Npc;
class World;
class Trigger;

class Interactive : public Vob {
  public:
    enum Anim : int8_t {
      In        =  1,
      Active    =  0,
      Out       = -1,

      ToStand   = 10,
      FromStand = 11,
      };

    Interactive(Vob* parent, World& world, const zenkit::VMovableObject& vob, Flags flags);

    void                load(Serialize& fin) override;
    void                save(Serialize& fout) const override;
    void                postValidate();

    void                drawVobBox(DbgPainter& p) const;
    void                drawVobRay(DbgPainter& p, const Npc& npc) const;

    void                resetPositionToTA(int32_t state);
    void                updateAnimation(uint64_t dt);
    void                tick(uint64_t dt);
    void                onKeyInput(KeyCodec::Action act);

    std::string_view    tag() const;
    /// zCModel::StartAni of the model of the mob: a script of a mod moves the pieces of a board, the dice, the cups
    bool                startModelAnim(std::string_view name);
    std::string_view    focusName() const;
    /// the constant of the name in the focus (MOB_CHANGEFOCUSNAME of the scripts: oCMob.name)
    void                setFocusName(std::string_view sym) { focName = sym; }
    bool                checkMobName(std::string_view dest) const;
    /// zCVob::SetVobName: the plugin of New Balance keeps the ore of a vein in the name. The world finds the mob by its old name
    void                setVobName(std::string_view n) { vobName = n; }
    std::string_view    ownerName() const;

    bool                overrideFocus() const;

    Tempest::Vec3       displayPosition() const;
    std::string_view    displayName() const;

    auto                bBox() const -> const Tempest::Vec3*;

    int32_t             stateId() const { return state; }
    int32_t             stateCount() const { return stateNum; }
    bool                setMobState(std::string_view scheme,int32_t st) override;
    void                emitTriggerEvent(TriggerEvent::Type type, const Npc& npc) const;
    void                emitSoundEffect(std::string_view sound, float range, bool freeSlot);
    std::string_view    schemeName() const;
    std::string_view    posSchemeName() const;

    bool                isContainer() const;
    bool                isDoor() const;
    bool                isTrueDoor(const Npc& npc) const;
    bool                isLadder() const;
    std::string_view    pickLockCode() const { return pickLockStr; }
    std::string_view    keyName() const { return keyInstance; }
    /// the function of the scripts without the state: "USEBOOK" of USEBOOK_S1
    std::string_view    stateFunction() const { return onStateFunc; }
    /// the mob for the hooks of the plugins (oCMobInter of the original): its name, scheme, state, number of the states, the
    /// function of the states, the condition, the item to use, the target, the focus name, the key, the code of the lock and its
    /// class (MOB_ARGS), then `more`
    std::vector<Scripting::Place::Arg> placeArgs(std::initializer_list<Scripting::Place::Arg> more = {}) const;
    static constexpr const char* MOB_ARGS = "text,text,int,int,text,text,text,text,text,text,text,text";
    /// oCMobLockable::SetKeyInstance and SetLocked
    void                setKeyName(std::string_view item) { keyInstance = item; }
    void                setLocked(bool lock);
    void                setAsCracked(bool c) { isLockCracked = c; }
    void                setPickLockCode(std::string_view s) { pickLockStr = s; }
    bool                isCracked() const { return isLockCracked; }
    bool                isLocked() const { return (isContainer() || isDoor()) && locked && !isLockCracked; }
    uint32_t            pickLockProgress() const { return compatPickLockProgress; }
    void                setPickLockProgress(uint32_t count);
    bool                needToLockpick(const Npc& pl) const;
    /// A chest that can be emptied without opening it: the lock is open (or the player has the key, it is used then), and nothing happens
    /// in the world when it opens
    /// (`withFunction`: a function of the scripts may run then, callOpenFunction does it)
    bool                isOpenForLoot(Npc& pl, bool withFunction=false);
    void                callOpenFunction(Npc& pl);
    /// nothing happens in the world when it opens
    bool                isOpenPlain() const { return triggerTarget.empty() && onStateFunc.empty(); }

    Inventory&          inventory();
    void                setSlotItem(MeshObjects::Mesh&& itm, std::string_view slot);

    uint32_t            stateMask() const;

    bool                canSeeNpc(const Npc &npc, bool freeLos) const;
    Tempest::Vec3       nearestPoint(const Npc& to) const;

    bool                isAvailable() const;
    bool                isStaticState() const;
    bool                isDetachState(const Npc& npc) const;
    bool                canQuitAtState(const Npc& npc, int32_t state) const;
    bool                attach(Npc& npc);
    bool                detach(Npc& npc, bool quick);
    bool                isAttached(const Npc& to);

    auto                animNpc(const AnimationSolver &solver, Anim t) const -> const Animation::Sequence*;
    void                marchInteractives(DbgPainter& p) const;

  protected:
    enum Phase : uint8_t {
      NotStarted = 0,
      Started    = 1,
      Quit       = 2,
      };

    struct Pos final {
      std::string         name;
      Npc*                user       = nullptr;
      Phase               started    = NotStarted;
      bool                attachMode = false;
      size_t              nodeId     = 0;

      Tempest::Matrix4x4  pos;

      std::string_view    posTag() const;
      bool                isAttachPoint() const;
      bool                isDistPos() const;
      };

    Tempest::Vec3       nodePosition(const Npc* npc, const Pos &to) const;
    Tempest::Matrix4x4  nodeTranform(const Npc* npc, const Pos &to) const;
    Tempest::Matrix4x4  mapBone(std::string_view nodeName) const;

    void                moveEvent() override;
    void                setVobVisual(bool show, bool collideDynamic) override;
    bool                setVisualAnim(std::string_view name, bool on) override;
    void                setShown(bool show) override;
    void                startMorphAnim(std::string_view name) override;
    float               extendedSearchRadius() const override;
    virtual void        onStateChanged(){}

  private:
    void                setVisual(const zenkit::VirtualObject& vob);
    void                invokeStateFunc(Npc &npc);
    void                callStateFunc(Npc& npc, int32_t st);
    void                implTick(Pos &p);
    void                implQuitInteract(Pos &p);
    bool                setPos(Npc& npc, const Tempest::Vec3& pos);
    void                setDir(Npc& npc,const Tempest::Matrix4x4& mt);
    bool                attach(Npc& npc,Pos& to);
    bool                implAttach(Npc& npc, Pos& to, const Tempest::Vec3& mv, const Tempest::Matrix4x4& mat);
    void                implAddItem(std::string_view name);
    void                autoDetachNpc();
    void                implChState(bool next);
    bool                checkUseConditions(Npc& npc);

    auto                setAnim(Anim t) -> const Animation::Sequence*;
    bool                setAnim(Npc* npc, Anim dir);
    void                setState(int st);

    template<class P, class Inter>
    static P*           findNearest(Inter& in, const Npc& to);

    const Pos*          findNearest(const Npc& to) const;
    Pos*                findNearest(const Npc& to);
    const Pos*          findFreePos() const;
    Pos*                findFreePos();
    float               qDistTo(const Npc &npc, const Pos &to) const;

    std::string         vobName;
    std::string         focName;
    std::string         mdlVisual;
    Tempest::Vec3       bbox[2]={};
    std::string         owner;
    bool                focOver=false;
    bool                showVisual=true;
    Tempest::Vec3       displayOffset;
    // oCMobInter
    int                 stateNum=0;
    std::string         triggerTarget;
    std::string         useWithItem;
    std::string         conditionFunc;
    std::string         onStateFunc;
    bool                rewind = false;
    //  oCMobContainer
    bool                locked=false;
    std::string         keyInstance;
    std::string         pickLockStr;
    Inventory           invent;
    // oCMobLadder
    int                 stepsCount = 0;

    int32_t             state         = -1;
    bool                reverseState  = false;
    bool                loopState     = false;
    bool                isLockCracked = false;
    uint32_t            compatPickLockProgress = 0;

    uint64_t            waitAnim      = 0;
    bool                animChanged   = false;

    std::vector<Pos>    attPos;
    ObjVisual           visual;
  };
