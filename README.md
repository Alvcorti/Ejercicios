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

Cada dispositivo guarda la lista de ejercicios 10 minutos para no descargarla en cada página. Biblioteca, sesiones y Post-Game muestran «Exercise library checked at … · valid until …» con un botón **Refresh**: los cambios de la hoja salen en un máximo de 10 minutos, o al momento con Refresh. Si la hoja no responde, se muestra la última copia avisando de que puede estar desactualizada, con **Try again**.

**Para un ejercicio nuevo:** sube su imagen a este repositorio y añade una fila en la hoja con ese nombre de archivo. GitHub crea solo las copias pequeñas del diagrama (carpeta `thumbs/`, acción *Diagram thumbnails*); hasta entonces la web muestra la imagen original, más lenta pero correcta.

**Vídeos de Google Drive:** compártelos como "Cualquier persona con el enlace" para que se puedan ver.

## Requisito de la hoja

La hoja tiene que estar compartida como **"Cualquier persona con el enlace → Lector"**. Si no, la web no puede leerla.

## Archivos

- `index.html`, `styles.css`, `app.js`: la web.
- `config.js`: el ID de la hoja y el nombre del club.
- Las imágenes `.jpg`: diagramas de los ejercicios. `logo.png`: escudo del club.
- `thumbs/`: copias pequeñas de los diagramas (480, 640 y 960 px) y del escudo, y `thumbs/index.js`, la lista que leen las páginas. Las crea `tools/make_thumbs.py`; no se editan a mano. La página elige la copia que corresponde a la pantalla; ampliar y descargar usan siempre el JPG original. El PDF de una sesión (Print / Save as PDF) usa la copia de 960 px, unos 200 ppp en papel, que ya está cargada: así se abre al momento y con todos los diagramas.
- `.github/workflows/thumbs.yml`: ejecuta `tools/make_thumbs.py` cuando se sube o cambia un diagrama en `main`, guarda las copias y vuelve a publicar la web. También se puede lanzar a mano en *Actions → Diagram thumbnails → Run workflow*.
- `content-check.html` (no está en el menú): incidencias de contenido, entre ellas los diagramas publicados que aún no tienen copias pequeñas.

## Sesión de la semana (pestaña *Sesiones*)

Una fila por sesión: `Edad`, `Semana`, `Fecha inicio` (cualquier día de la semana; la web la muestra de lunes a domingo, hora de Chicago), `Título`, `Objetivo`, `Ejercicio 1` a `Ejercicio 5` (nombre, imagen o ID de un ejercicio publicado), `Notas` (salen en pantalla y en el PDF), `Visible` y, opcional, `Estado`.

Los entrenadores solo ven una fila si cumple todo esto (portada, semana, selector de semanas, enlace directo e impresión siguen la misma regla, `sessionRow` en `sheet.js`):

- `Visible` no es `No`.
- `Estado` está vacío o dice *Publicado*. `Draft` / `Borrador` y `Example` / `Ejemplo` la ocultan. Las filas antiguas sin esta columna cuentan como publicadas.
- El título no empieza por el prefijo reservado de plantilla `EXAMPLE ·` o `EJEMPLO ·`. Las mismas palabras en otra parte del título no cambian nada («Ejemplo de presión alta» se publica).
- Tiene fecha y al menos un ejercicio. Una semana futura aparece a partir de su lunes.

**Para guardar una plantilla o una sesión modelo** en la hoja, añade la columna `Estado` y escribe `Example` (o `Draft` mientras la preparas). Empezar el título por `EXAMPLE ·` también la mantiene oculta. No uses ese prefijo en sesiones reales.

**Antes de publicar**, abre `content-check.html`: la sección *Weekly sessions: what coaches see* dice, fila a fila, si los entrenadores la ven y por qué; *Weekly sessions with a hidden or missing exercise* lista los ejercicios que faltan (corrígelos antes de publicar; si una sesión ya publicada pierde un ejercicio, la web avisa de que el plan está incompleto, también en el PDF). Un `Estado` que la web no reconoce cuenta como publicado y sale como incidencia.

**Privacidad:** la hoja es pública para lectura y la web lee su CSV, así que cualquier fila, también las ocultas y los borradores, se puede leer. No escribas comentarios privados (jugadores, familias, personal) en ninguna columna, tampoco en `Notas`.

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

### Saved copy (`match-observation-data.js`)
If the **Match Observation** or **Match Observation Drills** tab can't be read, the page uses the copy bundled with the site and says so next to what it affects: "Observation cards are using a saved copy from Dec 20, 2026 (the club sheet couldn't be read: …). Retry" above the card, and "Training suggestions are using a saved copy …" next to the suggestions (the date comes from the copy; if unknown it is left out). The exercise library reports its own state in its line ("Exercise library checked at …"). **Retry** reads the sheet again without touching the coach's notes, ratings, focus or priority; if the suggestion changes, the page says from what to what, and a block already added to the next session stays as it is until the coach changes it in Build my session.

Keep the copy in step after approving changes in those tabs:
1. Export each tab as CSV (File › Download › Comma-separated values): Match Observation Drills, Match Observation and Ejercicios.
2. `python3 tools/update_match_obs_backup.py --drills drills.csv --cards cards.csv --library ejercicios.csv --date YYYY-MM-DD` prints, option by option (card + watch + drill, not row numbers): added, removed, level, rule and question changes, behaviours whose options changed order, options pointing to hidden or missing exercises (kept in the copy, never offered while hidden) and drills whose age doesn't match the card. Nothing is written.
3. If the report is what was approved, run it again with `--write`, raise the `?v=` number of `match-observation-data.js` in `match-observation.html` and `content-check.html`, and publish.

