# Mi Presidencia V76 Horizonte 2027

Una renovación de la interfaz V75 Pro, enfocada en simplicidad y claridad. No cambia la estructura de datos, la identidad de la aplicación ni el sistema de sincronización.

## Qué cambia
- **Inicio:** tarjeta principal con la preparación y duración estimada, cuatro pasos compactos, accesos a bloc, calendario, biblioteca y asistente. La lista completa de intervenciones ya no ocupa la portada.
- **Programa:** lista compacta por secciones y datos de la reunión desplegables. Los pasos de preparación llevan al programa y al campo que corresponde. Al abrir cada parte, los ajustes de duración y herramientas adicionales aparecen en desplegables.
- **Más:** preparación, historial/participantes, ajustes, copias, sincronización y gestión agrupados, con los apartados secundarios plegados. La barra principal de inicio de reunión queda fuera de esta página.
- **Durante la reunión:** se conserva el modo concentración seguro, con el botón contextual, reloj, consejos, notas, imprevistos y siguiente parte; se renueva la apariencia y se ocultan las pestañas no necesarias.
- **Apariencia Horizonte:** nuevo tema por defecto con una paleta índigo, tonos suaves y contraste. Puedes recuperar cualquiera de los temas anteriores desde Más → Ajustes → Apariencia. La preferencia anterior se conserva en el dispositivo.

## Actualización
1. Exporta una copia completa si vas a actualizar la aplicación.
2. Descomprime el ZIP y sube los archivos sueltos al mismo repositorio GitHub. No borres los antiguos ni cambies el enlace.
3. Actualiza los dos dispositivos si utilizas sincronización. No es necesario reinstalar la PWA.

Se mantienen las claves de guardado, las reuniones y anotaciones, el historial, la biblioteca, las fichas, el servicio de copias y la sincronización opcional de V75.

Validación: sintaxis de JavaScript; navegación Inicio/Programa/Más, apertura de datos, modo concentración, protección de tiempos, imprevistos, historial y cifrado mediante pruebas con DOM y almacenamiento simulados; integridad de archivos, versión y caché sin conexión. Pendiente comprobar la apariencia y el uso de la nueva interfaz en Safari real.
