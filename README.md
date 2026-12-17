# My Quest — Crónicas de Morcar

Tributo jugable a HeroQuest en el navegador, con estética de tablero clásico y toque 16-bit.

**Jugar:** https://ferjrm-8.github.io/My_Quest/

## Modos de juego

1. **Misión clásica 1 — La Prueba.** Destruye a la Gárgola Verag y escapa por la escalera.
2. **Misión clásica 2 — El Rescate de Sir Ragnar.** Libéralo de las celdas y escoltadlo hasta la salida; si muere, la misión fracasa.
3. **Mazmorra aleatoria (modo continuo).** Tablero procedural nuevo en cada partida, con jefe supremo y descenso por pisos cada vez más duros. Derrotar al jefe abre la salida; purgar toda la mazmorra da botín extra, y huir antes es posible, sin recompensa.

Al completar la campaña clásica se continúa en el modo aleatorio. La progresión (oro, equipo, habilidades, misiones completadas, piso y partida en curso) se guarda en el navegador: recargar la página no pierde nada.

## Cómo se juega

- 1–4 jugadores en el mismo dispositivo; los héroes que no controle nadie los lleva la IA.
- Turno por héroe: tira 2d6 de movimiento, haz clic en cualquier casilla alcanzable para caminar hasta allí (las trampas se disparan al pisarlas) y realiza 1 acción: atacar, hechizo, buscar tesoro, buscar trampas/puertas secretas, desarmar o habilidad especial.
- Después actúa Morcar: los monstruos despiertos avanzan y atacan al héroe más débil a su alcance.
- Dados de combate clásicos: calaveras hieren, escudos blancos defienden a los héroes y escudos negros a los monstruos.
- Los 12 hechizos elementales hacen lo que dice su carta. Las habilidades activas se usan una vez por misión y la armería tiene un objeto por hueco (sin apilar escudos ni armaduras).

## Desarrollo

```bash
npm install
npm run dev     # servidor local
npm run build   # comprobación de tipos + build de producción
```

React 19 + TypeScript + Vite + Tailwind CSS 4. Sin backend: todo el estado vive en el navegador (`localStorage`).
