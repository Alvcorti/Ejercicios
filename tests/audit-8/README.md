# Encargo 8 · Rendimiento y control de regresiones

## Cómo reproducir

```
# 1. Servir las dos versiones como GitHub Pages (bajo /Ejercicios/, max-age=600, gzip, ETag)
git worktree add --detach /tmp/before-wt 51cb3c1          # versión publicada antes del encargo 8
python3 tests/audit-8/serve.py /tmp/before-wt 8766 &
python3 tests/audit-8/serve.py . 8765 &
# 2. Medir con caché fría, mismo navegador (Playwright Chromium), antes y después
python3 tests/audit-8/measure.py http://localhost:8766/Ejercicios/ before tests/audit-8/results/before.json
python3 tests/audit-8/measure.py http://localhost:8765/Ejercicios/ after  tests/audit-8/results/after.json
# 3. Pruebas funcionales (fallo de conexión, tiempo de espera, validación, ejercicios retirados, pantallas, script)
python3 tests/audit-8/verify.py
```

- `measure.py`: cada página y pantalla en un contexto nuevo (caché HTTP y localStorage vacíos). «Primera vista» = lo que el navegador descarga al abrir la página sin desplazarse (incluye las imágenes diferidas que el navegador decide pedir). Google Sheets se sustituye por `fake_google.py` (HTTPS local con la instantánea real de la biblioteca), para que la caché HTTP funcione como en la web real. Sale con código 1 si los diagramas de la primera vista en escritorio llegan a 1 MB: sirve como control de regresión.
- Bytes = lo transferido por la red (cuerpo codificado), según Chromium. Los JPG no se comprimen más en GitHub Pages; HTML/CSS/JS sí (gzip), y el servidor local lo imita.

## Resultados (Chromium 157, caché fría, 16 dic 2026)

Diagramas de la primera vista (bytes) · solicitudes totales de la página

| Página | Pantalla | Antes | Después |
|---|---|---|---|
| Portada | escritorio | 0 diagramas · 10 solicitudes · 138 KB (escudo 89 KB) | 0 diagramas · 11 solicitudes · 73 KB (escudo 21 KB) |
| Biblioteca | escritorio | **4,09 MB** (32 diagramas, 4 en pantalla) · 44 sol. | **350 KB** (32) · 45 sol. |
| Biblioteca | escritorio Retina | 4,09 MB · 44 sol. | 516 KB · 45 sol. |
| Biblioteca | tablet | 2,32 MB · 28 sol. | 452 KB · 29 sol. |
| Biblioteca | móvil | 1,02 MB · 19 sol. | 204 KB · 20 sol. |
| Biblioteca, desplazándose hasta el final | escritorio | 6,59 MB (54 diagramas) | 588 KB |
| Sesión (semana, 4 ejercicios) | escritorio | 437 KB · 19 sol. | 107 KB · 20 sol. |
| Sesión (Build my session, 4) | escritorio | 453 KB · 19 sol. | 115 KB · 20 sol. |
| Post-Game (1 diagrama) | escritorio | 129 KB | 30 KB |

Un recorrido en la misma visita (portada → biblioteca → sesión → Post-Game → biblioteca):
antes 72 solicitudes, 4,65 MB, la lista de ejercicios pedida 5 veces y `styles.css` descargado 3 veces;
después 70 solicitudes, 686 KB, la lista pedida 1 vez y nada descargado dos veces.

Objetivo «diagramas de la primera vista en escritorio < 1 MB»: medido y cumplido en todas las páginas (350 KB en la biblioteca; 516 KB en Retina).
Texto completo de cada medición: `results/before.txt`, `results/after.txt` (y los JSON con cada solicitud).

## Imprimir / Save as PDF (corrección del 16 dic)

La primera versión del encargo 8 imprimía con los JPG originales, que ya no estaban cargados (en pantalla se ven las copias):
con Ctrl+P el PDF salía sin diagramas ni escudo, y el botón esperaba a descargarlos, de modo que la impresión empezaba
fuera del clic (Safari puede bloquearla). Ahora el PDF usa imágenes ya cargadas: la copia de 960 px, que es la misma que
muestran sesiones y Post-Game en la mayoría de pantallas (las demás la cargan en segundo plano), o la copia que hay en pantalla.
Si aún falta alguna, el botón dice «Preparing the PDF…» y espera a que esté.

`print_speed.py` (antes en 8766, después en 8765; red rápida, 4G y 3G lento): con el arreglo, el botón imprime al momento
con logo y 4 diagramas cargados en red rápida y 4G; en 3G lento espera ~2 s y sale completo (antes: 4 s y 0 de 5).
Ctrl+P: 5 de 5 en red rápida y 4G (antes del arreglo, 0 de 5).
