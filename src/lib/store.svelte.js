import { storage } from '@neutralinojs/lib';
import { shell } from './shell.svelte.js';

export const store = $state({
  loaded: false,
  error: '',
  settings: { host: '', user: '', port: 22, pocketbaseUrl: '' },
  /**
   * On the server: { id, name, icon, port, protocol: 'http' | 'https' (missing: http), openIn: 'tab' | 'browser' }
   * Website: { id, name, icon, website: address, port: null }
   * `icon` is a data URL or null.
   */
  apps: [],
});

const unreadable = new Set();

// A plain browser (`pnpm dev:web`) has no Neutralino storage.
export async function readSaved(key) {
  if (!shell.connected) return localStorage.getItem(key);
  try {
    return await storage.getData(key);
  } catch (error) {
    if (error.code === 'NE_ST_NOSTKEX') return null; // never saved
    throw error;
  }
}
export const writeSaved = async (key, text) => (shell.connected ? storage.setData(key, text) : localStorage.setItem(key, text));
export async function removeSaved(key) {
  if (!shell.connected) return localStorage.removeItem(key);
  await storage.setData(key).catch((error) => {
    if (error.code !== 'NE_ST_STKEYRE') throw error; // wasn't saved
  });
}

async function load(key, isValid) {
  try {
    const text = await readSaved(key);
    if (text === null) return;
    const value = JSON.parse(text);
    if (!isValid(value)) throw new Error('unexpected content');
    store[key] = Array.isArray(value) ? value : { ...store[key], ...value };
  } catch (error) {
    // Keep the file as it is, so it can still be repaired by hand.
    unreadable.add(key);
    store.error = `Your saved ${key} could not be read, so changes to them won't be saved. File: ${key}.neustorage`;
    console.error(key, error);
  }
}

export async function loadStore() {
  await load('settings', (v) => v && typeof v === 'object' && !Array.isArray(v));
  await load('apps', Array.isArray);
  store.loaded = true;
}

async function save(key, value) {
  store[key] = value;
  if (unreadable.has(key)) return;
  try {
    await writeSaved(key, JSON.stringify(value));
    store.error = '';
  } catch (error) {
    store.error = `Could not save your ${key}. They will be lost when the app closes.`;
    console.error(key, error);
  }
}

export const saveSettings = (settings) => save('settings', settings);

export function saveApp(id, values) {
  const apps = $state.snapshot(store.apps);
  if (id === null) return save('apps', [...apps, { id: crypto.randomUUID(), ...values }]);
  return save('apps', apps.map((app) => (app.id === id ? { ...app, ...values } : app)));
}

export const removeApp = (id) => save('apps', $state.snapshot(store.apps).filter((app) => app.id !== id));
