# Local patches of the submodules

`lib/ZenKit` is the upstream GothicKit/ZenKit, OpenGothic needs three changes that are not in it yet:

- `DaedalusVm::invoke_function` - a call of a function with the arguments already on the stack (`AI_Function`, `debug.call`);
- `DaedalusVm::pop_int` accepts an instance and returns the index of its symbol, as the original engine does (the destructor
  `Bar_Delete(var int)` of LeGo is called with an instance);
- `INpc::compat_focus_vob` / `compat_interact_mob` - the members of oCNpc that C_NPC does not have.
- `oCNpcEx` / `oCItemEx` of Union (saves of New Balance and other mods) are read as `oCNpc` / `oCItem`: the import of original saves (`docs/ORYGINALNE_ZAPISY.md`).
- `zCVobWaypoint` (a waypoint of Spacer saved as an object, in the parts of the world of New Balance) is read as `zCVobSpot` - a free point with its name.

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

The third change is in `Engine/cmake/TempestAndroid.cmake`: the generated Android project gets a `gradle.properties` with `android.useAndroidX=true`, because OkHttp (a dependency of the Steam login) brings AndroidX libraries and AGP refuses to build without it.

CMake applies it (`cmake/tempestpatch.cmake`, before Tempest is added), as for ZenKit. By hand: `git -C lib/Tempest apply --ignore-whitespace ../../patches/tempest-opengothic.patch`; make it again with `git -C lib/Tempest diff > patches/tempest-opengothic.patch`.

The fourth change is in `Engine/system/api/androidapi.cpp/.h` and `Engine/gapi/vulkan/vswapchain.cpp/.h` (NB fix 73): the game survives the background of Android (a message, another application, the home screen). Before, `APP_CMD_TERM_WINDOW` closed the game (and it crashed in `MainWindow::tick` while closing). Now the window of Tempest is a tag and the native window behind it changes: it goes away in the background (nothing is drawn), `APP_CMD_INIT_WINDOW` gives a new one and the resize event makes the swapchain anew; `VSwapchain` makes its surface on `AndroidApi::nativeWindow()` and a new surface when `AndroidApi::nativeWindowGeneration()` changed. Only `APP_CMD_DESTROY` closes the game. NB fix 74: the new window has the same size, so no resize event comes - `MainWindow::render` makes the swapchain anew when `nativeWindowGeneration()` changed; on `APP_CMD_TERM_WINDOW` the handler of `AndroidApi::setWindowLostHandler` (MainWindow) waits for the GPU and destroys the swapchain and the surface before Android takes the window; `VK_ERROR_SURFACE_LOST_KHR` on acquire/present makes a new surface at the next reset.

## New Balance installer (NB fix 340)

`nb-installer-340.py` is a self-contained patch of the unpacker of the New Balance installer (`tools/nb_unpack.py`, the launcher
option "Unpack the installer (.exe)"). It carries every file inside, needs no git and no files of the original commit, and
is not applied by CMake. In another project or branch:

```bash
python3 nb-installer-340.py path/to/project            # or without the path, in the project folder
python3 nb-installer-340.py path/to/project --dry-run  # only tells what it would change
```

It adds `NbInstaller`, `Lzma1Decoder`, `NbInstallService`, `NbInstallUi` next to `LauncherActivity.java` (in its package),
`tools/nb_unpack.py`, `docs/NB_INSTALLER.md`, the service and missing permissions to `AndroidManifest.xml`, and three calls of
`NbInstallUi` to `LauncherActivity.java`. Running it again changes nothing; what it cannot do, it lists under "To do by hand".
After a change of those files: `python3 tools/make_nb_installer_patch.py` refreshes the files inside it.
