import config from '../../app.config.js';
import helper from './terminal-helper.py?raw';
import { spawn } from './process.js';
import { shell } from './shell.svelte.js';
import { store } from './store.svelte.js';
import { shellCommand, isConfigured, explainError } from './ssh.js';
import { startScript, inputLine, sizeLine, shownLine, createDecoder } from './terminal-protocol.js';

/**
 * Open terminals, in the order they were opened: { id, title, status, message, isSearching }
 * status: 'connecting' | 'connected' | 'ended' (the shell exited) | 'error'
 * TerminalView shows one and calls connect() once it knows its size.
 */
export const terminals = $state({ list: [], activeId: null, autoOpened: false });

const sessions = new Map(); // terminal id -> { process, outbox, isSending }
const restarts = new Map(); // terminal id -> function of its TerminalView
const WRITE_SIZE = 16 * 1024;
let nextId = 1;

const find = (id) => terminals.list.find((terminal) => terminal.id === id);

export function openTerminal() {
  const id = nextId++;
  terminals.list.push({ id, title: '', status: 'connecting', message: '', isSearching: false });
  terminals.activeId = id;
}

/** The first visit to the page opens a terminal by itself. Later it stays as you left it. */
export function openFirstTerminal() {
  if (terminals.autoOpened || terminals.list.length) return;
  terminals.autoOpened = true;
  openTerminal();
}

export function closeTerminal(id) {
  const index = terminals.list.findIndex((terminal) => terminal.id === id);
  if (index === -1) return;
  disconnect(id);
  terminals.list.splice(index, 1);
  if (terminals.activeId === id) terminals.activeId = (terminals.list[index] ?? terminals.list[index - 1])?.id ?? null;
}

export function closeAllTerminals() {
  for (const { id } of [...terminals.list]) closeTerminal(id);
  terminals.autoOpened = false;
}

/** TerminalView knows the size and shows the output, so it does the restarting. Returns a function that undoes this. */
export function onRestart(id, restart) {
  restarts.set(id, restart);
  return () => restarts.delete(id);
}
export const restartTerminal = (id) => restarts.get(id)?.();

function disconnect(id) {
  const session = sessions.get(id);
  sessions.delete(id);
  session?.process?.stop();
}

/** Starts a new login shell. `onOutput` gets a Uint8Array and must call sendShown() once it is on screen. */
export async function connect(id, { cols, rows }, onOutput) {
  disconnect(id);
  const terminal = find(id);
  if (!terminal) return;
  const server = { ...store.settings };
  if (!isConfigured(server)) return Object.assign(terminal, { status: 'error', message: 'Enter your server in Settings first.' });
  if (!shell.connected) return Object.assign(terminal, { status: 'error', message: 'The terminal needs the desktop app. This is a plain browser.' });

  Object.assign(terminal, { status: 'connecting', message: '', title: '' });
  const session = { process: null, outbox: '', isSending: false, isReady: false };
  sessions.set(id, session);
  const isCurrent = () => sessions.get(id) === session;
  const decode = createDecoder();
  let errors = '';

  const finish = (status, message) => {
    if (!isCurrent()) return;
    disconnect(id);
    Object.assign(terminal, { status, message });
  };

  try {
    const process = await spawn(shellCommand(server), {
      onStdOut(text) {
        if (!isCurrent()) return;
        for (const event of decode(text)) {
          if (event.type === 'output') onOutput(event.data);
          else if (event.type === 'nopython') finish('error', 'The terminal needs Python 3 on the server (for example: sudo apt install python3).');
          else if (event.type === 'exit') finish('ended', event.code ? `Session ended (exit code ${event.code}).` : 'Session ended.');
          else {
            session.isReady = true;
            terminal.status = 'connected';
            pump(session);
          }
        }
      },
      onStdErr: (text) => (errors = (errors + text).slice(-4000)),
      onExit: () => finish('error', explainError(errors, server).message),
    });
    if (!isCurrent()) return process.stop();
    session.process = process;
    await process.write(startScript(helper, cols, rows, config.appName));
  } catch (error) {
    console.error(error);
    finish('error', `Could not start ssh (${error.code ?? error.message}).`);
  }
}

/** Sends in order and one piece at a time. Typing during a slow write goes out together in the next. */
async function pump(session) {
  if (session.isSending || !session.isReady) return;
  session.isSending = true;
  while (session.outbox) {
    const part = session.outbox.slice(0, WRITE_SIZE);
    session.outbox = session.outbox.slice(WRITE_SIZE);
    await session.process.write(part);
  }
  session.isSending = false;
}

function send(id, line) {
  const session = sessions.get(id);
  if (!session) return;
  session.outbox += line;
  pump(session);
}
export const sendInput = (id, text, binary) => send(id, inputLine(text, binary));
export const sendSize = (id, cols, rows) => send(id, sizeLine(cols, rows));
export const sendShown = (id, bytes) => send(id, shownLine(bytes));
