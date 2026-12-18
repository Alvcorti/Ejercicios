# 20 ejercicios nuevos (18 dic 2026)

- `build_rows.py <ficha .md>`: convierte las 20 fichas en filas de la pestaña Ejercicios con el formato de los ejercicios existentes
  (párrafos, luego «Coaching Points:» y una línea «- » por punto). Las instrucciones internas de la ficha no pasan a la web.
- `rows.csv`: las 20 filas tal como se escribieron en Ejercicios!A77:L96 (Visible = No hasta publicar las imágenes).
- `check20.py <volcado JSON de la pestaña>`: abre cada ejercicio en la biblioteca (local, hoja simulada con las 20 filas visibles)
  a 1440, 768 y 390 px: se abre, muestra su propio diagrama, descarga el archivo exacto y enseña todos los párrafos y los 6 coaching points.
- `fill_data.py <volcado JSON> <Datos_20_Ejercicios.md>`: convierte los datos complementarios al formato de la hoja
  (Jugadores «12» / «12+», Edad «U9-U19» / «U11-U19», objetivo con la etiqueta que ya existe, «36x25 yds», «… min»)
  y comprueba imagen, título y categoría de cada fila antes; no escribe sobre celdas con datos. Resultado: `data.json` (Ejercicios!G77:L96).
- `check_filters.py <volcado JSON>`: filtros de la biblioteca (jugadores, cada edad, objetivo, solos y combinados) y
  candidatos de Build my session (lee `poolFor` añadiendo una línea a sessions.js solo dentro de la prueba). Resultado: `filters.json`.
