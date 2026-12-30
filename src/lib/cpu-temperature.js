// Reads the CPU temperature. Pure functions, tested in tests/.

/** Prints one value in thousandths of a degree per CPU socket. These files are readable by every user. */
export const TEMPERATURE_SCRIPT = `
cpu_temperature() {
  found=
  for sensor in /sys/class/hwmon/hwmon*; do
    name=; read -r name 2>/dev/null <"$sensor/name"
    case $name in coretemp|k10temp|zenpower|cpu_thermal) ;; *) continue ;; esac
    file=$sensor/temp1_input
    # Some AMD chips add an offset to the first value (Tctl); Tdie is the real one.
    label=; read -r label 2>/dev/null <"$sensor/temp2_label"
    if [ "$label" = Tdie ]; then file=$sensor/temp2_input; fi
    t=; read -r t 2>/dev/null <"$file"
    if [ -n "$t" ]; then echo "$t"; found=1; fi
  done
  if [ -n "$found" ]; then return; fi
  for zone in /sys/class/thermal/thermal_zone*; do
    name=; read -r name 2>/dev/null <"$zone/type"
    case $name in x86_pkg_temp|cpu-thermal|cpu_thermal) ;; *) continue ;; esac
    t=; read -r t 2>/dev/null <"$zone/temp"
    if [ -n "$t" ]; then echo "$t"; fi
  done
}
`;

/** Degrees Celsius of the hottest socket, or null. */
export function parseTemperature(lines) {
  const values = lines.map((l) => Number(l) / 1000).filter((t) => t > 0 && t < 150);
  return values.length ? Math.max(...values) : null;
}
