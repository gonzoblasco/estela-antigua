/** Estado de los controles táctiles. Lo escriben los componentes de pantalla y lo lee readAxes(); la simulación no se entera de cómo se controla. */
export const touch = { x: 0, y: 0, boost: false, drift: false };
export const STICK_RADIUS = 56, DEAD = 0.18;

/** Del stick a los ejes del juego. Con «acelerar solo», el buggy avanza sin tocar nada y empujar el stick hacia abajo frena o retrocede. */
export function touchAxes(t: { x: number; y: number }, autoGas: boolean) {
  const x = Math.abs(t.x) < DEAD ? 0 : t.x, y = Math.abs(t.y) < DEAD ? 0 : t.y;
  return { steer: Math.max(-1, Math.min(1, x)), throttle: autoGas ? (y < -0.55 ? -1 : 1) : y > 0.35 ? 1 : y < -0.35 ? -1 : 0 };
}
export const resetTouch = () => { touch.x = 0; touch.y = 0; touch.boost = false; touch.drift = false; };
/** Pantalla táctil como entrada principal: en esos aparatos los controles arrancan encendidos. */
export const coarsePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
