# Ferhugar Music Library Desktop (beta)

Aplicación de Windows x64, basada en la misma interfaz premium de la biblioteca web. No es una PWA: usa el arrastre nativo de archivos con Electron.

- Crea una copia JSON desde la biblioteca web y ábrela en Copias y exportación del escritorio.
- Importa las carpetas originales en el escritorio para registrar las rutas completas, conservando las fichas y listas por huella SHA-256.
- Selecciona pistas, mantén pulsado y arrastra a la colección o lista de Rekordbox.
- El catálogo de escritorio se almacena localmente, separado del navegador. Para conectar con la otra app, por ahora intercambia copias JSON. No se modifican los MP3.
- Es una versión beta sin firma de código. No desactives protecciones del sistema; comprueba el origen de la descarga.

## Compilación
En Windows con Node.js 24: desde esta carpeta, ejecuta npm install y npm run dist. Se crea un instalador y una edición portátil. El flujo de GitHub Actions permite compilar los EXE directamente desde el repositorio.
