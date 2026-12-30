# Server Alim – desktop app

Desktop app for my home server, built with Svelte and Neutralinojs.

| Page | Planned | Now |
|---|---|---|
| Dashboard | Server resources, tiles for apps by port, custom icons | Working |
| Terminal | xterm.js over SSH, signed in with my SSH key | Layout |
| Files | Desktop client for `ft-chat` (PocketBase) | Layout with sample data |

## Setup

```sh
pnpm install
pnpm neu:update   # downloads the Neutralino binaries into bin/
pnpm dev
```

## Server

Nothing has to be installed on a regular Linux server (yet?). It needs:

- SSH login with a key, without a password prompt.
- A host key this computer already trusts (connect once in a terminal).
- `AllowTcpForwarding` not turned off in `sshd_config`, for opening apps in tabs.

This should end with `OK`:

```sh
ssh -o BatchMode=yes USER@HOST 'head -1 /proc/stat && df -P / && echo OK'
```

Then enter the server in the app under **Settings**.

## Configuration

Behaviour such as the dashboard's update speed, warning levels, timeouts and the start page is set in **`app.config.js`**. Every value is explained there. `pnpm dev` picks changes up by itself; the packaged app needs a new `pnpm build`. Wrong values stop the build with a message.

### Graphics cards

The dashboard finds them by itself; nothing is shown if there are none.

- **NVIDIA** needs `nvidia-smi`, which comes with the driver. If updates get slow, turn on `nvidia-persistenced` on the server.
- **AMD** works with the normal `amdgpu` driver.
- **Intel** only tells root its real load, so the number is an estimate: how much of the time the GPU was awake.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the app with hot reload (starts Vite by itself) |
| `pnpm dev:web` | Runs only the UI, for a normal browser at http://127.0.0.1:5173 |
| `pnpm build` | Builds the app for all platforms into `dist/server-alim/` |
| `pnpm build:web` | Builds only the UI into `www/` |
| `pnpm release` | Same as `build`, plus a zip |
| `pnpm test` | Tests the stats parser, SSH command building, embed rules and config check |
| `pnpm clean` | Deletes build output |
| `pnpm neu:update` | Downloads the binary version set in `neutralino.config.json` |
| `pnpm neu:update:latest` | Moves to the newest binaries. Update `@neutralinojs/lib` to match |
| `pnpm neu:version` | Shows Neutralino versions |
| `pnpm neu:plugins` | Lists `neu` plugins |

## Project layout

```
app.config.js            behaviour: update speed, warning levels, timeouts
neutralino.config.json   window, permissions, build settings
src/pages/               one file per page
src/components/          shared UI parts
src/lib/ssh.js           validation, ssh commands, error messages
src/lib/stats*.js        live server stats (GPUs: gpu-parse.js)
src/lib/cpu-temperature.js  CPU temperature sensors
src/lib/tabs.svelte.js   server apps in tabs
src/lib/store.svelte.js  saved settings and apps
src/lib/sample.js        placeholder messages, removed with the Files feature
tests/                   unit tests
src/app.css              theme (colours, radius, shared controls)
public/appIcon.png       app icon
```

## Notes

- **Native permissions:** the app may only make the calls in `nativeAllowList` and only start the programs in `commandAllowList` (`ssh`). Use native names there: `net.get()` is `net.request`.
- **Saved data** is in `~/.local/share/fyi.aryo.serveralim/.storage` (Neutralino drops the hyphen from the app ID).
- **Apps in tabs** load through an SSH tunnel on `127.0.0.1`, because WebKit drops the login cookies of pages from another address. Neutralino doesn't keep cookies on disk, so apps with cookie logins ask again after a restart.
- **Never give the app iframes `allow-top-navigation`.** Neutralino hands its access token to any page that fills the window.
- **Don't add `buildCommand`** to `neutralino.config.json`: `neu` ignores its exit code and would package old files after a failed UI build.
- **Blank window on X11 with NVIDIA:** start the app with `WEBKIT_DISABLE_DMABUF_RENDERER=1`. Not needed on Wayland.
