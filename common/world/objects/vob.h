#pragma once

#include <functional>
#include <string_view>

#include <Tempest/Matrix4x4>
#include <Tempest/Vec>

#include <zenkit/world/VobTree.hh>

class World;
class Serialize;

class Vob {
  public:
    enum Flags:uint8_t {
      None    = 0,
      Startup = 0x1 << 0,
      Static  = 0x1 << 1,
      };
    friend Flags operator | (Flags a, Flags b) { return Flags(uint8_t(a) | uint8_t(b)); }
    friend Flags operator & (Flags a, Flags b) { return Flags(uint8_t(a) & uint8_t(b)); }
    friend Flags operator ~ (Flags a)          { return Flags(~uint8_t(a));             }

    Vob(World& owner);
    Vob(Vob* parent, World& owner, const zenkit::VirtualObject& vob, Flags flags);
    virtual ~Vob();
    static std::unique_ptr<Vob> load(Vob* parent, World& world, const zenkit::VirtualObject& vob, Flags flags);

    void          saveVobTree(Serialize& fin) const;
    virtual void  save(Serialize& fout) const;

    void          loadVobTree(Serialize& fin);
    virtual void  load(Serialize& fin);

    Tempest::Vec3 position() const;
    auto          transform() const -> const Tempest::Matrix4x4& { return pos; }
    void          setGlobalTransform(const Tempest::Matrix4x4& p);

    auto          localTransform() const -> const Tempest::Matrix4x4& { return local; }
    void          setLocalTransform(const Tempest::Matrix4x4& p);
    virtual bool  setMobState(std::string_view scheme, int32_t st);

    virtual bool  isDynamic() const;
    /// A child (direct or not) of a zCMover: it travels together with the mover
    bool          isMoverChild() const;

    /// zCVob.showVisual and the dynamic collision, a script of a mod changes them (CHANGEVOBCOLLISION of CoM)
    virtual void  setVobVisual(bool show, bool collideDynamic);
    /// a script plays or stops an animation of the visual (MOB_StartAnimation and MorphMesh_StartAnimation of CoM)
    virtual bool  setVisualAnim(std::string_view name, bool on) { (void)name; (void)on; return false; }
    /// zCMorphMesh::StartAni of the visual (MORPHMESH_STARTANIMATION of CoM)
    virtual void  startMorphAnim(std::string_view name);
    virtual float extendedSearchRadius() const;
    /// Only zCVob.showVisual of this vob and of all its children, the collision stays as it is (world.vob of the mods)
    void          setShownTree(bool show);

    /// A mod has taken it out of the world with its children (world.remove): it is not seen, touched, used or found any more. The object itself
    /// stays until the world ends: a character or an event may still know it
    void          retire();
    bool          isRetired() const { return retired; }
    /// the numbers of the ones that are taken out, for a savegame; the children of one are not in the list
    void          retiredIds(std::vector<uint32_t>& ids) const;
    /// takes out the ones of such a list (sorted)
    void          retireIds(const std::vector<uint32_t>& ids);

    /// The visuals that a mod asks to hide (VisualFilter) are hidden or shown again: this vob and all its children
    void          applyVisualFilter();
    /// Calls f(name of the visual, hidden by the filter) for the static objects of this vob and its children
    void          visitVisuals(const std::function<void(std::string_view,bool)>& f) const;

  protected:
    virtual void  onRetire() {}
    virtual void  setShown(bool show);
    virtual void  filterVisual();
    virtual void  visualInfo(const std::function<void(std::string_view,bool)>& f) const;

    World&                            world;
    zenkit::VirtualObjectType         vobType     = zenkit::VirtualObjectType::UNKNOWN;
    uint32_t                          vobObjectID = uint32_t(-1);

    virtual void  moveEvent();

  private:
    std::vector<std::unique_ptr<Vob>> child;

    Tempest::Matrix4x4                pos, local;
    Vob*                              parent = nullptr;
    std::string                       registeredName;
    bool                              retired = false;

    void          recalculateTransform();
  };

