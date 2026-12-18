# Estela Antigua

Juego 3D de velocidad y demolición para navegador (PC y celular), hecho con React Three Fiber. Proyecto personal de portfolio, con personajes, mundo y arte originales.

**Jugar online:** https://gonzoblasco.github.io/estela-antigua/

- Simulación en TypeScript puro a 60 Hz, separada del render y cubierta por tests (incluye un bot que juega perfecto).
- Bucles de velocidad, tres modos de brazo (manual, asistido, automático), controles táctiles y prueba de rendimiento integrada.
- Se puede empaquetar en un único archivo HTML.

Licencia MIT. Avisos de terceros en `THIRD_PARTY_NOTICES.md`.

```bash
npm install
npm run dev      # jugar en desarrollo
npm test         # simulación y bot
npm run build    # producción
SINGLE=1 npx vite build --outDir dist-single   # un HTML suelto (en Windows: definir SINGLE aparte)
```

## Controles
W A S D o flechas; mouse y clic (o F) para el brazo; Espacio turbo; Shift derrape; E pulso; Esc pausa. En Ajustes: apuntado automático, turbo alternable y menos movimiento.

## Prueba
Ajustes → «Registro de prueba» copia el registro de intentos; F3 muestra el contador de cuadros. Guion en `docs/PRUEBA.md`.

## Estructura
- `src/sim`: reglas en TypeScript puro, a 60 pasos por segundo. Sin React ni Three, por eso se puede testear.
- `src/render`: la escena. Solo lee la simulación.
- `src/game`: estado de pantallas, guardado y entrada.
- `src/ui`, `src/audio`: interfaz y sonido sintetizado.
- `src/sim/config.ts` y `world.ts`: números y mapa para ajustar.
