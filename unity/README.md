# Last Survivor — Unity Android project

This is the native Unity project folder. The browser prototype remains in `web/`.

## Build

GitHub Actions workflow: **Build Last Survivor Android APK**.

The workflow requires these repository Actions secrets:
- `UNITY_LICENSE` — contents of the Unity Personal .ulf license file
- `UNITY_EMAIL` — Unity account email
- `UNITY_PASSWORD` — Unity account password

Open the repository's **Settings → Secrets and variables → Actions** to add them. Do not put credentials in repository files or chat.

The current project is a build-pipeline foundation and generated terrain scene, not yet the finished battle royale. Character, weapons, environment art, touch controls, combat and match systems still need implementation and testing on an Android device.
