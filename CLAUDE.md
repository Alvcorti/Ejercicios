# Firebirds SC · Coordinación de contenidos y desarrollo

Álvaro decide las funciones y valida los contenidos. Claude y Álvaro gestionan las altas de ejercicios, las hojas, los diagramas y las copias de datos. Codex mantiene la parte técnica y sus pruebas en ramas de revisión. La publicación de cambios técnicos queda pendiente de la decisión de Álvaro.

## Antes de editar

1. Revisar la última versión de `main`, las ramas activas y las [solicitudes abiertas](https://github.com/Alvcorti/Ejercicios/pulls), incluidos los borradores. Comprobar qué archivos toca cada cambio.
2. Si dos cambios afectan al mismo archivo, columna, identificador o versión de un script, indicar el solapamiento en la solicitud y resolverlo antes de integrar. Conservar los cambios de la otra rama. Mantener los identificadores de los ejercicios y los enlaces existentes.
3. Para las altas y la actualización de la copia de Post-Game, seguir el [README](README.md). Evitar datos personales en la hoja pública, las pruebas y las solicitudes.

## Al dejar un cambio para revisión

Usar la descripción de la solicitud como registro compartido. Incluir la revisión de partida, el objetivo, los archivos y pestañas afectados, las pruebas realizadas y lo pendiente. Volver a comparar con `main` antes de integrar y repetir las pruebas afectadas si ha cambiado.

Para cambios en los filtros, abrir `tests/library-refresh.html` desde una copia de la rama y comprobar que las 14 líneas muestran PASS. Usa datos ficticios y no modifica la hoja ni la copia guardada del entrenador. Comprobar también en la biblioteca que se conserva la búsqueda al pulsar Refresh.
