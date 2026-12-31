import { net, events } from '@neutralinojs/lib';
import config from '../../app.config.js';
import { openUrl } from './open.js';
import { spawn } from './process.js';
import { shell } from './shell.svelte.js';
import { store } from './store.svelte.js';
import { ui, showPage, showTab } from './ui.svelte.js';
import { tunnelCommand, directUrl, isConfigured, explainError } from './ssh.js';
import { allowsEmbedding, redirectTarget } from './embed.js';

/**
 * Open server apps, in the order they were opened. One tab per app:
 * { id, port, url, status, message, loads }
 * status: 'opening' | 'ready' | 'blocked' (must use the browser) | 'failed' | 'lost' (was ready)
 * `url` is set once the page may load, and stays set so a short disconnect doesn't reload it.
 * Raising `loads` loads the page again.
 */
export const tabs = $state([]);

const tunnels = new Map(); // tab id -> { process, localPort }
const TUNNEL_TIMEOUT_MS = (config.connection.timeoutSeconds + 5) * 1000; // ssh reports its own timeout first
const APP_TIMEOUT_MS = config.apps.answerTimeoutSeconds * 1000;
const PORT_ATTEMPTS = 5;

const find = (id) => tabs.find((tab) => tab.id === id);

export function openApp(app) {
  // Most websites refuse to be shown in a tab, and WebKit would drop their login cookies.
  if (app.website) return openUrl(app.website);
  // Tabs load from 127.0.0.1, where no certificate is valid, and without HTTPS the window drops "Secure" login cookies.
  if (app.openIn === 'browser' || app.protocol === 'https' || !shell.connected) return openInBrowser(app);

  if (!find(app.id)) {
    tabs.push({ id: app.id, port: app.port, url: null, status: 'opening', message: '', loads: 0 });
    connect(app.id);
  }
  showTab(app.id);
}

/** `app` is a server app or its tab. */
export const openInBrowser = (app) => openUrl(directUrl(store.settings, app));

export function closeTab(id) {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return;
  stopTunnel(id);
  tabs.splice(index, 1);
  if (ui.tab !== id) return;
  const neighbour = tabs[index] ?? tabs[index - 1];
  if (neighbour) showTab(neighbour.id);
  else showPage(ui.page);
}

export function closeAllTabs() {
  for (const { id } of [...tabs]) closeTab(id);
}

export function retryTab(id) {
  connect(id);
}

/** Loads the app's start page again: the address inside another site's frame can't be read. */
export function refreshTab(id) {
  const tab = find(id);
  if (tab?.status === 'ready') tab.loads++;
  else connect(id);
}

/** After the server comes back, pages that were open keep their place. */
export function reconnectLostTabs() {
  for (const tab of tabs) if (tab.status === 'lost') connect(tab.id);
}

function stopTunnel(id) {
  tunnels.get(id)?.process?.stop();
  tunnels.delete(id);
}

// A page keeps its logins only on the same address, so an app always gets the same local port.
const preferredPort = (appPort) => 10_000 + (appPort % 20_000);

async function connect(id) {
  const tab = find(id);
  if (!tab) return;
  const wasLoaded = tab.url !== null;
  const lastPort = tunnels.get(id)?.localPort;
  stopTunnel(id);
  Object.assign(tab, { status: wasLoaded ? 'lost' : 'opening', message: wasLoaded ? 'Reconnecting…' : '' });

  if (!isConfigured(store.settings)) {
    return Object.assign(tab, { status: 'failed', message: 'Enter your server in Settings first.' });
  }

  const tunnel = { process: null, localPort: null };
  tunnels.set(id, tunnel);
  const isCurrent = () => tunnels.get(id) === tunnel;

  try {
    const first = lastPort ?? preferredPort(tab.port);
    for (let i = 0; ; i++) {
      tunnel.localPort = first + i;
      const problem = await startTunnel(tunnel, tab.port, () => {
        if (!isCurrent()) return;
        Object.assign(tab, { status: tab.url ? 'lost' : 'failed', message: 'The connection to the server was lost.' });
        // One try right away; after that, reconnectLostTabs() runs when the server is back.
        setTimeout(() => isCurrent() && connect(id), 2000);
      });
      if (!isCurrent()) return tunnel.process?.stop();
      if (!problem) break;
      if (!/Address already in use|cannot listen to port/i.test(problem) || i + 1 === PORT_ATTEMPTS) {
        throw new Error(explainTunnel(problem));
      }
    }

    const root = `http://127.0.0.1:${tunnel.localPort}/`;
    const check = await checkApp(root);
    if (!isCurrent()) return;
    if (check.blocked) {
      stopTunnel(id);
      return Object.assign(tab, { status: 'blocked', message: check.blocked, url: null });
    }
    if (tab.url === null || !tab.url.startsWith(root)) tab.url = root;
    Object.assign(tab, { status: 'ready', message: '' });
  } catch (error) {
    if (!isCurrent()) return;
    if (!tab.url) stopTunnel(id);
    Object.assign(tab, { status: tab.url ? 'lost' : 'failed', message: error.message });
  }
}

/** Resolves to null once the tunnel is up, or to ssh's error output. */
function startTunnel(tunnel, appPort, onLost) {
  return new Promise((resolve, reject) => {
    let errors = '';
    let up = false;
    const timer = setTimeout(() => {
      tunnel.process?.stop();
      resolve('timed out');
    }, TUNNEL_TIMEOUT_MS);

    spawn(tunnelCommand(store.settings, tunnel.localPort, appPort), {
      onStdOut(text) {
        if (up || !text.includes('ready')) return;
        up = true;
        clearTimeout(timer);
        resolve(null);
      },
      onStdErr: (text) => (errors = (errors + text).slice(-4000)),
      onExit() {
        clearTimeout(timer);
        if (up) onLost();
        else resolve(errors || 'closed');
      },
    }).then((process) => {
      tunnel.process = process;
      process.write('ready\n'); // echoed back by `cat` when connected
    }, reject);
  });
}

function explainTunnel(stderr) {
  if (/Address already in use|cannot listen to port/i.test(stderr)) return 'No free local port was found for this app.';
  return explainError(stderr, store.settings).message;
}

async function checkApp(root) {
  let url = root;
  for (let i = 0; i < 5; i++) {
    let response;
    try {
      response = await net.get(url, { timeout: APP_TIMEOUT_MS });
    } catch (error) {
      if (!error.code?.startsWith('NE_NW_')) throw new Error(`Could not check the app (${error.code ?? error.message}).`);
      throw new Error("The app isn't answering. Check that it is running, that the port is right, and that the SSH server allows forwarding. If it uses HTTPS, set that on its tile.");
    }
    const next = redirectTarget(response.status, response.headers, url);
    if (next?.external) return { blocked: `This app sends you to ${next.external}, which can't stay signed in inside a tab.` };
    if (!next) return { blocked: allowsEmbedding(response.headers) ? '' : "This app doesn't allow being shown inside another app." };
    url = next.url;
  }
  return { blocked: '' };
}

/** Links that open a new window go to the browser, with the real address instead of the tunnel's. */
export function handleNewWindows() {
  events.on('newWindowRequest', ({ detail }) => {
    if (!URL.canParse(detail)) return;
    const url = new URL(detail);
    const tab = tabs.find(({ id }) => url.hostname === '127.0.0.1' && Number(url.port) === tunnels.get(id)?.localPort);
    openUrl(tab ? directUrl(store.settings, tab) + url.pathname + url.search + url.hash : url.href);
  });
}
