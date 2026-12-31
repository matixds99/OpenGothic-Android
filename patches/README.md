# Local patches of the submodules

`lib/ZenKit` is the upstream GothicKit/ZenKit, OpenGothic needs some changes that are not in it yet, among them:

- `DaedalusVm::invoke_function` - a call of a function with the arguments already on the stack (`AI_Function`, `debug.call`);
- `DaedalusVm::pop_int` accepts an instance and returns the index of its symbol, as the original engine does (the destructor
  `Bar_Delete(var int)` of LeGo is called with an instance);
- `INpc::compat_focus_vob` / `compat_interact_mob` - the members of oCNpc that C_NPC does not have.
- An `*eventTag` with an unknown name keeps the name (`MdsEventTag::slot` of the type `UNKNOWN`): a plugin of Union knows it
- `zCVobWaypoint:zCVob`, a way point that was written as an object (a part of the world of New Balance), is read as a `zCVobSpot`: a point with a name
  (`zCModel::DoAniEvents`).
- `DaedalusScript::add_symbol`, `rename_symbol`, `set_symbol_address`, `set_symbol_parent`, `set_symbol_flags`, `code`, `set_code`,
  `truncate_symbols` - new symbols and code in a loaded DAT, for the bridge `parser` of the scripts of the plugins of Union (zParserExtender,
  Ninja; `common/scripting/game/game_parser.cpp`). The engine calls them only for a mod that asks: the DAT is loaded as before.
- `ReadArchiveBinary::read_header` skips one empty line after the header and not all of them: the data may begin with a byte `0x0A`. A world with 10, 266, 522... materials lost the first byte of their count, and the wrong one (about 1.3 billion) took 200 GB of memory while it was loaded (Chronicles of Myrtana). `Mesh::load` checks the counts of a chunk against its size, so a damaged world is an error and not the end of the memory. Test: `tests/zenkit_mesh_test.cpp`.

CMake applies the patch by itself (`cmake/zenkitpatch.cmake`, before ZenKit is added): a clean clone, the Android build and the CI need nothing more. A tree that has it already is left alone. By hand (the patch fails when it was applied already):

```bash
git -C lib/ZenKit apply --ignore-whitespace ../../patches/zenkit-opengothic.patch
```

Make the patch again after a change in the submodule: `git -C lib/ZenKit diff > patches/zenkit-opengothic.patch`.

## Tempest

`lib/Tempest` is the upstream Try/Tempest. `patches/tempest-opengothic.patch` is about the creation of the Vulkan pipelines, a crash on Mali (Pixel 9, `hardened_malloc: detected write after free` in `vkCreateComputePipelines`):

- `VCompPipeline` destroyed the pipeline layout when the driver refused the pipeline, but the layout belongs to `VPsoLayoutCache` and the other pipelines use it: it was freed and handed out again;
- no pipeline derivatives (`ALLOW_DERIVATIVES`, `DERIVATIVE_BIT`): the bindless variants (update-after-bind) were derived from a base pipeline, Arm advises against it and it brings nothing;
- `VDevice::pipelineSync`: one pipeline is compiled at a time (the compilation of the shaders runs on a thread of its own while the others create objects).

A second change is about null descriptors (a crash of the intro on Mali-G720, `vkUpdateDescriptorSets` in `VDescriptorArray::populate`): `DrawBuckets::updateBindlessArrays` rounds the arrays up to 1024 and the rest is `nullptr`, and Tempest wrote `VK_NULL_HANDLE` for them. That is allowed with the feature `nullDescriptor` of VK_EXT_robustness2 only, but `hasRobustness2` was set by the presence of the extension. Now `props.nullDescriptor` is the feature itself, and without it the empty slots (of textures and of buffers) get a real 1x1 image (`VDevice::dummyTexture`) or the dummy buffer.

A third change is one word: `Painter::Add` (`Engine/graphics/builtin.cpp`) takes the source with its alpha (`SrcAlpha`, `One`), as the additive windows of the original. With `One` the clear parts of a picture added their color, and a window of New Balance was a white rectangle.

A small one in `sound.cpp`: a gap in an OGG file (`OV_HOLE`) is passed over, the file was refused (two spells of New Balance were mute).

CMake applies it (`cmake/tempestpatch.cmake`, before Tempest is added), as for ZenKit. By hand: `git -C lib/Tempest apply --ignore-whitespace ../../patches/tempest-opengothic.patch`; make it again with `git -C lib/Tempest diff > patches/tempest-opengothic.patch`.

`patches/tempest-gpu-driver.patch` comes after it, a patch of its own so that a tree with the first one only gets it too: on Android Vulkan goes through volk (`lib/volk`, the tag of the Vulkan SDK of the headers), so `VulkanApi` picks the `libvulkan.so` at run time. When the application names a custom driver in the environment (`TEMPEST_VK_DRIVER_DIR`, `TEMPEST_VK_DRIVER_NAME`, `TEMPEST_VK_HOOK_DIR`, set by `GpuDriver.java`), libadrenotools (`lib/libadrenotools`, arm64) loads it, Turnip on Adreno; otherwise, or when it fails, the driver of the phone. The driver that answers is written to `TEMPEST_VK_DRIVER_STATUS`. The pointers of volk are hidden, so the `libvulkan.so` that hwui loads into the process never takes their place. Make it again with the four files of the change: `Engine/CMakeLists.txt`, `Engine/gapi/vulkanapi.cpp`, `Engine/gapi/vulkan/vulkan_sdk.h` and the new `Engine/gapi/vulkan/vvolk.cpp`.

## New Balance installer

`nb-installer.py` is a self-contained patch with the unpacker of the New Balance installer (`docs/NB_INSTALLER.md`): it carries
its files inside and applies them to another checkout of an OpenGothic Android launcher without git. It is not applied by CMake.

```bash
python3 patches/nb-installer.py path/to/project            # or without the path, in the project folder
python3 patches/nb-installer.py path/to/project --dry-run  # only tells what it would change
```

After a change of those files, `python3 tools/make_nb_installer_patch.py` refreshes the files inside it.
