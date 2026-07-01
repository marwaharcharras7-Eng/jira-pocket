export function daysSince(iso: string): number {
  return Math.max(0, (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
}

export function machineFromText(text: string): string | null {
  const m = text.match(/M0?(\d{1,2})/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  if (n < 1 || n > 20) return null;
  return `M${n.toString().padStart(2, "0")}`;
}
