# Mi Presidencia V73 Evolution

## Actualización habitual
Descomprime el ZIP y sube los archivos de su raíz, sustituyendo los antiguos en el mismo repositorio GitHub. No cambies la dirección de la aplicación. La v73 mantiene las claves de guardado de v72. La app intentará actualizarse cuando no haya una reunión en marcha. Haz siempre una copia previa desde la versión que estás usando.

## Subir únicamente un ZIP a GitHub (opcional, una sola instalación)
Si prefieres no extraer los archivos cada vez:
1. En GitHub, abre el repositorio de Mi Presidencia. Comprueba que ya existe el workflow .github/workflows/actualizar-guia.yml (consulta ACTIVAR-GUIA.md si no existe).
2. Crea un nuevo archivo llamado exactamente .github/workflows/instalar-zip.yml. Copia dentro el contenido de INSTALAR-ZIP-GITHUB.yml que viene en esta entrega y guarda el cambio.
3. En adelante, sube solo un archivo ZIP cuyo nombre comience por Mi-Presidencia a la raíz del repositorio. Confirma la subida en main o master. El workflow valida el ZIP, sustituye los archivos y solicita una nueva publicación.
4. Si el repositorio impide que GitHub Actions escriba en la rama o dispare otro workflow, autoriza ese acceso en la configuración del repositorio o continúa usando la actualización habitual. Revisa Actions y espera que las dos ejecuciones terminen correctamente.
El workflow no se instala automáticamente desde este ZIP. No descomprime entradas con subdirectorios ni permite sobrescribir workflows. No borra archivos antiguos no incluidos.

## Seis mejoras
- Portada con próxima presidencia, días hasta la semana y progreso de preparación.
- Copias automáticas: el guardado original sigue inmediato; además, IndexedDB conserva las últimas 12 copias recientes y 12 protegidas anteriores a cambios destructivos. Menú > Copias y recuperación. Exporta una copia completa con tiempos y archivo histórico (no confundir con enviar preparación).
- Sincronización opcional cifrada, desactivada de fábrica; configuración indicada abajo.
- Temas Océano, Clásico cálido, Bosque y Noche. Menú > Apariencia y pantalla dividida.
- Historial desde esta versión: archivos de reuniones terminadas y preparaciones anteriores, con tiempos, consejos y notas. No reconstruye reuniones que ya se perdieron en otras versiones.
- Vista compacta automática según el ancho de la ventana, configurable en Apariencia. Úsala junto a JW Library con las opciones de multitarea del iPad.

## Configurar sincronización (opcional)
GitHub Pages solo publica archivos estáticos. Para sincronizar automáticamente entre aparatos se necesita un almacenamiento compartido. Puedes usar tu propio proyecto Supabase.
1. Crea un proyecto personal en Supabase y, dentro del SQL Editor, ejecuta SINCRONIZACION.sql una vez. No uses un proyecto compartido con datos ajenos.
2. En la aplicación, menú > Sincronizar dispositivos. Introduce la URL HTTPS del proyecto y la clave pública anon o publishable (NUNCA la clave secreta service_role). Genera un código privado y guárdalo de forma segura.
3. En el primer dispositivo, pulsa Publicar este dispositivo. En el segundo, introduce la misma URL, clave pública y código, y pulsa Recibir del otro. Se crea una copia local previa al recibir.
4. Luego, la app comprobará cambios al guardar y periódicamente mientras esté abierta. Las dos aparatos pueden preparar reuniones sin conexión; si modifican a la vez, se muestra un conflicto y debes elegir qué versión conservar. No reemplaza una reunión en marcha ni sincroniza los cronómetros en directo.
El contenido se cifra en el dispositivo con AES-GCM; el servidor recibe solo el identificador derivado y el contenido cifrado. El código de vinculación es privado: cualquiera que lo conozca junto a los datos del proyecto podrá abrir y cambiar esa copia. El modo privado de Safari o borrar datos del sitio puede eliminar archivos locales y configuración; exporta copias periódicamente. Si no activas la sincronización, todo sigue funcionando en local.

La sincronización y el workflow de instalación requieren configuración real y no se han probado contra tu repositorio o un proyecto Supabase.
