#pragma once

#define VK_DEFINE_NON_DISPATCHABLE_HANDLE(object) typedef uint64_t object;
#include <vulkan/vulkan.h>

#if defined(TEMPEST_VOLK)
// Android: the functions of Vulkan are pointers that volk fills from the libvulkan.so picked at run time (VulkanApi: the system
// one, or a custom driver loaded by libadrenotools). Hidden, so the functions of the system libvulkan.so of the process (hwui
// loads it) never take the place of these pointers.
#pragma GCC visibility push(hidden)
#include <volk.h>
#pragma GCC visibility pop
#endif
