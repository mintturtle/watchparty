# watchparty native client

Run Gradle commands from this directory. On Windows use `gradlew.bat`.

## Android client

Open this directory in Android Studio and run the androidApp configuration on a device or emulator. To assemble a debug APK from the command line, run `./gradlew :androidApp:assembleDebug`. The APK is written to `androidApp/build/outputs/apk/debug/androidApp-debug.apk`.

## Desktop

Run the desktop client with `./gradlew :desktopApp:run`.

## Backend configuration

Guest sessions and product APIs use `https://watchparty.top`. No external authentication
configuration is required. Debug Android builds and desktop builds can override the
origin through `roomio.backendUrl`; Android accepts that extra only in debug builds.
Credentials belong to that exact backend origin and are kept in the platform secure store.

### Android identity

The Android application ID is `top.watchparty.app`, following reverse-domain naming
for `watchparty.top`. The Kotlin namespace remains `top.roomio.app.androidApp`.
Android treats this ID as a separate application from previous releases: installation
does not replace the old app or migrate its local guest identity and preferences.

### Android invite links

Room invites use `https://watchparty.top/?invite=CODE`. Android handles cold and warm
`ACTION_VIEW` launches and shows the room preview; entry requires tapping Join.
Loading, offline/error retry, full, and ended states use the same preview flow.

Publish `clients/web/public/.well-known/assetlinks.json` with the website before expecting
automatic Android App Links routing. It trusts the existing release certificate
only, not debug keys. Both the current application ID and the previous released ID
are associated so existing installations retain invite-link support. Verify the public
endpoint returns JSON over HTTPS without a redirect, then run `adb shell pm verify-app-links --re-verify top.watchparty.app`
and `adb shell pm get-app-links top.watchparty.app` on a release installation.
If Play App Signing is introduced, add its application signing certificate fingerprint.
To test handler delivery without domain verification, use:

```sh
adb shell am start -W -a android.intent.action.VIEW \
  -d 'https://watchparty.top/?invite=ABCD2345' -p top.watchparty.app
```

### Android audio selection during subtitle import

Generate a local two-tone fixture with FFmpeg. The first audio track plays
440 Hz and the second plays 880 Hz.

```sh
ffmpeg -f lavfi -i 'color=size=320x180:rate=12:duration=60' \
  -f lavfi -i 'sine=frequency=440:duration=60' \
  -f lavfi -i 'sine=frequency=880:duration=60' \
  -map 0:v -map 1:a -map 2:a -c:v libx264 -c:a aac \
  -metadata:s:a:0 language=fas -metadata:s:a:1 language=eng \
  -disposition:a:0 default -disposition:a:1 0 tones.mkv
printf '1\n00:00:00,000 --> 00:00:59,000\nExternal caption\n\n' > external.srt
```

1. Play the fixture on Android and select the track with the opposite pitch
   from Automatic. Note the selected language and pitch.
2. Import `external.srt`. Check that the caption appears, the language stays
   selected and the pitch stays the same. Repeat the import.
3. Reopen the video, select the other pitch again and pause before importing.
   Check that playback stays paused at the same position. Resume and verify
   the pitch matches the selected language.
4. Choose Automatic and import again. Verify the original pitch and Automatic
   selection survive. Repeat with MP4 by changing the output extension.
