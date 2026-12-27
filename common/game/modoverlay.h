#pragma once

#include <Tempest/Matrix4x4>
#include <Tempest/Painter>
#include <Tempest/Vec>

#include <cstdint>
#include <map>
#include <string>
#include <vector>

/// Pictures and texts that the mods put on the screen of the game (screen.draw of the scripts). The coordinates are the ones
/// of the views of the original, 0..8192 in both directions. A mod gives its picture again in every frame: a picture that
/// is not given for a moment is gone, so nothing stays of a mod that has stopped.
class ModOverlay final {
  public:
    static ModOverlay& inst();

    /// a thing as the bag shows it (`model` of screen.draw): the renderer of the bag draws it over the pictures and the texts
    struct Model {
      std::string visual;
      uint32_t    category = 0, flags = 0;
      int         material = 0, rot[3] = {};
      int         x = 0, y = 0, w = 0, h = 0;   // pixels, set by paint()
      };

    struct Item {
      std::string name;                 // the texture, or the text in the code page of the game
      std::string font;                 // a text when there is one
      float       x = 0, y = 0, w = 0, h = 0;
      uint32_t    color = 0xFFFFFFFF;   // ARGB
      bool        add   = false;
      bool        fill  = false;        // no picture, only the color
      bool        talk  = false;        // seen in a conversation and in a cutscene of the touch interface too
      float       scale = 1.f;          // of a text
      // a place in the world: x and y are added to where it is seen, `side` is to the right of the camera (cm)
      bool          inWorld = false;
      Tempest::Vec3 at;
      float         side = 0;
      // a thing in place of a picture: `name` is empty then
      Model         model;
      };

    void set(const std::string& mod, std::vector<Item>&& items);
    /// the size of the window, and the place between the bars of the touch interface (empty: there is none)
    void setScreen(int w, int h, const Tempest::Rect& gap);
    void setCamera(const Tempest::Matrix4x4& viewProj, const Tempest::Matrix4x4& view);
    void paint(Tempest::Painter& p);
    /// only what a mod wants to be seen in a conversation too (`talk`): the messages of a quest
    void paintTalk(Tempest::Painter& p);
    /// the pictures and the texts of a list, at once (a page of the menu that a mod draws)
    void paint(Tempest::Painter& p, const std::vector<Item>& items);
    /// the things that this frame has shown, the list is empty afterwards
    std::vector<Model> takeModels() { return std::move(models); }
    /// something is drawn at the place between the bars
    bool isGapUsed() const;

    int                  width()  const { return w; }
    int                  height() const { return h; }
    const Tempest::Rect& gap()    const { return free; }
    /// the scale of the fonts, as for the views of the scripts of the game
    float                fontScale() const;

  private:
    struct Picture {
      uint64_t          time = 0;
      std::vector<Item> items;
      };
    bool isFresh(const Picture& p) const;

    std::map<std::string,Picture> pictures;
    std::vector<Model>            models;
    Tempest::Rect                 free;
    int                           w = 0, h = 0;
    Tempest::Matrix4x4            viewProj;
    Tempest::Vec3                 right;
  };
