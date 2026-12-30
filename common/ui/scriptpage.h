#pragma once

#include <Tempest/Widget>

#include <string>

#include "scripting/modhost.h"

/// A page of a mod in the options of the game (menu.page of the scripts): the mod says what the rows are, see api_menu.cpp
class ScriptPage : public Tempest::Widget {
  public:
    ScriptPage(const Scripting::MenuPageRef& page, std::string_view language);

    void onTick();
    /// the button "back" inside of the page, false: the options are left
    bool closeInner();
    /// phase: 0 - down, 1 - move, 2 - up, 3 - cancel
    void mobileTouch(float x, float y, int phase);
    void mobileTap(float x, float y);
    void mobileScroll(float dy);

    /// The rows stand under `rows` other ones, in the panel of a menu of the game that draws the rest and scrolls (`offset`)
    void standUnder(int rows, int offset);
    int  rowCount() const { return int(page.rows.size()); }
    bool isHeld()   const { return slider>=0 || consumed; }

  protected:
    void paintEvent(Tempest::PaintEvent& event) override;

  private:
    void load();
    void change(const std::string& id, Scripting::MenuRow::Type type, double value);
    int  rowAt(float x, float y) const;

    Scripting::MenuPageRef ref;
    std::string            language;
    Scripting::MenuPage    page;
    uint64_t               revision = 0;
    int                    offset   = 0;
    int                    selected = 0;
    int                    above    = -1;      // the rows of the game above these ones, -1: the page has a panel of its own

    int                    slider   = -1;      // the row of the slider under the finger
    float                  preview  = 0;
    float                  startX   = 0, startY = 0;
    bool                   dragging = false;
    bool                   consumed = false;   // the finger has moved a slider, it is not a tap
  };
