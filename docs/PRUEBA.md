# Guion de prueba con personas

Objetivo: ver si alguien que no conoce el juego lo entiende, llega al primer santuario y quiere reintentar. Cinco personas encuentran problemas grandes; no alcanzan para medir porcentajes.

## Antes
- Personas que no conozcan el juego ni a Gonzalo. Anotar dispositivo, navegador y cuánto juegan habitualmente.
- Pasarles el HTML tal cual, sin explicar nada. Si es posible, grabar la pantalla.
- Que abran Ajustes y activen el contador de cuadros (F3) solo si la prueba es de rendimiento.

## Durante
- Sin intervenir. «Sin ayuda» significa cero intervenciones verbales; si hubo una, anotarla y cuándo.
- Mirar dónde se traba, no qué dice después. Pedir opinión recién al final.
- Reintentar de verdad (apretar «Reintentar») vale más que decir «sí, lo repetiría».

## Después
- En Ajustes, «Registro de prueba», «Copiar registro» y pegarlo. Trae: intentos, rotos reales y contador, motivo de fin (ganó, perdió, reinició, salió), paso de práctica donde salió, tiempo hasta el primer rompimiento, GPU y p50/p95 de cuadro.
- «Rompe algo» es un evento del registro, no una impresión del observador.

## Cómo decidir
- Cualquier falla que se repita en 2 o más personas se corrige, aunque los números «pasen».
- Referencias (señal, no compuerta): 4 de 5 rompen algo en 30 s; 4 de 5 completan el primer santuario sin ayuda; 3 de 5 reintentan.
- Criterio negativo: si 2 o más se traban en el mismo paso de la práctica, el plan fracasó aunque el promedio sea bueno.
- Una línea «INCONSISTENTE» en el registro significa que el contador y los eventos no coinciden: es un error del juego.
- El bot con reacción humana se calibra después, con estos tiempos.


## Prueba de rendimiento en celular (H1)
1. Abrí el juego en el celular (en Android sirve el archivo HTML; en iPhone hace falta un enlace).
2. Ajustes > «Prueba de rendimiento (30 s, sin tocar nada)». Dejalo cargando y no toques nada.
3. Al terminar, «Copiar registro» y pegalo en un mensaje.
4. Anotá el modelo del celular, si estaba cargando y si había otras pestañas abiertas.
No hace falta saber jugar: maneja solo.
