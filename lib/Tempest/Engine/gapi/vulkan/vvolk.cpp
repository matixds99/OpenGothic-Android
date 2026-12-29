// The pointers of volk (gapi/vulkan/vulkan_sdk.h), built with the same handle types and visibility as their declarations.
#if defined(TEMPEST_BUILD_VULKAN) && defined(TEMPEST_VOLK)
#include "vulkan_sdk.h"

// the system headers of volk.c first: dlopen and the others stay as the system declares them, only the pointers are hidden
#include <dlfcn.h>
#include <stdlib.h>
#include <string.h>

#pragma GCC visibility push(hidden)
#define VOLK_IMPLEMENTATION
#include <volk.h>
#pragma GCC visibility pop
#endif
