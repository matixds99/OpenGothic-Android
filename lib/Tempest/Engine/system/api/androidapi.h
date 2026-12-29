#pragma once

#include <Tempest/SystemApi>
#include <cstdint>
#include <filesystem>

struct AInputEvent;

namespace Tempest {

class AndroidApi final : SystemApi {
  public:
    static std::filesystem::path internalDataPath();
    static std::filesystem::path externalDataPath();

    /// The application gets every input event of Android (keys, pads, touches) before Tempest: a non-zero result means that it is handled.
    /// Called on the thread of the application; nullptr removes the handler.
    using InputHandler = int32_t(*)(AInputEvent* event, void* user);
    static void setInputHandler(InputHandler handler, void* user);

    /// The surface of Android changes: it goes away when the application is in the background (another application,
    /// a message, the home screen) and a new one comes back. The window of Tempest stays the same, this is the native
    /// window of now (nullptr in the background); the swapchain makes its surface on it.
    static void* nativeWindow();
    /// grows each time the surface goes away or comes back: a surface made at another number is stale
    static uint64_t nativeWindowGeneration();
    /// the native windows from before the background, kept until the swapchain has left them
    static void  releaseOldWindows();
    /// Called on the thread of the application when the surface goes away, before Android takes it: the application
    /// leaves the surface here (waits for the GPU, destroys the swapchain). nullptr removes the handler.
    using WindowLostHandler = void(*)(void* user);
    static void setWindowLostHandler(WindowLostHandler handler, void* user);

  private:
    AndroidApi() = default;

    static Window* createAndroidWindow(Tempest::Window* owner);
    static void onAppCmd(void* app, int32_t cmd);
    static int32_t onInputEvent(const void* event);
    static bool processTouchEvents(AppCallBack& cb);
    static void updateFocus();
    static void updateWindow();

    Window* implCreateWindow(Tempest::Window* owner, uint32_t width, uint32_t height) override;
    Window* implCreateWindow(Tempest::Window* owner, ShowMode sm) override;
    void    implDestroyWindow(Window* w) override;
    void    implExit() override;

    Rect implWindowClientRect(SystemApi::Window* w) override;
    float implUiScale(SystemApi::Window* w) override;
    bool implSetAsFullscreen(SystemApi::Window* w, bool fullScreen) override;
    bool implIsFullscreen(SystemApi::Window* w) override;

    void implSetCursorPosition(SystemApi::Window* w, int x, int y) override;
    void implShowCursor(SystemApi::Window* w, CursorShape cursor) override;

    bool implIsRunning() override;
    int  implExec(AppCallBack& cb) override;
    void implProcessEvents(AppCallBack& cb) override;

    void implSetWindowTitle(SystemApi::Window* w, const char* utf8) override;

  friend class SystemApi;
  };

}
