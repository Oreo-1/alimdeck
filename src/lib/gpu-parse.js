// Reads GPU stats. Pure functions, tested in tests/.

/**
 * Prints one line per GPU, run by the script in stats-parse.js:
 *   amd CARD STATE BUSY% VRAM_USED VRAM_TOTAL TEMPERATURE POWER
 *   intel CARD STATE IDLE_MS
 *   nvidia, INDEX, NAME, BUSY%, MIB_USED, MIB_TOTAL, CELSIUS, WATTS
 * Missing values are "-". A sleeping GPU isn't read any further, because that can wake it.
 */
export const GPU_SCRIPT = `
value() {
  for file; do
    x=; read -r x 2>/dev/null <"$file"
    if [ -n "$x" ]; then break; fi
  done
  printf " %s" "\${x:--}"
}
gpus() {
  for card in /sys/class/drm/card*; do
    case $card in */card*-*) continue ;; esac # a connector, like card0-HDMI-A-1
    vendor=; read -r vendor 2>/dev/null <"$card/device/vendor"
    case $vendor in 0x1002) kind=amd ;; 0x8086) kind=intel ;; *) continue ;; esac
    state=; read -r state 2>/dev/null <"$card/device/power/runtime_status"
    printf "%s %s %s" $kind "$(basename "$card")" "\${state:--}"
    if [ "$state" = suspended ]; then echo; continue; fi
    if [ $kind = amd ]; then
      value "$card/device/gpu_busy_percent"
      value "$card/device/mem_info_vram_used"
      value "$card/device/mem_info_vram_total"
      value "$card"/device/hwmon/hwmon*/temp1_input
      value "$card"/device/hwmon/hwmon*/power1_average "$card"/device/hwmon/hwmon*/power1_input
    else
      value "$card/gt/gt0/rc6_residency_ms" "$card/power/rc6_residency_ms" "$card/device/tile0/gt0/gtidle/idle_residency_ms"
    fi
    echo
  done
  if command -v nvidia-smi >/dev/null; then
    $limit nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw --format=csv,noheader,nounits 2>/dev/null | sed "s/^/nvidia, /"
  fi
}
limit=; if command -v timeout >/dev/null; then limit="timeout 5"; fi
`;

const number = (text) => (/^\d+(\.\d+)?$/.test(text ?? '') ? Number(text) : null);
const scaled = (text, factor) => (number(text) === null ? null : number(text) * factor);
const memoryOf = (used, total) => (used !== null && total ? { used, total } : null);

/** { id, name, percent, idleMs, memory, temperature, power }; anything unknown is null. */
export function parseGpus(lines) {
  return lines.map((line) => (line.startsWith('nvidia,') ? parseNvidia(line) : parseSysfs(line))).filter(Boolean);
}

function parseNvidia(line) {
  const [, index, name, percent, used, total, temperature, power] = line.split(',').map((f) => f.trim());
  if (number(index) === null || power === undefined) return null; // an error message
  const MIB = 1024 ** 2;
  return {
    id: `nvidia${index}`,
    name: name.replace(/^NVIDIA (GeForce )?/, ''),
    percent: number(percent),
    idleMs: null,
    memory: memoryOf(scaled(used, MIB), scaled(total, MIB)),
    temperature: number(temperature),
    power: number(power),
  };
}

function parseSysfs(line) {
  const [kind, id, state, ...values] = line.trim().split(/\s+/);
  if (kind !== 'amd' && kind !== 'intel') return null;
  const gpu = { id, name: kind === 'amd' ? 'AMD' : 'Intel', percent: null, idleMs: null, memory: null, temperature: null, power: null };
  if (state === 'suspended') return { ...gpu, percent: 0 };

  if (kind === 'intel') {
    const idleMs = number(values[0]);
    return idleMs === null ? null : { ...gpu, idleMs };
  }
  const [percent, used, total, temperature, power] = values;
  return {
    ...gpu,
    percent: number(percent),
    memory: memoryOf(number(used), number(total)),
    temperature: scaled(temperature, 1 / 1000),
    power: scaled(power, 1 / 1_000_000),
  };
}

/**
 * GPU load in percent, or null when it can't be known.
 * Intel only reports load to root, so there it is the share of time the GPU wasn't idle.
 */
export function gpuPercent(gpu, previous, sample) {
  if (gpu.idleMs === null) return gpu.percent;
  const before = previous?.gpus.find((g) => g.id === gpu.id)?.idleMs ?? null;
  const elapsed = (sample.uptime - (previous?.uptime ?? Infinity)) * 1000;
  if (before === null || !(elapsed > 0) || gpu.idleMs < before) return null;
  return Math.min(100, Math.max(0, (1 - (gpu.idleMs - before) / elapsed) * 100));
}
