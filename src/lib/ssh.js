// Builds the ssh commands and explains their errors. No native calls here: see process.js.

import config from '../../app.config.js';

// Values end up on a command line, so only plain names and addresses pass (never a leading "-").
const HOST_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const IPV6 = /^(?=.*:.*:)[0-9A-Fa-f:]+$/;
const USER = /^[A-Za-z_][A-Za-z0-9._-]*$/;

export const isHost = (value) => typeof value === 'string' && value.length <= 253 && (HOST_NAME.test(value) || IPV6.test(value));
export const isUser = (value) => typeof value === 'string' && value.length <= 64 && USER.test(value);
export const isPort = (value) => Number.isInteger(value) && value >= 1 && value <= 65535;

/** Text field to port number, or NaN. */
export const parsePort = (text) => (/^\d{1,5}$/.test(String(text).trim()) ? Number(text) : NaN);

export const isConfigured = (server) => isHost(server.host) && isUser(server.user) && isPort(server.port);

const OPTIONS = [
  'BatchMode=yes', // never wait for a password prompt nobody can see
  `ConnectTimeout=${config.connection.timeoutSeconds}`,
  'ServerAliveInterval=5',
  'ServerAliveCountMax=3',
  // Ignore settings from ~/.ssh/config that would change what these commands do.
  'ControlMaster=no',
  'ControlPath=none',
  'RemoteCommand=none',
];

function sshCommand(server, extra, remote) {
  if (!isConfigured(server)) throw new Error('Invalid server settings');
  return ['ssh', '-T', ...OPTIONS.map((o) => `-o ${o}`), ...extra, `-p ${server.port}`, `${server.user}@${server.host}`, remote].join(' ');
}

/** Runs the script it receives on stdin. */
export const shellCommand = (server) => sshCommand(server, ['-o ClearAllForwardings=yes'], 'sh');

/**
 * Forwards a local port to an app on the server.
 * `cat` echoes a line back once the tunnel is up, and ends it when our side of the pipe
 * closes. `ssh -N` would keep running after this app quits.
 */
export function tunnelCommand(server, localPort, appPort) {
  if (!isPort(localPort) || !isPort(appPort)) throw new Error('Invalid port');
  return sshCommand(server, ['-o ExitOnForwardFailure=yes', `-L 127.0.0.1:${localPort}:localhost:${appPort}`], 'cat');
}

/** Address of an app as seen from this computer, without the tunnel. */
export const directUrl = (server, { port, protocol }) =>
  `${protocol === 'https' ? 'https' : 'http'}://${server.host.includes(':') ? `[${server.host}]` : server.host}:${port}`;

/**
 * Turns ssh's error output into { message, retry }.
 * Login problems are not retried by themselves: repeated failures can get this computer
 * banned by tools such as fail2ban.
 */
export function explainError(stderr, server) {
  const target = `${server.port === 22 ? '' : `-p ${server.port} `}${server.user}@${server.host}`;
  const has = (pattern) => pattern.test(stderr);

  if (has(/REMOTE HOST IDENTIFICATION HAS CHANGED/)) {
    return { retry: false, message: "The server's identity changed since you last connected. If you didn't reinstall it, someone may be intercepting the connection. Check it in a terminal first." };
  }
  if (has(/Host key verification failed|No .* host key is known/)) {
    return { retry: false, message: `This server isn't trusted yet. Run "ssh ${target}" once in a terminal and accept its key.` };
  }
  if (has(/Permission denied|Too many authentication failures/)) {
    return { retry: false, message: `The server rejected your SSH key for "${server.user}". Check the user name, and that the key is loaded (ssh-add -l).` };
  }
  if (has(/Could not resolve hostname/)) return { retry: true, message: `Can't find "${server.host}" on the network.` };
  if (has(/Connection refused/)) return { retry: true, message: `Nothing accepts SSH connections on port ${server.port}.` };
  if (has(/timed out|Timeout|No route to host|Network is unreachable/)) return { retry: true, message: "The server isn't reachable. It may be off or on another network." };
  if (has(/ssh: not found|command not found|not recognized/)) return { retry: false, message: 'The ssh program is not installed on this computer.' };
  return { retry: true, message: 'The connection to the server was lost.' };
}
