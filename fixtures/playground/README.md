# Playground

Run `bun run dev` from the repository root for the web SPA or `bun run tauri dev` for the desktop window. Add standalone demos under `src/lib/examples/<category>/<slug>/` to include them in the catalog.

## Android

Install the [Android prerequisites for Tauri](https://v2.tauri.app/start/prerequisites/#android), including the Android SDK, NDK, JDK and Rust targets. Connect a device with USB debugging enabled or boot an emulator in Android Studio. Run these commands from the repository root.

```sh
bun run tauri android init
bun run tauri android dev
```

Generate a debug APK with `bun run tauri android build --debug --apk`. The Android playground uses the application ID `dev.xurxomf.xveltetauri.playground`.

## iOS

On macOS, install the [iOS prerequisites for Tauri](https://v2.tauri.app/start/prerequisites/#ios) and an iOS Simulator runtime in Xcode. Run these commands from the repository root.

```sh
bun run tauri ios init
bun run tauri ios dev
```

Use `bun run tauri ios dev --open` to open the project in Xcode. To build for the simulator on Apple Silicon, run `bun run tauri ios build --debug --target aarch64-sim --no-sign`. On an Intel Mac, use the `x86_64` target. A physical iPhone requires signing configured in Xcode.

The Tauri CLI generates the Android Studio and Xcode projects locally under `src-tauri/gen/`. Both mobile playgrounds serve the same SPA and run the same app-cache filesystem example. CI adds the `mobile-smoke` Cargo feature and sets `VITE_XVELTE_TAURI_SMOKE=mobile` when building the app, then runs `bun run test:tauri:mobile android` on an emulator or `bun run test:tauri:mobile ios` on an iPhone simulator. The test also checks that a Windows ACL request returns `unsupported_platform` on mobile.
