# Ferhugar Music Library Desktop 3.3.5

Botón derecho sobre una pista (o Supr): quitar del catálogo tras confirmar, conservando el MP3. Botón derecho sobre un género: quitar la clasificación sin perder las canciones, o retirar explícitamente sus fichas del catálogo con vista previa y confirmación. Ambas acciones se sincronizan con Studio.

Recuperación de carátulas ID3/APIC/PIC: lectura al importar o reproducir; «Carátulas MP3» recupera las de la selección o los resultados filtrados. Las imágenes manuales se conservan; el botón en la ficha permite leer la original. La carátula aparece en el reproductor y en una columna independiente de la vista Detalles; la vista compacta queda limpia. Un clic muestra la carátula de la selección sin interrumpir una pista que ya suena. Doble clic (o Intro) y el botón ▶ reproducen; las rutas alternativas se verifican y el reproductor nativo transmite el MP3 local sin copiarlo entero al renderer. Si no puede abrirlo, indica el error y ofrece localizar el archivo. No se modifican los MP3.

Icono exclusivo FH dorado sobre vinilo negro, incluido en el ejecutable, instalador y ventana de Windows.

Aplicación de Windows x64, basada en la misma interfaz premium de la biblioteca web. No es una PWA: usa el arrastre nativo de archivos con Electron.

- Crea una copia JSON desde la biblioteca web y ábrela en Copias y exportación del escritorio.
- Importa las carpetas originales en el escritorio para registrar las rutas completas, conservando las fichas y listas por huella SHA-256.
- Selecciona pistas, mantén pulsado y arrastra a la colección o lista de Rekordbox.
- Studio Premium 7.0.14 y Music Library 3.3 comparten `%LOCALAPPDATA%\FerhugarMusicSuite\catalog.sqlite` (SQLite WAL). Se integra el anterior catálogo IndexedDB en el primer arranque, preservando los registros originales y respetando las bajas del catálogo compartido. El catálogo web sigue separado. No se modifican los MP3.
- El instalador 3.3 no dispone de firma de código. No desactives protecciones del sistema; comprueba el origen de la descarga.

- En Inicio, Centro Premium, vincula Ferhugar Music seleccionando su ejecutable o acceso directo de Windows. La selección queda guardada en el perfil local; la conexión real de datos es independiente de este acceso directo. Desde Studio, el acceso a su Library integrada aún puede abrir 2.3.8; abre 3.3 desde su icono independiente.

- En Inicio o Ajustes, pulsa «Buscar actualizaciones». Confirma «Actualizar y reiniciar» si hay una versión nueva; se verifica la huella publicada por GitHub antes de iniciar el instalador NSIS. Solo la edición instalada admite actualización automática. Crea una copia JSON antes de actualizar si lo deseas.

- Edición en bloque: selecciona varias pistas con Ctrl/Mayús o «Seleccionar todas» (todos los resultados, incluso otras páginas). Pulsa «Editar selección» o una cabecera editable, elige la columna, escribe el valor y confirma. Solo se modifica el catálogo; se conservan los MP3 originales y las demás fichas. Con «Quitar selección» se pueden retirar fichas concretas, comprobando antes su nombre y ruta; no se borran archivos de audio. La retirada de la ficha se aplica al catálogo compartido de las dos aplicaciones.

## Compilación
En Windows con Node.js 24: desde esta carpeta, ejecuta npm install y npm run dist. Se crea un instalador y una edición portátil. El flujo de GitHub Actions permite compilar los EXE directamente desde el repositorio.

## Instalación alternativa de la versión anterior 2.3 beta

El paquete `Ferhugar_Music_Library_Desktop_2.3_Windows.zip` contiene la interfaz de escritorio preparada, la configuración nativa y un instalador de arranque. Extrae el ZIP completo y ejecuta `Instalar-Ferhugar.cmd`. El instalador descarga la distribución oficial de Electron 45.8.2 para Windows x64, verifica su SHA-256, instala por usuario bajo LocalAppData y crea accesos directos. El perfil del catálogo se conserva en AppData y no se modifica al instalar otra copia. No se necesitan Node.js, permisos de administrador ni desactivar protecciones.

