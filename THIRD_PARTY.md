# Third-party licenses

OpenGothic is distributed under the [MIT License](LICENSE) (Copyright (c) 2019 Try). This file lists what the program and this
repository take from other projects, under which license, and what is deliberately not in them.

The Android build (`CMakeLists.txt` for Gradle and Termux, `android/build-apk.sh`) puts this file, [LICENSE](LICENSE) and the license files of the libraries below into the
APK (`assets/licenses/`). The module Union carries the license of gothic-api with itself
([mods/union/LICENSE-gothic-api.txt](mods/union/LICENSE-gothic-api.txt)), in the program and in its zip file.

## Data from gothic-api (BSD 3-Clause)

[gothic-api](https://github.com/gothicuef/gothic-api) holds the headers of the engine of Gothic with the address of each function in each
release of the game. The tools in `tools/union/` take only names and numbers out of it (addresses of functions, places and sizes of
the fields of the classes), no code:

| File | Made by |
|---|---|
| `mods/union/lib/tables.js` (a part of the program, the built-in module Union) | `tools/union/engine_tables.py` |
| `mods/union/lib/sites.js` (the same) | `tools/union/hook_sites.py` |
| `docs/union/union_api.csv`, `docs/union/UNION_API.md` | `tools/union/api_list.py` |

The license of gothic-api, as it is in its repository:

```text
Copyright 2025 Gratt & Union Team

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS “AS IS” AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Libraries

Each one has its license file in its folder; the folders marked as submodules come from their upstream repositories (`.gitmodules`).

| Folder | Project | License | Copyright | License file |
|---|---|---|---|---|
| `lib/Tempest` | [Try/Tempest](https://github.com/Try/Tempest) | MIT | Copyright (c) 2018 Try | `LICENSE` |
| `lib/ZenKit` | [GothicKit/ZenKit](https://github.com/GothicKit/ZenKit) | MIT | Copyright © 2021-2024 GothicKit Contributors | `license.md` |
| `lib/dmusic` | [GothicKit/dmusic](https://github.com/GothicKit/dmusic) | MIT (Modern Variant) | Copyright © 2024. GothicKit Contributors | `LICENSE.md` |
| `lib/quickjs` | [quickjs-ng/quickjs](https://github.com/quickjs-ng/quickjs) | MIT | Fabrice Bellard, Charlie Gordon, Ben Noordhuis, Saúl Ibarra Corretgé | `LICENSE` |
| `lib/bullet3` | [bulletphysics/bullet3](https://github.com/bulletphysics/bullet3) | zlib | Bullet Continuous Collision Detection and Physics Library | `LICENSE.txt` |
| `lib/TinySoundFont` | [schellingb/TinySoundFont](https://github.com/schellingb/TinySoundFont) | MIT | Copyright (C) 2017-2023 Bernhard Schelling (based on SFZero, Copyright (C) 2012 Steve Folta) | `LICENSE` |
| `lib/rapidjson` | [Tencent/rapidjson](https://github.com/Tencent/rapidjson) | MIT (some parts BSD and JSON, see its file) | Copyright (C) 2015 THL A29 Limited, a Tencent company, and Milo Yip | `license.txt` |
| `lib/imgui` | [ocornut/imgui](https://github.com/ocornut/imgui) | MIT | Copyright (c) 2014-2025 Omar Cornut | `LICENSE.txt` |
| `lib/libadrenotools` | [bylaws/libadrenotools](https://github.com/bylaws/libadrenotools) | BSD 2-Clause | Copyright (c) 2021, Billy Laws | `LICENSE` |
| `lib/volk` | [zeux/volk](https://github.com/zeux/volk) | MIT | Copyright (c) 2018-2026 Arseny Kapoulkine | `LICENSE.md` |
| `lib/miniz` (in this repository) | miniz | MIT | Copyright 2013-2014 RAD Game Tools and Valve Software, Copyright 2010-2014 Rich Geldreich and Tenacious Software LLC | `LICENSE` |
| `lib/dr_libs` (in this repository, only `dr_mp3.h` 0.7.5: the MP3 files of the music) | [mackron/dr_libs](https://github.com/mackron/dr_libs), made from [lieff/minimp3](https://github.com/lieff/minimp3) (CC0 1.0) | Public domain (Unlicense) or MIT No Attribution, as you choose | Copyright 2020 David Reid | `LICENSE`, and the end of `dr_mp3.h` |
| `lib/Tempest/Engine/thirdparty/minivorbis` (a part of Tempest: the OGG music of the Chronicles of Myrtana) | [edubart/minivorbis](https://github.com/edubart/minivorbis), made from libogg and libvorbis of Xiph.org | BSD 3-Clause | Copyright (c) 2002-2020 Xiph.org Foundation, Copyright (c) 2020 Eduardo Bart | `minivorbis/LICENSE.txt` |
| `lib/edd-dbg` (in this repository) | dbg by Edd Dawson | Boost Software License 1.0 | Copyright Edd Dawson 2012 | in the headers of its files |

## Java libraries of the Android launcher

Gradle downloads them when the APK is built (`DEPENDENCIES` of `add_android_apk` in [CMakeLists.txt](CMakeLists.txt)) and they are in the
APK: JavaSteam (`in.dragonbra:javasteam`, `javasteam-depotdownloader`), Bouncy Castle (`org.bouncycastle:bcprov-jdk18on`), XZ for Java
(`org.tukaani:xz`), zstd-jni (`com.github.luben:zstd-jni`), the Kotlin standard library and kotlinx-coroutines, Protocol Buffers
(`com.google.protobuf:protobuf-java`), OkHttp and Okio, libarchive for Android (`me.zhanghai.android.libarchive:library`) and junrar
(`com.github.junrar:junrar`). Their licenses are in their packages; this file does not check them yet.

## Not in the program and not in this repository

The player brings these with the game; OpenGothic reads them from the folder of the game and its volumes and never ships them.

| What | License | Why it is not here |
|---|---|---|
| The game Gothic, its files, scripts and trademarks | owned by their right holders | not ours to distribute |
| Union (`Shw32.dll`, the installer), Union SDK | none published | the DLL files of the player are run, nothing of them is copied |
| zParserExtender ([its source](https://github.com/Gratt-5r2/zParserExtender), a part of Union since 1.0m) | none published | `mods/union/lib/compiler.js` and `autorun.js` are written anew from the description of the format; no code of it is used |
| The plugins of Union (zUtilities, Union_Adv_Inventory, Union_XP_Bar, Union_Ognik, Union_QuickLoot, zMiscUtils, zMarkItems, zTorchControl, HackChest, MSAPISynthDialogs, SplashDamage, zGamePad...) | none published | their DLL files are run, or their rules are written anew in `mods/union/lib/`; their pictures are read from their volumes while the game runs |
| FreeAim | not known (its repository could not be read) | its DLL file is run, the engine has the rule of it (`mods/union/lib/addons/rules.js`) |
| [Ninja](https://github.com/szapp/Ninja) | MIT, Copyright (c) 2018-2024 Sören Zapp | the patches of Ninja are compiled from the volumes of the player; no code of Ninja is used, only its names (`NINJA_*`) and its order |
| Ikarus, LeGo ([Lehona/Ikarus](https://github.com/Lehona/Ikarus), [Lehona/LeGo](https://github.com/Lehona/LeGo)) | none published | the engine only answers what they need, they come with the modification |
| The Ikarus and LeGo of Ninja ([szapp/Toolkit](https://github.com/szapp/Toolkit)) | GothicMOD Lizenz 1.0: non-commercial, changes under the same license, not to be used outside of Ninja | must never be put into the program or into a module |

Code of another project goes into this repository only under a license that allows it (MIT, BSD, zlib, Boost and the like), with an
entry in this file. A project without a published license is only described, its code is not taken.
