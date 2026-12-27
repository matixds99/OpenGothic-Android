#pragma once

#include <Tempest/Device>
#include <Tempest/Matrix4x4>

#include <cstdint>
#include <string_view>

#include "meshobjects.h"
#include "sceneglobals.h"
#include "visualobjects.h"

class Item;

class InventoryRenderer {
  public:
    InventoryRenderer();

    void draw(Tempest::Encoder<Tempest::CommandBuffer>& cmd);

    void reset(bool full=false);
    bool isEmpty() const { return items.empty(); }
    /// what a thing looks like: the mesh and its place in a slot come from these fields of the scripts
    struct Look {
      std::string_view visual;
      uint32_t         mainFlag = 0, flags = 0;
      int32_t          material = 0, rotX = 0, rotY = 0, rotZ = 0;
      };
    void drawItem(int x, int y, int w, int h, const Look &item, const Tempest::Rect* clip=nullptr);
    /// clip: only this part of the screen is drawn
    void drawItem(int x, int y, int w, int h, const Item &item, const Tempest::Rect* clip=nullptr);

  private:
    struct PerFrame {
      Tempest::Matrix4x4 mvp;
      };

    struct Itm {
      MeshObjects::Mesh  mesh;
      Tempest::Matrix4x4 viewMat;
      int x=0, y=0, w=0, h=0;
      bool           clipped=false;
      Tempest::Rect  clip;
      };

    SceneGlobals     scene;
    VisualObjects    visual;
    MeshObjects      itmGroup;
    std::vector<Itm> items;
  };

