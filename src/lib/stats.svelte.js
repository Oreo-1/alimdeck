import config from '../../app.config.js';
import { spawn } from './process.js';
import { shell } from './shell.svelte.js';
import { shellCommand, isConfigured, explainError } from './ssh.js';
import { gpuPercent } from './gpu-parse.js';
import { REMOTE_SCRIPT, createReader, rates } from './stats-parse.js';

const { updateSeconds, historySeconds } = config.dashboard;
const HISTORY = Math.max(2, Math.round(historySeconds / updateSeconds)); // samples
const RETRY_SECONDS = config.connection.reconnectSeconds;
// Must outlast connecting and a few slow samples, whatever the config says.
const SILENCE_MS = Math.max(20, config.connection.timeoutSeconds + 10, updateSeconds * 3) * 1000;

export const stats = $state({
  /** 'unset' | 'connecting' | 'connected' | 'error' */
  phase: 'unset',
  error: '',
  retrying: false,
  uptime: null,
  cores: null,
  /** Of the CPU, in Celsius. null without a sensor. */
  temperature: null,
  memory: null,
  network: null,
  /** Ports on which the server accepts connections. null while that isn't known. */
  ports: null,
  /** { id, name, estimated, memory, temperature, power, history } */
  gpus: [],
  disks: [],
  cpuHistory: [],
  downHistory: [],
  upHistory: [],
});

let server = null;
let connection = null; // changes on every attempt, so late events from an old one are ignored
let attempts = 0;
let retryTimer;

/** Connects, replacing any earlier connection. */
export function connectStats(newServer) {
  disconnect();
  server = newServer;
  attempts = 0;
  Object.assign(stats, { uptime: null, cores: null, temperature: null, memory: null, network: null, ports: null, gpus: [], disks: [], cpuHistory: [], downHistory: [], upHistory: [], error: '', retrying: false });

  if (!isConfigured(server)) stats.phase = 'unset';
  else if (!shell.connected) fail({ retry: false, message: 'Live stats need the desktop app. This is a plain browser.' });
  else open();
}

export function retryStats() {
  disconnect();
  attempts = 0;
  open();
}

function disconnect() {
  clearTimeout(retryTimer);
  clearTimeout(connection?.silence);
  connection?.process?.stop();
  connection = null;
}

async function open() {
  const current = (connection = { process: null, silence: null });
  const isCurrent = () => connection === current;
  const readSamples = createReader();
  let previous = null;
  let errors = '';

  if (stats.phase !== 'error') stats.phase = 'connecting'; // keep the reason visible between retries

  const giveUp = (problem) => {
    if (!isCurrent()) return;
    disconnect();
    fail(problem);
  };
  const expectOutput = () => {
    clearTimeout(current.silence);
    current.silence = setTimeout(
      () => giveUp({ retry: true, message: previous ? 'The server stopped sending stats.' : 'Connected, but the server sent no Linux stats.' }),
      SILENCE_MS,
    );
  };

  try {
    const process = await spawn(shellCommand(server), {
      onStdOut(text) {
        if (!isCurrent()) return;
        for (const sample of readSamples(text)) {
          show(sample, previous);
          previous = sample;
          expectOutput();
        }
      },
      onStdErr: (text) => (errors = (errors + text).slice(-4000)),
      onExit: () => giveUp(explainError(errors, server)),
    });
    if (!isCurrent()) return process.stop();
    current.process = process;
    expectOutput();
    await process.write(REMOTE_SCRIPT);
    await process.endInput();
  } catch (error) {
    console.error(error);
    giveUp({ retry: false, message: `Could not start ssh (${error.code ?? error.message}).` });
  }
}

function fail({ message, retry }) {
  Object.assign(stats, { phase: 'error', error: message, retrying: retry });
  if (!retry) return;
  const seconds = RETRY_SECONDS[Math.min(attempts++, RETRY_SECONDS.length - 1)];
  retryTimer = setTimeout(open, seconds * 1000);
}

const push = (history, value) => [...history, value].slice(-HISTORY);

function show(sample, previous) {
  const { cpu, down, up } = rates(previous, sample);
  if (stats.phase !== 'connected') {
    // A gap would look like a continuous line.
    Object.assign(stats, { phase: 'connected', error: '', retrying: false, gpus: [], cpuHistory: [], downHistory: [], upHistory: [] });
    attempts = 0;
  }
  stats.uptime = sample.uptime;
  stats.cores = sample.cpu.cores;
  stats.temperature = sample.temperature;
  stats.memory = sample.memory;
  stats.network = sample.network?.name ?? null;
  stats.ports = sample.ports;
  stats.gpus = sample.gpus.map((gpu) => {
    const { id, name, memory, temperature, power } = gpu;
    const percent = gpuPercent(gpu, previous, sample);
    const history = stats.gpus.find((g) => g.id === id)?.history ?? [];
    return { id, name, memory, temperature, power, estimated: gpu.idleMs !== null, history: percent === null ? history : push(history, percent) };
  });
  if (sample.disks) stats.disks = sample.disks;
  if (cpu !== null) stats.cpuHistory = push(stats.cpuHistory, cpu);
  if (down !== null) {
    stats.downHistory = push(stats.downHistory, down);
    stats.upHistory = push(stats.upHistory, up);
  }
}
