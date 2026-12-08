import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  // Switch to MB before rounding could print "1024 KB".
  if (n < 1000 * 1024) return `${Math.round(n / 1024)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

/** "23h 41m left", "12 min left", "Expired". */
export function timeLeft(until: number, now = Date.now()) {
  const ms = until - now;
  if (ms <= 0) return "Expired";
  const m = Math.ceil(ms / 60_000);
  if (m < 60) return `${m} min left`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${m % 60}m left`;
  return `${Math.floor(h / 24)}d ${h % 24}h left`;
}

export function minutesLeft(until: number, now = Date.now()) {
  return `${Math.max(1, Math.ceil((until - now) / 60_000))} min`;
}

export const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
