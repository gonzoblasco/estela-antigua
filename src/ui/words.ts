import { useGame } from '../game/store';

/** Los textos del juego nombran teclas. En pantalla táctil se cambian por los botones que hay en pantalla. */
const RULES: [RegExp, string][] = [
  [/Acelerá con W \(o flecha arriba\)/g, 'Mové el stick para girar: el buggy acelera solo'],
  [/\(clic o F\)/g, '(en automático golpea solo)'], [/clic o F/g, 'automático'], [/Clic/g, 'Golpe'],
  [/\(Espacio\)/g, '(botón TURBO)'], [/Espacio/g, 'TURBO'], [/\(E\)/g, '(botón PULSO)'], [/\bShift\b/g, 'DERRAPE'],
  [/W \(o flecha arriba\)/g, 'el stick ↑'], [/\bW\b/g, 'el stick ↑'], [/Enter/g, 'el botón'],
];
export function words(s: string): string {
  if (!useGame.getState().options.touch) return s;
  return RULES.reduce((t, [re, to]) => t.replace(re, to), s);
}
export const KEY_LABEL: Record<string, string> = { W: 'Stick ↑', A: 'Stick ←', S: 'Stick ↓', D: 'Stick →', Shift: 'DERRAPE', Espacio: 'TURBO', E: 'PULSO', Clic: 'GOLPE' };
