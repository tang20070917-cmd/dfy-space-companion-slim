# DFY-Space Companion Slim 3.3.1

A Windows portable companion-space app derived from the supplied DFY-Portable 3.3 x64 package and the user's 3.3.1 desktop-shell work.

## Slim edition scope

### Kept
- Local companion-space UI and 3D rooms
- Desktop pet
- Phone pairing and connection health
- Existing location/guard bridge and relationship helper
- Diary, memories, anniversaries, interests and skills
- Photo album, file transfer and shared clipboard
- Device status and activity log
- Optional private DeepSeek Harness MCP bundle for owner location status and confirmed relationship lookup (this is not a model API)

### Removed / disabled
- In-page chat panel and chat submission API
- Ollama model detection and `/api/chat` inference calls
- DeepSeek cloud model API, model selection and API-key settings
- AI self-study, AI reflection and dual-model research
- AI screen/photo analysis from the phone companion

The slim edition does not require Ollama or a DeepSeek model API key. Historical chat records already present in the user's `World3/book.json` are not exposed by the slim UI and are not deleted by the app. Existing diaries, memories, photos and other records are retained.

## Run

1. Extract the complete ZIP to a writable folder, for example `%LOCALAPPDATA%\Programs\DFY-Space-Companion-Slim`.
2. Run `START.cmd`. The package includes its Node runtime.
3. For phone pairing across networks, configure Tailscale as described in `00-从这里开始.txt`. Without Tailscale, the app starts in local/offline mode.
4. To use the native WebView2 desktop window with a taskbar icon and tray behavior, first ensure Microsoft Edge WebView2 Evergreen Runtime is installed, then run `Install-DesktopShell.ps1` from the extracted folder. The script downloads the WebView2 SDK package, compiles the shell, and creates a desktop shortcut. Right-click the running taskbar icon to pin it.
5. The Android companion APK is `DFY-Companion-3.3.apk`.

## User data

The application data directory remains `%LOCALAPPDATA%\DFYGuard2`. Back it up before switching builds. The project archive contains program files, not the user's live diary, memories, photos, pairing secrets or location history.

## Checks performed for this package

- Node syntax checks for the modified server, UI, bridge and companion modules
- `node test.js`
- `node world-test.js`
- `node dsh-test.js`
- `node recover.js` (recovery archive consistency and bundled tests)
- Static checks confirming no Ollama endpoint, local model endpoint or DeepSeek model API remains in the main runtime modules

Not yet verified on the user's actual Windows/Android devices after packaging. In particular, phone pairing, Tailscale, WebView2 compilation and Android behavior still need on-device acceptance testing.

## Important

This project handles private phone pairing and potentially sensitive location information. Do not publish live pairing links, API credentials, personal data, `DFYGuard2` contents, logs, or backups. Review the project before making it public. No license is asserted in this archive; choose a license only after confirming you have rights to all included components and assets.

## DeepSeek Harness bundle

The repository root is also an installable DSH bundle (`package.json` declares `dsh.bundle`).
It adds two optional stdio MCP client rows backed by the local `bridge.js`:

- `ownerroute`: last valid location status for the owner's paired phone
- `ownerrelations`: confirmed relationship lookup

Install only into a private profile controlled by the device owner. Do not use this bundle in shared profiles, group chats, or third-party-accessible agents. The desktop companion remains a separate Windows application; installing the DSH bundle does not install the desktop app.

The `DEEPSEEK.cmd` helper configures the local MCP bridge for DeepSeek Harness; it does not call the DeepSeek model API. The slim desktop app itself has no Ollama or DeepSeek model API integration.

## Repository packaging note

No top-level open-source license is asserted in this release. Third-party notices are retained in their respective folders. The project owner should confirm redistribution rights for all bundled binaries and assets and choose a project license before describing the repository as open source.
