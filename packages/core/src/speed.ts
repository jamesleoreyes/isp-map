/** A speed in Mbps as people read it: "0.8 Mbps", "300 Mbps", "1.2 Gbps". */
export function formatSpeed(mbps: number): string {
  if (mbps >= 1000) {
    const gbps = mbps / 1000;
    return `${Number.isInteger(gbps) ? gbps.toFixed(0) : gbps.toFixed(1)} Gbps`;
  }
  if (mbps < 10 && !Number.isInteger(mbps)) {
    return `${Number(mbps.toFixed(1))} Mbps`;
  }
  return `${Math.round(mbps)} Mbps`;
}

/** Download and upload together, as the panels show them: "300 / 20 Mbps". */
export function formatSpeedPair(down: number, up: number): string {
  if (down < 1000 && up < 1000) {
    return `${formatSpeed(down).replace(" Mbps", "")} / ${formatSpeed(up)}`;
  }
  return `${formatSpeed(down)} / ${formatSpeed(up)}`;
}
