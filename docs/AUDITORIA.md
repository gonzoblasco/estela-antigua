# Auditoría de jugabilidad (22/12/2026, v0.5.0)

Mediciones con la simulación pura y el bot, sin personas. Un bot no es un jugador: sirve para medir números, no para decir si divierte.

## Números medidos
- Aceleración sin turbo: Chispa a 0,5 s, Llama a 1,2 s, tope 31 m/s a 1,6 s. Con turbo: Aurora a 1,05 s.
- Turbo: un tanque lleno dura 3,8 s (2,8 s en Aurora). La energía solo se regenera sola por debajo de 25 (de 0 a 25 en 10 s); el resto viene de romper (+7 a +40), derrapar (+9/s) y aros (+35).
- Giro a fondo: radio de unos 19 m a 30 m/s (14 m derrapando, 33 m a 45 m/s). Hay 143 árboles, 19 rocas y 9 columnas en una isla de radio 210 m.
- Distancias: la isla se cruza en unos 14 s; del inicio a los santuarios hay 77, 235 y 234 m.
- Contenido: 31 objetivos libres (recorrido ávido ≈ 37 s) y 3 pruebas con tiempo límite total de 75 s. Hay 3 aros, todos iguales.
- Bot en las pruebas: el Santuario de la Llama se gana en 8,5 s de 24 (también sin turbo ni derrape); el de la Aurora es imposible sin turbo (0 de 6, por diseño); el del Brote, el primero, fue el más difícil para el bot (5 de 6, y 3 de 6 con reflejos lentos).
- Aros: se completan a partir de 24 m/s aunque no se acelere; a 20 hace falta mantener W. La ruta natural pad de turbo → aro funciona.

## Lo que esto sugiere (hipótesis, falta contrastar con jugadores)
1. Los escalones de impulso (Chispa y Llama) se alcanzan en poco más de un segundo: solo Aurora exige una decisión.
2. El contenido dura pocos minutos y se repite (3 aros iguales, 3 santuarios con el mismo patrón).
3. La curva de dificultad parece invertida: la primera prueba castiga más al bot que la segunda.
4. Con un radio de giro de 19 a 33 m y árboles cada 17 m, el turbo es difícil de usar fuera de las rectas despejadas.
