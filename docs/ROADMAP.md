# Meta final
Un juego que corra en PC y en celular, que se pueda mandar por WhatsApp y que un amigo, sin explicación, rompa su primer cristal en menos de un minuto y quiera jugar otra vez.

# Cómo sabemos que "impresiona" (criterios medibles; son punto de partida, se ajustan con datos)
1. Primer rompimiento en 60 s o menos, sin ayuda, en 4 de 5 personas (el registro de prueba ya mide el tiempo al primer rompimiento).
2. Rejuego: 3 de 5 vuelven a jugar sin que se lo pidas.
3. Celular de gama media (2021 o más nuevo): tiempo por cuadro de 33 ms o menos en la mediana y 50 ms o menos en p95. Estimación inicial: ningún celular medido todavía.
4. Regla: toda falla repetida en 2 o más personas se corrige antes de agregar contenido. Con 5 personas los porcentajes son señal, no prueba.

# Hechos que condicionan el plan
- **iPhone no corre un HTML adjunto.** Un archivo HTML recibido por WhatsApp se abre en la vista previa de iOS, que no ejecuta JavaScript (fuentes: foros de Apple y de Construct; falta probarlo con tu WhatsApp). En Android y en PC el archivo sí funciona. Para iPhone hace falta un enlace.
- **Peso gráfico:** hoy unos 292 mil triángulos por cuadro sumando todas las pasadas (medido en v0.4.3, render por software; una cifra anterior de 358 mil usaba otro método). El cuello real puede ser el costo de píxeles (resolución y sombras), sin medir. Las guías de 2026 ubican a un celular de gama media en el orden de decenas de miles. Es una referencia de blog, no una medición: por eso el hito 1 mide en celulares reales.
- **Lo que ya favorece el port:** la simulación está separada del dibujo, el brazo automático ya existe como regla pura (v0.4.2) y el registro de prueba ya mide cuadros y GPU.
- **Nadie ajeno a vos jugó todavía.** Los aros (v0.4.1) y el brazo automático (v0.4.2) se agregaron sin prueba humana.

# Ya hecho (detalle en el registro)
Isla Umbral jugable (manejo, impulso, brazo con 3 modos, turbo, derrape, pulso, 3 aros de luz, saltos, 3 santuarios, medallas, guardado), menús, práctica guiada, atmósfera, registro de prueba con guion (docs/PRUEBA.md) y contador de cuadros (F3). 63 tests.

# Hitos (en orden; cada uno cambia una sola cosa y tiene criterio de salida)
Tamaños son estimaciones relativas, no horas medidas.

- [ ] **H0. Prueba cruda en escritorio** (podés hacerla hoy; tamaño: chico, sin código). Jugás una partida completa y se la pasás a 3 personas por PC o Android con docs/PRUEBA.md. Contenido congelado. Salida: 3 registros copiados y una lista de fallas; las repetidas se corrigen.
- [ ] **H1. Prueba de rendimiento en celular, sin controles táctiles** (construido en v0.4.3; faltan los números de celulares reales). Un botón en Ajustes corre 30 s con el bot manejando y devuelve GPU, p50, p95, triángulos y llamadas de dibujo. Así se mide un celular real sin construir la interfaz táctil. Salida: números de al menos 2 celulares (un Android de gama media y un iPhone).
- [ ] **H2. Enlace para iPhone** (tamaño: chico; publica algo, necesita tu OK). Versión web con link para abrir desde WhatsApp. El archivo HTML sigue valiendo para Android y PC. Salida: abrir el link desde WhatsApp en un iPhone y en un Android y llegar al menú.
- [ ] **H3. Perfil de calidad móvil** (tamaño: medio). Densidad de pasto, resolución de terreno, sombras y resolución de pantalla pasan a parámetros y se eligen por medición. Sin tocar la jugabilidad. Salida: se cumple el criterio 3 en el celular de gama media del H1.
- [ ] **H4. Controles táctiles** (tamaño: medio). Horizontal, stick, botones de turbo, derrape y pulso, brazo automático por defecto, textos sin nombres de teclas, práctica adaptada, pantalla completa. Salida: un amigo en celular rompe su primer cristal en 60 s o menos sin ayuda.
- [ ] **H5. Prueba con amigos en celular** (3 a 5 personas). Se corrigen las fallas repetidas.
- [ ] **H6. Lo que impresiona** (tamaño: grande; una cosa por vez, elegida con datos de H0 y H5): primeros 60 segundos, un santuario con dos rutas, segunda isla, modelos y vegetación con más detalle, botón de compartir resultado por WhatsApp.
- [ ] **H7. Entrega:** pantalla de carga, ícono y "agregar a inicio", dividir el paquete si se publica por link, avisos para audio en iPhone.

# Lo que NO se hace todavía
Bot que imita a un humano (después de H5), cambiar teclas, escala de texto e inglés (hasta que alguien lo pida), segunda isla (H6), multijugador.

# Riesgos, de mayor a menor
1. El peso gráfico puede obligar a recortar la estética en celular (H1 y H3 lo miden antes de decidir).
2. iPhone sin enlace: la mitad de los amigos puede no poder jugar (H2).
3. Aros y brazo automático sin prueba humana (H0).
4. El audio en iPhone exige un toque del jugador para sonar; hay que verificarlo en un iPhone real.

# Mesa de expertos (modo simulado: un solo Claude interpretando roles; no son opiniones independientes)
- Abogado del diablo: el roadmap anterior eran 13 casillas sin orden, sin criterio y sin meta; "impresionar" no se podía medir.
- Producto: se definió "impresiona" con 3 números (primer rompimiento, rejuego, fluidez).
- Rendimiento: lo móvil se mide antes de diseñar controles; si no, se diseña para un celular imaginario.
- Marketing y usuario final: el canal real es WhatsApp y el obstáculo real es iPhone.
- Arquitectura: el port es sobre todo entrada y calidad gráfica; la simulación no cambia.
- UX: la práctica guiada y los textos mencionan teclas; deben decir acciones.
- QA: cada hito cambia una variable para saber qué causó cada resultado.
- Seguridad y legal: publicar un enlace es publicar; el juego es original (sin personajes ni assets de terceros), pero la decisión de publicar es tuya.
- Costos: H0 y H1 son baratos y destraban todo; H6 es lo más caro y va último.
- Decisión de Dirección: orden H0, H1, H2, H3, H4, H5, H6, H7.

# Registro
- 5/12/2026: v0.1. 15 tests. Prueba en Chromium con render por software: recorrido de pantallas, pausa, victoria y derrota forzadas, guardado, sin red, sin errores de consola.
- Errores encontrados y corregidos: el cielo no compilaba (shader); Enter en la intro arrancaba la partida; el santuario podía activarse antes de enseñar el brazo; límites de tiempo demasiado holgados (presión 0,20 a 0,26); un árbol tapaba la cámara al inicio.
- 5/12/2026: se quitaron dos avisos de consola. THREE.Clock: lo crea React Three Fiber 9.8; three queda fijado en 0.182.0 (la deprecación llega en r183). Rapier: error de la propia librería (la dependencia se quitó en v0.4.5).
- 5/12/2026: v0.2. La jugabilidad no se entendía (objetivo, impulso, controles y adónde ir). Se agregó pantalla de misión, práctica guiada de 8 pasos con demos reales de la simulación y distancia al santuario. 32 tests. Falta confirmar con una persona que ahora se entiende.
- 5/12/2026: v0.3, pulido de escritorio (elegido tras la mesa de 10 roles simulados). Manejo, arranque en un toque, música por nivel, anillos por tramos, opciones de accesibilidad, atmósfera nueva y mallas de objetivos unidas (de unas 394 a 287 llamadas de dibujo en el navegador de prueba, desde la vista inicial; los triángulos casi no cambian). 40 tests. Se quitó la pantalla de misión previa. Sin probar por una persona.
- 5/12/2026: v0.3.1. Error encontrado jugando (Gonzalo): durante un santuario los cristales libres se rompían sin descontar y se perdía la prueba. Ahora lo libre se oculta durante la prueba, el contador sube («Rotos 3 de 8») y los escombros son más chicos y breves. 42 tests. El bot no lo detectaba porque ya sabía cuáles contaban.
- 7/12/2026: v0.4.0, hito 1 reducido tras el debate real de 6 agentes (todos votaron cambiar el plan). Registro de prueba copiable (rotos por eventos aparte del contador, motivo de fin, pausa aparte de abandono, paso de práctica, tiempo al primer rompimiento, GPU y p50/p95), derrota que dice qué impulso faltó y contador de cuadros (F3). 54 tests. El bot humano queda para después de probar con personas. En el navegador de prueba por software los cuadros no sirven como medida (2 fps).
- 7/12/2026: v0.4.1. Los aros ahora son bucles jugables al estilo de los clásicos de velocidad: se entra con Llama (24 o más), la velocidad se gasta al subir y se recupera al bajar; mantener W compensa la subida; si se agota arriba te soltás y caés. Un aro por plataforma de turbo (la plataforma da la carrera). Completar da +300 y +35 de impulso. Reemplaza al riel guiado de velocidad fija. 58 tests. Contenido nuevo agregado durante la fase de medir: avisar a quien pruebe. Sin probar a mano: cómo se siente, y si la cámara acompaña bien la vuelta.
- 7/12/2026: v0.4.2. Ajuste "Brazo" con tres modos: manual (mouse y clic), asistido (apunta solo, golpeás vos) y automático (apunta y golpea solo al haber algo al alcance). La regla vive en la simulación (armControl), así el celular la reutiliza tal cual. En pantallas táctiles arranca en automático; en escritorio, manual. Migra el ajuste viejo de apuntado. 61 tests. Falta: controles táctiles (stick y botones) para completar el port.
- 14/12/2026: v0.4.3. H1 construido: Ajustes > «Prueba de rendimiento» recorre la isla 30 s sin tocar nada (5 tramos, turbo, derrape, brazo automático) y entrega un informe copiable con mediana y p95 de cuadro, triángulos y llamadas de dibujo por cuadro (suma de todas las pasadas), geometrías, texturas, GPU, resolución, ratio de píxeles, núcleos y memoria. En el navegador de prueba por software dio unos 292 mil triángulos por cuadro (mediana, incluye sombra y efectos) y 98 llamadas; los cuadros por segundo de ese entorno no sirven. La versión interna del registro de prueba figuraba como 0.4.0: corregido. 62 tests. Falta: correrla en un Android de gama media y en un iPhone.
- 14/12/2026: v0.4.4. Gonzalo abrió el HTML dentro de la app de Claude en un iPad Pro M1 y vio todo negro. No se pudo reproducir en iPad (no hay WebKit en el entorno de prueba). Causa probable, reproducida con una política de seguridad restrictiva: los escombros usan Rapier (WebAssembly) y un visor que no permite compilar WebAssembly hacía caer toda la pantalla. Ahora los escombros están aislados (sin ellos el juego sigue), el dibujo 3D tiene un aviso con el motivo si falla, y la página muestra «Cargando…» o el error en vez de negro. Pendiente: probar el mismo archivo en Safari del iPad (abriéndolo desde Archivos o un enlace); escombros sin Rapier si el visor lo sigue bloqueando. Los visores dentro de apps no son el destino de entrega: el destino es Safari o Chrome.
- 14/12/2026: revisión con 6 agentes reales (acta en debate2/acta.md). Cambios al plan, pendientes de tu OK: (1) antes de H2, dos comprobaciones sin costo: abrir v0.4.4 desde Archivos en Safari del iPad y mandarte el HTML por WhatsApp a un celular propio; (2) quitar Rapier y reemplazar los escombros por instancias; (3) H1 también registra resolución, y la prueba descarta menos cuadros lentos; (4) criterio 0: llega al menú en su aparato; H4 y H5 con 4 de 5 y criterio de salida; (5) antes de publicar: avisos de terceros, licencia propia, solo la carpeta de build, sin nombres de marcas ajenas en textos públicos.
- 14/12/2026: v0.4.5 (opción A de la revisión). Se quitó Rapier por completo: los escombros son dos mallas instanciadas con gravedad, rebote contra la altura del terreno y fricción (src/render/debris.ts, con test). El archivo único bajó de 3,58 MB a 1,33 MB y ya no contiene WebAssembly, así que un visor que lo bloquee no afecta al juego (verificado con una política de seguridad restrictiva en Chromium; en el iPad sigue sin probar). Nuevo ajuste «Calidad gráfica»: alta (resolución hasta 1,5 y sombras de 2048) o ahorro (resolución 1 y sombras de 1024); arranca en ahorro en pantallas táctiles. La prueba de rendimiento ahora cuenta todos los cuadros hasta 2 s (antes descartaba los de más de 500 ms), muestrea todos los cuadros y registra la calidad. 63 tests. Sigue pendiente: tus dos comprobaciones (v0.4.4 o posterior desde Archivos en el iPad, y el HTML por WhatsApp a un celular propio).

### v0.5.0 — H4 mínimo: controles táctiles y HUD de celular (14/12)
- Motivo: captura real en iPhone 14 Pro (v0.4.5 carga y se ve, pero sin control táctil y con HUD apretado).
- Stick flotante izquierdo, botones TURBO / DERRAPE / PULSO (+ GOLPE si el brazo no es automático), pausa, acelerar solo, aviso de girar el celular, HUD compacto con zonas seguras.
- Verificado solo en Chromium emulando táctil (horizontal 844x390 y vertical 390x844): el stick gira el buggy. NO verificado: tacto real, iPad, audio en iOS, fps reales.
- 66 tests.

### v0.6.0 — Paso 1: «que no se corte» (22/12)
- Motivo: partida de Gonzalo («es fácil chocar con algo y perder velocidad»; volver tras un par de minutos, poco) y auditoría en docs/AUDITORIA.md.
- Desde Llama (24) los árboles se rompen (se pierde 8% de velocidad). Por debajo, el choque desvía por el costado en vez de rebotar hacia atrás.
- Cristales libres reaparecen a los 30 s y árboles a los 20 s, siempre a más de 35 m del auto.
- Prueba del Brote: 28 → 40 s (medallas con el mismo tiempo usado).
- La presión del bot ahora es la mediana de 60 salidas. Verificado con tests y navegador por software; falta jugarlo una persona.

### v0.7.0 — Paso 2: el Acechador (prototipo gris, 22/12)
- Despierta a los 45 s. Persigue a 22 (29 si queda a más de 80 m), por debajo de la máxima (31). Flota e ignora árboles y rocas.
- Si te alcanza por debajo de Llama: −30 de turbo y mitad de velocidad. Embestida desde Llama, brazo o pulso lo aturden 9 s (+400, +20 de turbo).
- Fuera de las pruebas y de la práctica; 6 s de gracia al terminar una prueba. Sin vida ni fin de partida.
- Pregunta a responder jugando: ¿da ganas de seguir, o molesta? Si no divierte, plan B: cuenta regresiva opcional de la isla.

### Acechador, segunda vuelta (22/12)
- Jugado por Gonzalo: lo frenó 3 veces; «yo lo cazaba». Pidió distancia visible, que no tarde, y menos simpleza (visual y de comportamiento).
- Ahora es presa: 3 golpes; tras cada uno huye; carga con aviso y queda agotado si fallás tu parte o la esquivás; al derribarlo vuelve a los 25 s con más furia. Aparece a los 20 s.
- Distancia y dirección en pantalla, sonar por cercanía y cuerpo nuevo. Sin probar por una persona.
- Astucia (pedido de Gonzalo): te ronda por el costado, anticipa tu marcha, finta si te le venís encima y embiste blindado (de frente solo lo frena Aurora). Un cazador automático todavía lo derriba unas 2 veces cada 90 s: falta calibrar con personas.

## Devolución de la v0.8.0 (22/12/2026, partida del autor)

| Punto | Respuesta | Qué se hace |
|---|---|---|
| Costo de derribar al Acechador | «sí» (no dice si fácil o justo) | Sin cambios de números |
| ¿Se entiende cuándo atacar y esquivar? | Sí | Se mantiene |
| Finta | «sí» (se lee como inteligente; a confirmar) | Se mantiene |
| ¿Ganas de otra partida? | Sí | Se mantiene |
| General | «muy bueno e interesante» | Plan B (cuenta regresiva) no hace falta por ahora |

Es una sola persona y es el autor: falta probarlo con terceros.
