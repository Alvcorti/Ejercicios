# Bloque 4 · Propuesta para dirección deportiva

Nada de esto está escrito en la hoja ni publicado. La vista previa (imagen *Preview_bloque4_PostGame.png*) usa una copia local de la hoja con estas cuatro filas añadidas.

## 1. Recuento real antes de aplicar (hoja del 20 dic, idéntica a la del 18)

| | Hoy | Con las 4 filas |
|---|---|---|
| Conductas con al menos una tarea visible | 74 de 78 | 78 de 78 |
| Con los dos niveles | 60 | 60 |
| Con un solo nivel | 14 | 18 |
| Sin tarea | 4 | 0 |

Las cuatro sin tarea (todas Watch 1) tienen hoy dos referencias cada una, todas a fichas ocultas (5v5 / 5v4 Compact Defending y Defensive Line Work). No se tocan.

## 2. Filas propuestas para *Match Observation Drills*

Clave exacta de cada registro: `card_id` + `watch` + `level` + `drill_url`. Valor anterior: no existe (filas nuevas). Se añadirían al final de la pestaña (filas 221–224); la web las encuentra por la clave, no por la posición.

### A · 9v9 · U11-U12 · Reorganize behind the ball · Watch 1

- `card_id`: `u11-12-9v9-transition-to-defend-reorganize-behind-the-ball`
- `watch`: `1` · `level`: `Game-like`
- `drill_url`: `https://alvcorti.github.io/Ejercicios/library.html#6v6-small-sided` (6v6 Small Sided)
- `rule`: Once everyone is behind the ball, the nearest player slows the attack. The next player covers the inside pass while the far-side player tucks in.
- `ask`: When your teammate steps out, where can you stand to close the middle and still see the far goal?

### B · 11v11 · U13-U14 y U15-U19 · Reorganize behind the ball · Watch 1

- `card_id`: `u13-19-11v11-transition-to-defend-reorganize-behind-the-ball`
- `watch`: `1` · `level`: `Game-like`
- `drill_url`: `https://alvcorti.github.io/Ejercicios/library.html#6v6-small-sided` (6v6 Small Sided)
- `rule`: As the ball moves across the pitch, the two defensive lines slide together. The far side narrows before the next receiver takes a touch.
- `ask`: Which gap opens between the lines if only the nearest player follows the switch?

### C · 9v9 · U11-U12 · Concede space / compact · Watch 1

- `card_id`: `u11-12-9v9-defending-concede-space-compact`
- `watch`: `1` · `level`: `Game-like`
- `drill_url`: `https://alvcorti.github.io/Ejercicios/library.html#high-press-small-sided-game` (High Press Small-Sided Game)
- `rule`: When a pass beats the first press, the nearest player delays the ball. The rest recover together until the space behind is covered.
- `ask`: What tells you to drop with your teammates instead of chasing the ball?

### D · 11v11 · U13-U14 y U15-U19 · Concede space / compact · Watch 1

- `card_id`: `u13-19-11v11-defending-concede-space-compact`
- `watch`: `1` · `level`: `Game-like`
- `drill_url`: `https://alvcorti.github.io/Ejercicios/library.html#high-press-small-sided-game` (High Press Small-Sided Game)
- `rule`: When the receiver breaks the press and faces forward, the deepest players drop together. The nearest midfielder screens the next forward pass.
- `ask`: Who calls the drop, and what tells the line it can step up again?

## 3. Para validar

- **6v6 Small Sided** (12 jugadores, cuatro miniporterías, U9-U19) ya figura como **Simpler** en Watch 2 de esas mismas tarjetas (filas 27 y 131) y en Concede space / compact Watch 2 (filas 42 y 147). Aquí sería **Game-like** para Watch 1, otra conducta: no ocupa los dos niveles de una misma conducta, pero la misma ficha tendría distinto nivel según la conducta.
- **High Press Small-Sided Game** (7v7 con porteros, 14 participantes, U11-U19) ya es **Game-like** en Limit space Watch 1 (filas 213 y 214).
- Las reglas propuestas no cambian la puntuación de cada ficha. Las cuatro conductas quedarían solo con nivel Game-like: con Inconsistent o Not enough opportunities, la web dice que aún no hay una tarea más sencilla y sugiere facilitarla (más espacio, menos rivales). No se asigna la misma ficha a los dos niveles para rellenar el hueco.

## 4. Texto de Simpler (cambio de código, probado, pendiente de publicar)

Con Inconsistent y una opción Simpler, la web decía *“…so this is a simpler drill: fewer players and more repetitions to build the habit.”* En 16 de las 60 conductas con los dos niveles, esa primera opción Simpler necesita tantos jugadores o más que la Game-like. Texto nuevo:

> You rated this Inconsistent. Focus on one cue from the match. Repeat the situation, then check whether the players recognise the cue without a reminder.

Los textos de Consistent y Not enough opportunities no cambian.

## 5. Las 16 conductas en las que la opción Simpler no tiene menos jugadores

Para comprobar que la regla de esa primera opción Simpler permite practicar la conducta (la cifra de jugadores por sí sola no decide la dificultad).

| Tarjeta | Watch | Primera Simpler (mín. jugadores) | Primera Game-like (mín.) | Regla de la Simpler |
|---|---|---|---|---|
| Build play · 11v11 · U13-U14 y U15-U19 | 2 | 3 Team Possession Breaking the Line (18) | 3v2 Build Up (12) | The wide players must stay on the outside line; a pass into the intermediate zone after the ball went wide scores 2. |
| Create opportunities · 11v11 · U13-U14 y U15-U19 | 2 | Progressive Rondo (15) | Position Game Attacking Mid Third (12) | A pass to a player who arrived into the far zone with a run (not standing there) scores double. |
| Finish · 11v11 · U13-U14 y U15-U19 | 1 | 3-Phase Attacking in the Final Third (11) | 2v2 Lateral Cross and Counter (10) | In the wide phases, one central attacker attacks the near post and the other the far post; a first-time finish from the cross counts double. |
| Progress play · 11v11 · U13-U14 y U15-U19 | 2 | Switching Play Fitness Rondos (14) | Possession 7v5 Switch to Progress (12) | After 5 passes, the team must switch to the other grid; a switch within 2 touches of receiving scores double. |
| Counterattack / play forward · 11v11 · U13-U14 y U15-U19 | 1 | Rondo Transition to 8v4 (13) | 5v5 +2 Possession Game (12) | When the 4 defenders win the ball they have 7 seconds to score in a mini-goal; a goal after a forward pass within those 7 seconds counts double. |
| Progress play · 7v7 · U9-U10 | 1 | 4v4+4 Overloads (12) | 6v6 Small Sided (12) | The player on the ball must always have two teammates close by making a triangle; a pass to a neutral that comes straight back scores a point. |
| Progress play · 7v7 · U9-U10 | 2 | Pass and Move Squares (12) | 3 Team Possession 6v3 (9) | After every pass, the player must move to a new cone straight away. |
| Counterattack / play forward · 7v7 · U9-U10 | 1 | 3 Team 4v2 Rondo (12) | 6v6 Small Sided (12) | When the defenders win the ball, a forward pass to their team in the other grid within 5 seconds scores 2. |
| Counter-press · 7v7 · U9-U10 | 2 | 5 Team Rondo (10) | 3 Team Possession 6v3 (9) | When the pair loses the ball, one presses the ball and the partner moves closer to block the nearest pass. |
| Regroup · 7v7 · U9-U10 | 2 | 3 Team 4v2 Rondo (12) | 6v6 Small Sided (12) | When a defender is beaten, he must sprint back into the grid straight away to help his partner. |
| Reorganize behind the ball · 7v7 · U9-U10 | 2 | 4v4+4 Overloads (12) | 6v6 Small Sided (12) | The defending team must move across together when the ball goes to a neutral; if one player stays behind, the attackers score double. |
| Create opportunities · 9v9 · U11-U12 | 1 | Positional Rondo (12) | Position Game Attacking Mid Third (12) | The two central players must show between the defenders; a pass into them that is played forward first time counts as 2 points. |
| Finish · 9v9 · U11-U12 | 1 | 3-Phase Attacking in the Final Third (11) | 2v2 Lateral Cross and Counter (10) | In the wide phases, one central attacker attacks the near post and the other the far post; a first-time finish from the cross counts double. |
| Limit space · 9v9 · U11-U12 | 2 | Positional Rondo 5v2 (15) | 8v5 Attacking Situation (13) | The two defenders score a point every time they force a pass backward or sideways; a pass through the middle of them gives the attackers 2 points. |
| Counterattack / play forward · 9v9 · U11-U12 | 1 | Rondo Transition to 8v4 (13) | 5v5 +2 Possession Game (12) | When the 4 defenders win the ball they have 7 seconds to score in a mini-goal. A goal after a forward pass within those 7 seconds counts double. |
| Retain possession or hold shape · 9v9 · U11-U12 | 2 | Directional Rondo 2 (10) | 3 Team Possession 6v3 (9) | When the defenders win the ball, their teammates must offer two passing options straight away; a transfer to their own grid within 5 seconds scores 2. |

16 conductas: 11 con más jugadores y 5 con los mismos.
