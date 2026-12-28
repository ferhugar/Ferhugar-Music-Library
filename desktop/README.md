# Ferhugar Music Library Desktop 3.2

Aplicación de Windows x64, basada en la misma interfaz premium de la biblioteca web. No es una PWA: usa el arrastre nativo de archivos con Electron.

- Crea una copia JSON desde la biblioteca web y ábrela en Copias y exportación del escritorio.
- Importa las carpetas originales en el escritorio para registrar las rutas completas, conservando las fichas y listas por huella SHA-256.
- Selecciona pistas, mantén pulsado y arrastra a la colección o lista de Rekordbox.
- El catálogo de escritorio se almacena localmente, separado del navegador. Para conectar con la otra app, por ahora intercambia copias JSON. No se modifican los MP3.
- El instalador 3.2 no dispone de firma de código. No desactives protecciones del sistema; comprueba el origen de la descarga.

- En Inicio, Centro Premium, vincula Ferhugar Music seleccionando su ejecutable o acceso directo de Windows. La selección queda guardada en el perfil local; abrir la aplicación no sincroniza todavía ambos catálogos.

- En Inicio o Ajustes, pulsa «Buscar actualizaciones». Confirma «Actualizar y reiniciar» si hay una versión nueva; se verifica la huella publicada por GitHub antes de iniciar el instalador NSIS. Solo la edición instalada admite actualización automática. Crea una copia JSON antes de actualizar si lo deseas.

- Edición en bloque: selecciona varias pistas con Ctrl/Mayús o «Seleccionar todas» (todos los resultados, incluso otras páginas). Pulsa «Editar selección» o una cabecera editable, elige la columna, escribe el valor y confirma. Solo se modifica el catálogo; se conservan los MP3 originales y las demás fichas. Con «Quitar selección» se pueden retirar fichas concretas, comprobando antes su nombre y ruta; no se borran archivos de audio.

## Compilación
En Windows con Node.js 24: desde esta carpeta, ejecuta npm install y npm run dist. Se crea un instalador y una edición portátil. El flujo de GitHub Actions permite compilar los EXE directamente desde el repositorio.

## Instalación alternativa de la versión anterior 2.3 beta

El paquete `Ferhugar_Music_Library_Desktop_2.3_Windows.zip` contiene la interfaz de escritorio preparada, la configuración nativa y un instalador de arranque. Extrae el ZIP completo y ejecuta `Instalar-Ferhugar.cmd`. El instalador descarga la distribución oficial de Electron 45.8.2 para Windows x64, verifica su SHA-256, instala por usuario bajo LocalAppData y crea accesos directos. El perfil del catálogo se conserva en AppData y no se modifica al instalar otra copia. No se necesitan Node.js, permisos de administrador ni desactivar protecciones.
