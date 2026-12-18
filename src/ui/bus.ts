import { words } from './words';
type Toast = { text: string; color: string; until: number; id: number };
export const hudBus = { toast: null as Toast | null, flash: 0, subs: new Set<() => void>(), n: 0, tick(flash: number) { this.flash = flash; this.n++; this.subs.forEach(f => f()); } };
export function toast(text: string, color = '#fff', sec = 2.4) { hudBus.toast = { text: words(text), color, until: performance.now() + sec * 1000, id: Math.random() }; }
