# Librería de ejercicios · Firebirds SC

Web estática con los ejercicios de entrenamiento del club. Los datos (nombre, categoría, descripción y vídeo) se leen de una hoja de Google Sheets, así que para cambiar el contenido no hace falta tocar el código.

## Cómo añadir o cambiar contenido

Todo se hace en la hoja **Firebirds – Librería de ejercicios**, en la pestaña *Ejercicios*:

| Columna | Qué poner |
|---|---|
| Ejercicio | Nombre que se ve en la web |
| Categoría | Technical, Rondo, Possession Game, Position Game, Situation Game, Game o Finishing |
| Imagen | Nombre del archivo de la imagen subida al repositorio (por ejemplo `double-area.jpg`) |
| Descripción | Texto libre. Los saltos de línea se respetan |
| Vídeo (link) | Link de YouTube (puede ser "no listado") o de Google Drive |
| Visible | `Sí` (o `Yes`) para mostrarlo, `No` para ocultarlo sin borrarlo |

Los cambios salen en la web al recargar la página.

**Para un ejercicio nuevo:** sube su imagen a este repositorio y añade una fila en la hoja con ese nombre de archivo.

**Vídeos de Google Drive:** compártelos como "Cualquier persona con el enlace" para que se puedan ver.

## Requisito de la hoja

La hoja tiene que estar compartida como **"Cualquier persona con el enlace → Lector"**. Si no, la web no puede leerla.

## Archivos

- `index.html`, `styles.css`, `app.js`: la web.
- `config.js`: el ID de la hoja y el nombre del club.
- Las imágenes `.jpg`: diagramas de los ejercicios. `logo.png`: escudo del club.

## Match Observation

Page: `match-observation.html` (`#pre/<card id>` and `#post/<card id>`).
Cards come from the **Match Observation** tab of the club's Google Sheet (7v7 U9-U10, 9v9 U11-U12, 11v11 U13-U19). `age_group` can list several ages separated by commas, e.g. `U13-U14, U15-U19`. If the tab can't be read, the page uses the copy in `match-observation-data.js`.

Columns: `id, age_group, format, phase, principle, when_to_watch, watch_1, watch_2, training_idea_1, drill_url_1, training_idea_2, drill_url_2, source_reference`.

- One row per card. Keep `id` stable once coaches share links (leave it empty and one is made from age, format, phase and principle).
- `phase` must be one of: Attacking, Transition to Defend, Defending, Transition to Attack.
- Training ideas: `Activity name | Setup: … | Rule: … | Ask: …`.
- `drill_url`: optional, a library link such as `https://alvcorti.github.io/Ejercicios/library.html#3v2-build-up` (the part after `#` is the image file name without `.jpg`).
- Coaches' notes, ratings and priority stay in their own browser (localStorage) and are never in shared links.

### Drill options (Post-Game)
Tab **Match Observation Drills**: `card_id, watch, level, drill_url, rule, ask` — one row per drill option.
- `level` is `Simpler` or `Game-like`. Inconsistent / Not enough opportunities show a Simpler drill first; Consistent shows a Game-like drill first. "Show another drill" goes through the rest.
- Add as many rows as you like for a card and watch. If a card has no rows here, the `training_idea`/`drill_url` columns of the Match Observation tab are used.
