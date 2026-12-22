# Estela Antigua: documento de diseño (v0.4)

Proyecto personal y original. No deriva de documentos de terceros.

## Frase
Manejás una reliquia sobre una isla dormida; tu velocidad es tu fuerza, y con ella despertás tres santuarios para encender la torre.

## Pilares
1. **El impulso es el arma.** Manejar bien y demoler son una sola habilidad.
2. **Calma y tensión.** La isla se explora sin reloj; el reloj vive en los santuarios.
3. **Leer antes de llegar.** El anillo de cada objetivo dice qué impulso pide, por color y por cantidad de tramos (1 Chispa, 2 Llama, 3 Aurora).

## Impulso
| Nivel | Velocidad | Rompe |
|---|---|---|
| Reposo | menos de 12 | nada embistiendo |
| Chispa | 12 | brotes de cristal |
| Llama | 24 | pilares de piedra |
| Aurora | 36 (turbo, máximo normal 31) | corazas antiguas |

El brazo hereda el nivel actual y en reposo conserva Chispa: sirve para golpear de costado sin chocar.

## Recursos
Turbo (energía: se recupera rompiendo y derrapando). Pulso (se consigue en núcleos blancos, máximo 2, rompe hasta Llama en un radio de 22).

## Isla Umbral
| Santuario | Límite | Oro / plata (segundos sobrantes) | Presión del bot |
|---|---|---|---|
| Brote | 40 s | 25 / 19 | 0,35 (mediana de 60 salidas) |
| Llama | 24 s | 10 / 5 | 0,36 |
| Aurora | 23 s | 9 / 4 | 0,43 |

## Manejo
Volante progresivo, arranque con empuje (Chispa en menos de 0,7 s) y salida de derrape: sostener 0,8 s o 1,6 s da un empujón al soltar, con tope 35 para que Aurora siga pidiendo turbo.

Presión = tiempo del bot / límite. El bot conoce las posiciones, así que una persona tardará más: hay que calibrar jugando.

## Estética
Naturaleza amplia y semirrealista, ruinas claras con vetas de luz, cielo de atardecer y mar. Todo generado en código.

## Decisiones (Gonzalo, 5/12/2026)
Manejo tipo auto; proyecto personal; GDD propio; React Three Fiber; islas de zona abierta; primero una isla pulida; el impulso es tu arma; reloj solo en desafíos; buggy reliquia; entrega en zip.
Asumidas al no responder: cámara de persecución elevada, brazo libre en 360° con marca, loops guiados. Asumidas por mí: textos en español, nombres.

## Enseñanza
«Jugar» deja manejando en un toque y la misión se muestra andando. En la isla hay tres pasos (acelerar, romper, entrar a un santuario); acelerando en línea recta se llega al primero en menos de 12 s. Rebote, brazo, turbo, derrape y pulso se explican cuando hacen falta. La práctica guiada de 8 pasos queda opcional en el menú.

## Audio
Cada nivel de impulso suma una capa a la música: bajo (Chispa), percusión (Llama), melodía aguda (Aurora).

## Accesibilidad
Ajustes: apuntado automático, turbo alternable y menos movimiento (arranca según la preferencia del sistema). Golpear también con F. Pendiente: cambiar teclas, escala de texto e inglés.

## Registro de prueba
Se guarda en el navegador, sin red. Cuenta los cristales rotos por eventos aparte del contador y marca cualquier diferencia. La derrota dice cuántos faltaron, qué impulso pedían y a cuál se llegó.

## Mobile (decidido, sin construir)
Horizontal y apuntado automático. Primero se pule escritorio.
