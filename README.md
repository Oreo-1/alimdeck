# Alimdeck

Desktop app for my home server, built with Svelte and Neutralinojs.

| Page | Planned | Now |
|---|---|---|
| Dashboard | Server resources, tiles for apps by port and for websites, custom icons | Working |
| Terminal | xterm.js over SSH, signed in with my SSH key | Working |
| Files | Desktop client for `ft-chat` (PocketBase) | Working |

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
- Python 3.6 or newer, for the terminal.

This should end with `OK`:

```sh
ssh -o BatchMode=yes USER@HOST 'head -1 /proc/stat && df -P / && python3 --version && echo OK'
```

Then enter the server in the app under **Settings**, and the PocketBase address for the Files page. That page needs the two `ft-chat` collections and a user in `ft_users`.

## Configuration

Behaviour such as the dashboard's update speed, warning levels, the terminal's font and colours, timeouts and the start page is set in **`app.config.js`**. Every value is explained there. `pnpm dev` picks changes up by itself; the packaged app needs a new `pnpm build`. Wrong values stop the build with a message.

### Name

`appName` in `app.config.js` sets what the app is called. `pnpm dev` and `pnpm build` copy it into `neutralino.config.json` (`applicationName`, `title` and `binaryName`), so don't change it there. Replace `public/appIcon.png` for another icon.

After a new name the built files are called differently too, so a menu entry (`.desktop` file) needs the new `Exec` and `StartupWMClass`.

### App status

Tiles of apps on the server show **Online** while something on the server listens on the app's port, and **Offline** otherwise. This comes with the live stats, so it is as quick as `dashboard.updateSeconds` and your apps don't get extra requests. Nothing is shown for websites, or while the server isn't connected.

- An app that hangs, or a Docker container that runs while the app in it has crashed, still counts as online.
- Ports that are only forwarded by the firewall show as offline even though they work: Docker with `userland-proxy` turned off, or Kubernetes services.

### Graphics cards

The dashboard finds them by itself; nothing is shown if there are none.

- **NVIDIA** needs `nvidia-smi`, which comes with the driver. If updates get slow, turn on `nvidia-persistenced` on the server.
- **AMD** works with the normal `amdgpu` driver.
- **Intel** only tells root its real load, so the number is an estimate: how much of the time the GPU was awake.

## Shortcuts

| Keys | What they do |
|---|---|
| `Ctrl+1` / `2` / `3` | Dashboard / Terminal / Files |
| `Ctrl+R` | Refreshes what is on screen. In a running terminal it stays the shell's history search |
| `Ctrl+Q` | Quits the app, and with it everything that runs in its terminals |

They don't work while the cursor is inside an app's tab, because that page gets the keys. More can be added in `src/lib/shortcuts.js`.

`Ctrl+R` and the refresh button above Settings act on what is on screen:

| On screen | What it does |
|---|---|
| Dashboard, Files | Connects again |
| An app's tab | Loads the app's start page again, or retries the connection if it was lost |
| Terminal | Starts a new session if the old one ended. Off while it runs, because that would end what runs in it |

## Window

The app draws its own title bar. Drag it to move the window, double-click it to maximize. The size is remembered.

Resize with the right edge, the bottom edge or the corner between them. The left and top edges don't work, because Wayland doesn't let an app move its own window.

## Terminal

| Keys | What they do |
|---|---|
| `Ctrl+Shift+C` / `Ctrl+Shift+V` | Copy / paste |
| `Ctrl+C` | Interrupt, as usual |
| `Ctrl+F` | Search. `Enter` goes to older matches, `Shift+Enter` to newer ones, `Esc` closes it. The shell doesn't get this key: use `→` to accept a suggestion in fish |
| `Ctrl+Backspace` | Deletes the word before the cursor (sends `Ctrl+W`) |
| `Ctrl`+click | Opens a link in the browser |
| `Enter` | Starts a new session after one ended |

- Terminals keep running while you use other pages.
- Closing a tab or the app ends what runs in it. Use `tmux` on the server for anything that must survive that or a lost connection.
- The search covers the lines you can scroll back to (`terminal.scrollbackLines`). Full-screen programs such as `vim`, `less` and `tmux` get `Ctrl+F` themselves; use their own search there.
- The server's welcome text and "Last login" aren't shown. Your shell's startup files do run.

### Copying from vim and neovim

Programs on the server can copy to this computer's clipboard (with OSC 52). In neovim, `"+y` works without any setup, as long as its `clipboard` option isn't set. To make a plain `y` copy too, add this on the **server**:

Neovim, in `~/.config/nvim/init.lua`:

```lua
if vim.env.SSH_TTY then
  vim.g.clipboard = 'osc52'
  vim.o.clipboard = 'unnamedplus'
end
```

Vim 8.2 or newer, in `~/.vimrc`:

```vim
if exists('$SSH_TTY')
  autocmd TextYankPost * if v:event.operator ==# 'y' | call echoraw("\e]52;c;" . system('base64 -w0', join(v:event.regcontents, "\n") . (v:event.regtype ==# 'V' ? "\n" : '')) . "\x07") | endif
endif
```

- `p` in the editor gives back what was copied in the same terminal. For text from this computer, use `Ctrl+Shift+V`: the server can't read this computer's clipboard.
- Anything shown in the terminal can replace the clipboard, as in most terminals. Look at a command before you paste it into a shell.

## Files

- Messages are shared live with the phone app. This app writes `desktop` as the device.
- Attach files with the button, by dragging them in, or by pasting a screenshot. A file copied in the file manager can't be pasted.
- One message holds 20 files and 95 MiB together, because the Cloudflare tunnel refuses more than 100 MB.
- Downloads go to your Downloads folder and never overwrite a file.
- The newest messages are kept on this computer for offline reading (`files.offlineMessages`), without the pictures and files. **Sign out** deletes them.
- File links need no login: anyone who has the exact link can download that file.
- PocketBase stores simplified file names. Spaces and symbols become `_`, and a name without any Latin letters or digits is replaced by random ones.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the app with hot reload (starts Vite by itself) |
| `pnpm dev:web` | Runs only the UI, for a normal browser at http://127.0.0.1:5173 |
| `pnpm build` | Builds the app for all platforms into `dist/alimdeck/` |
| `pnpm build:web` | Builds only the UI into `www/` |
| `pnpm release` | Same as `build`, plus a zip |
| `pnpm test` | Tests the stats parser, SSH command building, embed rules, config check, app name, links, chat rules and terminal (needs `python3` on this computer) |
| `pnpm clean` | Deletes build output |
| `pnpm neu:update` | Downloads the binary version set in `neutralino.config.json` |
| `pnpm neu:update:latest` | Moves to the newest binaries. Update `@neutralinojs/lib` to match |
| `pnpm neu:version` | Shows Neutralino versions |
| `pnpm neu:plugins` | Lists `neu` plugins |

## Project layout

```
app.config.js            behaviour: update speed, warning levels, terminal, timeouts
neutralino.config.json   window, permissions, build settings
src/pages/               one file per page
src/components/          shared UI parts
src/lib/ssh.js           validation, ssh commands, error messages
src/lib/stats*.js        live server stats (GPUs: gpu-parse.js)
src/lib/cpu-temperature.js  CPU temperature sensors
src/lib/tabs.svelte.js   server apps in tabs
src/lib/terminals.svelte.js   open terminals and their ssh processes
src/lib/terminal-protocol.js  messages between the app and the helper
src/lib/terminal-helper.py    runs on the server, see Notes
src/lib/terminal-clipboard.js  lets vim and other programs copy to this computer
src/lib/store.svelte.js  saved settings and apps
src/lib/chat.svelte.js   ft-chat login, live messages, offline copy (rules: chat-model.js)
src/lib/downloads.svelte.js  downloads with progress
src/lib/refresh.js       what refreshing does on each page
src/lib/shortcuts.js     keyboard shortcuts
src/lib/window.svelte.js  moving, resizing, closing and the remembered size of the window
src/lib/branding.js      copies the app's name to where it's needed
src/lib/open.js          opens links and files safely, see Notes
tests/                   unit tests
src/app.css              theme (colours, radius, shared controls)
public/appIcon.png       app icon
```

## Notes

- **Native permissions:** the app may only make the calls in `nativeAllowList` and only start the programs in `commandAllowList` (`ssh`). Use native names there: `net.get()` is `net.request`.
- **File access** is limited to the Downloads folder by `filesystemScopes`.
- **Never call `os.open()` directly.** Neutralino puts the address into a shell command without escaping it, so a link could run a program. Use `openUrl()` and `openFile()` from `src/lib/open.js`.
- **Saved data** is in `~/.local/share/fyi.aryo.alimdeck/.storage` (Neutralino drops the hyphen from the app ID). The app ID still has the app's first name: with another one, the saved data wouldn't be found. It includes the `ft-chat` login token, not the password.
- **HTTPS apps** always open in the browser. Tabs load from `127.0.0.1`, where the app's certificate isn't valid, and WebKit drops `Secure` login cookies without HTTPS.
- **Websites** added as a tile always open in the browser too. Many refuse to be shown inside another page, and WebKit would drop their login cookies.
- **Apps in tabs** load through an SSH tunnel on `127.0.0.1`, because WebKit drops the login cookies of pages from another address. Neutralino doesn't keep cookies on disk, so apps with cookie logins ask again after a restart.
- **Terminals** send `terminal-helper.py` over SSH for each session; it is never saved on the server. It is needed because Neutralino has no local terminal device (so plain `ssh` can't pass on window sizes) and damages characters that are split between two chunks of output.
- **Never give the app iframes `allow-top-navigation`.** Neutralino hands its access token to any page that fills the window.
- **The window starts hidden** (`hidden` in `neutralino.config.json`) and `src/lib/window.svelte.js` shows it at its last size. If the UI fails to load, no window appears; set `hidden` to `false` to see why. Leave `useSavedState` off: with a borderless window it makes the window smaller at every start.
- **The right-click menu** is turned off in `src/main.js`. Pages inside app tabs still have it, because this app can't reach into them and Neutralino has no setting for it.
- **Don't add `buildCommand`** to `neutralino.config.json`: `neu` ignores its exit code and would package old files after a failed UI build.
- **Blank window on X11 with NVIDIA:** start the app with `WEBKIT_DISABLE_DMABUF_RENDERER=1`. Not needed on Wayland.
