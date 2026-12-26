#pragma once

#include <cstdint>
#include <memory>

/// The scripts of Ikarus and LeGo (Mem32, common/game/compatibility) and the plugins of Union (GuestMem, common/union) in one
/// address space, as in the process of the original game: each side has addresses of its own, and an address of the other side
/// goes to the other side. A pointer means the same thing to both. See docs/IKARUS.md#the-addresses.
///
///   0x00000000..0x00400000  the plugins: the empty page, VirtualAlloc of the hooks near the code
///   0x00400000..0x01000000  the image of the program of the game: the addresses that Ikarus has pinned (the globals of the engine
///                           that OpenGothic answers) are of Ikarus, the rest is the program of the player in the memory of the
///                           plugins (with what the .patch files have changed)
///   0x01000000..0x0F000000  Ikarus: MEM_Alloc, the symbols, the handles of the characters and the items
///   0x0F000000..0x30000000  the plugins: the stack, the DLLs, their heap
///   0x30000000..0x6FFF0000  Ikarus
///   0x6FFF0000..            the plugins: the thunks of Windows and of the engine, the TEB
namespace SharedMemory {

using ptr32_t = uint32_t;

inline constexpr ptr32_t ImageBegin = 0x00400000;
inline constexpr ptr32_t ImageEnd   = 0x01000000;
inline constexpr ptr32_t IkarusLow  = 0x01000000, IkarusLowEnd  = 0x0F000000;
inline constexpr ptr32_t IkarusHigh = 0x30000000, IkarusHighEnd = 0x6FFF0000;
inline constexpr ptr32_t PageSize   = 0x1000;       // every border above is on a page: a piece within a page has one owner

enum class Owner : uint8_t {
  Plugins,
  Image,
  Ikarus,
  };

constexpr Owner ownerOf(ptr32_t a) {
  if(a<ImageBegin)
    return Owner::Plugins;
  if(a<ImageEnd)
    return Owner::Image;
  if(a<IkarusLowEnd)
    return Owner::Ikarus;
  if(a<IkarusHigh)
    return Owner::Plugins;
  if(a<IkarusHighEnd)
    return Owner::Ikarus;
  return Owner::Plugins;
  }

/// The memory of one side as the other one sees it. A side answers false where it has nothing, or where it does not let the other
/// one in now (another thread).
struct Side {
  virtual ~Side() = default;
  virtual bool read (ptr32_t address, void* dst, uint32_t size) = 0;
  virtual bool write(ptr32_t address, const void* src, uint32_t size) = 0;
  virtual bool has  (ptr32_t address, uint32_t size) = 0;
  };

/// The owners set their side and take it away (drop only takes the side that is set). A call of the other side waits for a call
/// that goes on, so a side is not taken away in the middle of it.
void setIkarus  (Side* s);
void dropIkarus (Side* s);
void setPlugins (Side* s);
void dropPlugins(Side* s);

bool ikarusRead  (ptr32_t address, void* dst, uint32_t size);
bool ikarusWrite (ptr32_t address, const void* src, uint32_t size);
bool ikarusHas   (ptr32_t address, uint32_t size);
bool pluginsRead (ptr32_t address, void* dst, uint32_t size);
bool pluginsWrite(ptr32_t address, const void* src, uint32_t size);
bool pluginsHas  (ptr32_t address, uint32_t size);

/// One object for both: the object that the plugins have for a character of the game is its pointer for Ikarus too
/// (MEM_InstToPtr), and MEM_PtrToInst of that address is the character. `key` is the instance of the scripts (its
/// zenkit::DaedalusInstance), `life` keeps track of it. Address 0 takes the object away.
void     bind(const void* key, const std::weak_ptr<void>& life, ptr32_t address);
/// 0 when the plugins have no object for it
ptr32_t  addressOf(const void* key);
/// the instance whose object begins at the address, null if none
auto     instanceAt(ptr32_t address) -> std::shared_ptr<void>;
/// the process of the plugins has ended: its objects are gone
void     unbindAll();
size_t   boundCount();

}
