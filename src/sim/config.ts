/** Todos los números ajustables viven acá: se cambia el diseño sin tocar la lógica. */
export const STEP = 1 / 60;
export const TIERS = [
  { name: 'Reposo', min: 0, color: '#8fa3ad' },
  { name: 'Chispa', min: 12, color: '#5ff2d6' },
  { name: 'Llama', min: 24, color: '#ffb23e' },
  { name: 'Aurora', min: 36, color: '#ff6fd8' },
] as const;
export const CAR = {
  radius: 1.7, maxSpeed: 31, boostSpeed: 47, reverseSpeed: 10,
  accel: 17, boostAccel: 34, brake: 36, drag: 5, overDrag: 9,
  turn: 2.35, driftTurn: 3.1, slopeGravity: 14, gravity: 30,
  boostDrain: 26, driftGain: 9, regen: 2.5,
  /** Volante progresivo: cuánto tarda en doblar a fondo y en volver al centro. */
  steerIn: 7.5, steerOut: 12,
  /** Salida de derrape: sostenerlo premia con un empujón, siempre por debajo de Aurora. */
  kickAfter: 0.8, kickBig: 1.6, kickSmall: 7, kickLarge: 11, kickCap: 35,
};
/** Aros: hace falta Llama para entrar; el impulso se gasta al subir y se recupera al bajar. Mantener W compensa la subida. */
export const LOOP = { min: 20, gate: 3.6, gravity: 8, accel: 0.5, drag: 1, stall: 3, fall: 6, bonus: 300, energy: 35 };
/** Que no se corte: a partir de Llama los árboles se rompen, los choques desvían y la isla se vuelve a llenar. */
export const FLOW = { treeTier: 2, treeKeep: 0.92, deflectFrom: 0.35, deflectLoss: 0.45, treeBack: 20, targetBack: 30, backDist: 35 };
/** Acechador (prototipo): más lento que vos para que escapar sea posible; sin vida ni fin de partida. */
export const HUNTER = { wake: 45, spawnDist: 60, speed: 22, farSpeed: 29, farDist: 80, turn: 1.7, radius: 2.2, ramTier: 2, stun: 9, sated: 6, energyTaken: 30, slow: 0.5, points: 400, energyGiven: 20 };
export const ARM = { reach: 8.5, halfAngle: 0.65, swing: 0.28, cooldown: 0.5 };
export const PULSE = { radius: 22, maxTier: 2, maxHeld: 2 };
export const CHAIN_WINDOW = 3.5;
export type Kind = 'brote' | 'pilar' | 'coraza' | 'nucleo';
export const KINDS: Record<Kind, { tier: number; radius: number; points: number; energy: number; label: string }> = {
  brote: { tier: 1, radius: 1.5, points: 100, energy: 7, label: 'Brote de cristal' },
  pilar: { tier: 2, radius: 2.0, points: 250, energy: 12, label: 'Pilar de piedra' },
  coraza: { tier: 3, radius: 3.4, points: 600, energy: 25, label: 'Coraza antigua' },
  nucleo: { tier: 1, radius: 1.4, points: 150, energy: 40, label: 'Núcleo de pulso' },
};
