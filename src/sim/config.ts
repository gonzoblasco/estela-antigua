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
/** Acechador: una presa que se defiende. Aguanta varios golpes, huye, se cansa y embiste. Sin vida ni fin de partida. */
export const HUNTER = {
  wake: 20, spawnDist: 55, radius: 2.4, turn: 1.7, ramTier: 2, armorTier: 3,
  speed: 21, farSpeed: 29, farDist: 80, fleeSpeed: 26, fleeSecs: 6,
  /** Carga: aviso, embestida recta y un rato agotado. */
  /** Astucia: a qué distancia te ronda cuando venís rápido, su costado preferido cuando vas lento y cuánto anticipa tu marcha. */
  keepAway: 28, flank: 15, lead: 0.8, front: 0.6, dodgeAt: 30, safeSpeed: 12,
  /** Finta: salto lateral cuando te le venís encima. Tiene recarga, así que se lo puede engañar. */
  feintAt: 22, feintSpeed: 40, feintSecs: 0.4, feintCooldown: 3, feintRage: 0.5,
  chargeMin: 10, chargeMax: 34, windup: 0.9, dashSpeed: 42, dashSecs: 0.9, tired: 2.2, cooldown: 7,
  hp: 3, guard: 1.6, sated: 4, down: 25, energyTaken: 30, slow: 0.5, points: 300, killPoints: 1500, energyGiven: 20,
  /** Cada derribo lo devuelve más rápido y con cargas más seguidas. */
  rageMax: 3, rageSpeed: 1.2, rageCooldown: 1.6,
};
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
