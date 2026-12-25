#pragma once

#include <Tempest/Widget>
#include <Tempest/Texture2d>
#include <Tempest/Timer>
#include <Tempest/Sprite>

#include "graphics/inventoryrenderer.h"
#include "game/inventory.h"
#ifdef OPENGOTHIC_TOUCH_UI
#include "ui/mobilecontrolsmodel.h"
#endif

class Npc;
class Item;
class Inventory;
class Interactive;
class World;
class KeyCodec;

class InventoryMenu : public Tempest::Widget {
  public:
    InventoryMenu(const KeyCodec& key);
    ~InventoryMenu();

    enum class State:uint8_t {
      Closed=0,
      Equip,
      Chest,
      Trade,
      Ransack,
      LockPicking
      };

    enum class LootMode:uint8_t {
      Normal=0,
      Stack,
      Ten,
      Hundred
      };

    enum class DrawPass:uint8_t {
      Back,
      Front
      };

    /// Items of the inventory can be filtered by their kind
    enum Category : int {
      CatAll,
      CatWeapons,
      CatArmor,
      CatJewelry,
      CatMagic,
      CatFood,
      CatPotion,
      CatDocuments,
      CatMisc,
      CatCount
      };

    void  setCategory(int category);
    /// the category by the order of the scripts of CoM (CATINV_ACTIVECATEGORY: 0 all, 1 weapons ... 8 other)
    void  setScriptCategory(int index);
#ifndef OPENGOTHIC_TOUCH_UI
    /// The desktop UI of CoM: the category is shifted with Shift+Left and Shift+Right (Shift+A, Shift+D), its name is a
    /// box next to the gold. The names are in the scripts of the mod (TXT_INV_CAT), without them there are no categories.
    bool  hasCategories() const;
    int   categoryKeyDir(const Tempest::KeyEvent& e) const;
    void  shiftCategory(int dir);
    /// The other keys of the inventory of CoM (CATINV_HANDLEEVENT): Home and End select the first and the last item, with
    /// Shift the first and the last category; the key of the weapon goes to the other list of a chest or of a trade
    bool  catInvKey(const Tempest::KeyEvent& e);
    void  drawCategoryTitle(Tempest::Painter& p, int goldX, int y);
#endif
    int   category() const;

    // --- the categories of a mod (inventory.configure)
    bool  modActive() const;
    /// A tab was chosen, by its place: a category of the mod or of the game
    void  selectTab(int index);
    /// The next or the previous tab
    void  shiftTab(int dir);
    int   tabIndex() const;
    int   tabsCount() const;
    /// Something is in the category, in the list that is used now
    bool  tabHasItems(int index);
    void  pressExtra(int index);
    /// The player types a part of a name
    bool  wantsText() const { return typing; }
    bool  hasSelectedItem();
    const Item* selectedItem();
    bool  canAssignHotbar();
    /// for the checks of the mods console (debug.uiInventory): the state, the category and the items of both lists (JSON)
    std::string debugState() const;
    void  mobileScroll(float dy);
#ifdef OPENGOTHIC_TOUCH_UI
    void  mobileTap(float x, float y);
    void  mobileTouch(float x, float y, int phase);
    bool  mobileTwoLists() const { return pageOth!=nullptr; }
    std::string_view mobileActionLabel();
    Mobile::InventoryTabs mobileTabs() const;
    void  setTouchSprites(const Tempest::Sprite& slot, const Tempest::Sprite& selected) {
      touchSlot     = slot;
      touchSelected = selected;
      }
#endif
    void  close();
    void  open(Npc& pl);
    void  trade(Npc& pl,Npc& tr);
    bool  ransack(Npc& pl,Npc& tr);
    void  open(Npc& pl,Interactive& chest);
    State isOpen() const;
    bool  isActive() const;
    /// Another screen (a document, a video) is shown over the inventory
    void  setCovered(bool c) { covered = c; }
    bool  isCovered() const { return covered; }
    void  onWorldChanged();

    void  tick(uint64_t dt);
    void  draw(Tempest::Encoder<Tempest::CommandBuffer>& cmd);
    void  paintNumOverlay(Tempest::PaintEvent& e);
    bool  hasSearch() const { return !search.empty() || typing; }

    void  keyDownEvent  (Tempest::KeyEvent&   e) override;
    void  keyRepeatEvent(Tempest::KeyEvent&   e) override;
    void  keyUpEvent    (Tempest::KeyEvent&   e) override;

  protected:
    void  paintEvent     (Tempest::PaintEvent& e) override;

    void  mouseDownEvent (Tempest::MouseEvent& event) override;
    void  mouseUpEvent   (Tempest::MouseEvent& event) override;
    void  mouseWheelEvent(Tempest::MouseEvent& event) override;

  private:
    struct Page;
    struct InvPage;
    struct TradePage;
    struct RansackPage;

    struct PageLocal final {
      size_t                  sel    = 0;
      size_t                  scroll = 0;
      float                   scrollPx = 0;   // touch lists are scrolled by pixels, scroll is the first visible row
      };

    const KeyCodec&           keycodec;

    const Tempest::Texture2d* tex =nullptr;
    const Tempest::Texture2d* slot=nullptr;
    const Tempest::Texture2d* selT=nullptr;
    const Tempest::Texture2d* selU=nullptr;

    State                     state      =State::Closed;
    Npc*                      player     =nullptr;
    Npc*                      trader     =nullptr;
    Interactive*              chest      =nullptr;

    std::unique_ptr<Page>     pageOth, pagePl;
    std::weak_ptr<zenkit::IItem> infoItem;
    int                       modCategory[2] = {-1,-1};   // of the other list and of the player's one, by the place of the tab
    std::string               search, searchKey;          // what the player has typed (the code page of the game), and as it is compared
    bool                      typing = false;
    std::vector<bool>         filled;                     // tabHasItems
    uint64_t                  filledAt = 0;
    PageLocal                 pageLocal[2];

    uint8_t                   page       =0;
    bool                      covered    =false;
    Tempest::Timer            takeTimer;
    size_t                    takeCount  =0;
    bool                      keyFromTouch=false;   // the key that has started the transfer is a tap of the touch screen
    LootMode                  lootMode   =LootMode::Normal;
    InventoryRenderer         renderer;

    size_t                    columsCount = 5;
    int32_t                   scrollDelta = 0;

#ifdef OPENGOTHIC_TOUCH_UI
    static constexpr size_t   TouchColumns = 3;
    Tempest::Sprite           touchSlot, touchSelected;

    /// Dragging of a list with a finger
    struct TouchDrag final {
      bool                    active      = false;
      uint8_t                 list        = 0;     // index of pageLocal
      float                   startY      = 0;
      float                   startScroll = 0;     // in pixels
      };
    Tempest::Rect             touchClip;
    TouchDrag                 touchDrag;

    PageLocal*                touchList(float x, float y, const Page*& list, uint8_t& index);
    float                     touchMaxScroll(const Page& list) const;

    float                     touchUnit() const;
    float                     touchTextScale() const; // text is larger than on desktop, it is read from a phone
    Mobile::InventoryLayout   touchLayout() const;
    bool                      touchHit(float x, float y, uint8_t& list, int& column, int& row) const;
    void                      drawAllTouch(Tempest::Painter& p, Npc& player, DrawPass pass);
    void                      drawTouchHeader(Tempest::Painter& p, std::string_view title, const Mobile::Rect& r);
    void                      drawScrollHints(Tempest::Painter& p, const Page& inv, const PageLocal& sel, const Mobile::Rect& r);
    void                      drawInfoTouch(Tempest::Painter& p);
#endif

    size_t                    rowsCount() const;

    Tempest::Size             slotSize() const;
    int                       infoHeight() const;
    size_t                    pagesCount() const;

    const Page&               activePage();
    PageLocal&                activePageSel();

    void          adjustScrollRows();
    void          processMove(Tempest::KeyEvent& e);
    void          moveLeft(bool usePage);
    void          moveRight(bool usePage);
    void          moveUp();
    void          moveDown();

    void          onItemAction(uint8_t slotHint);
    void          startTakeTimer();
    void          onTakeStuff();
    void          adjustScroll();
    void          syncScriptCategory(bool reset);
    void          applyModCategory(bool reset);
    void          setSearch(std::string text);
    bool          typeKey(Tempest::KeyEvent& e);
    std::string_view tabTitle() const;
    /// the weapon that is worn, for the comparison with this one; nullptr: nothing to compare
    const Item*   wornLike(const Item& it);
    void          drawModSlot(Tempest::Painter& p, const std::string& image, int x, int y);
    void          drawTip(Tempest::Painter& p, const Item& it, int x, int y);
    void          drawPanel(Tempest::Painter& p, int x, int y, int w, int h);
    void          updateItemInfo(const Item& item);
    void          drawAll   (Tempest::Painter& p, Npc& player, DrawPass pass);
    void          drawItems (Tempest::Painter& p, DrawPass pass, const Page &inv, const PageLocal &sel, int x, int y, int wcount, int hcount);
    void          drawSlot  (Tempest::Painter& p, DrawPass pass, const Inventory::Iterator& it,
                             const Page& page, const PageLocal &sel, int x, int y, size_t id);
    void          drawIcons (Tempest::Painter& p, const Item& it, const Page& page, int x, int y, bool behind);
    void          drawLabel (Tempest::Painter& p, const Item& it, int x, int y, bool selected);
    bool          isUsedAmmo(const Item& it, const Page& page) const;
    void          drawGold  (Tempest::Painter& p, Npc &player, int x, int y);
    void          drawHeader(Tempest::Painter& p, std::string_view title, int x, int y);
    void          drawInfo  (Tempest::Painter& p);
  };
