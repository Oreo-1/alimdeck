import { os, events } from '@neutralinojs/lib';

const handlers = new Map(); // process id -> { onStdOut, onStdErr, onExit }
let starting = 0;
let early = []; // events that arrive before spawnProcess() has told us the id

events.on('spawnedProcess', ({ detail }) => {
  if (handlers.has(detail.id)) deliver(detail);
  else if (starting) early.push(detail);
});

function deliver({ id, action, data }) {
  const handler = handlers.get(id);
  if (action === 'stdOut') handler?.onStdOut?.(data);
  else if (action === 'stdErr') handler?.onStdErr?.(data);
  else if (action === 'exit') {
    handlers.delete(id);
    handler?.onExit?.(data);
  }
}

/** Starts a program. `stop()` ends it without calling `onExit`. */
export async function spawn(command, callbacks) {
  let id;
  starting++;
  try {
    ({ id } = await os.spawnProcess(command));
    handlers.set(id, callbacks);
  } finally {
    starting--;
    const mine = early.filter((e) => e.id === id);
    early = starting ? early.filter((e) => e.id !== id) : [];
    mine.forEach(deliver);
  }

  const update = (action, data) => os.updateSpawnedProcess(id, action, data).catch(() => {}); // already ended
  return {
    write: (text) => update('stdIn', text),
    endInput: () => update('stdInEnd'),
    stop() {
      handlers.delete(id);
      return update('exit');
    },
  };
}

/** A page reload forgets its processes but Neutralino keeps them running. */
export async function stopLeftovers() {
  const processes = await os.getSpawnedProcesses();
  await Promise.all(processes.map(({ id }) => os.updateSpawnedProcess(id, 'exit').catch(() => {})));
}
