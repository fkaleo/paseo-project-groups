Grupos de proyectos añade una vista a la barra lateral de Paseo para organizar proyectos y seguir a los subagentes en ejecución. Puedes reunir proyectos de distintos hosts en un grupo. Aunque lo contraigas, verás si algún agente necesita una respuesta.

## Seguir una tarea

En **Por proyecto**, el número junto a la flecha de un espacio de trabajo indica cuántos subagentes siguen activos en él. Despliega la lista y selecciona un nombre para abrir su tarea. Al terminar el último subagente, desaparecen la flecha y el número. Las conversaciones se conservan.

Una **línea de color** une a los agentes que trabajan en espacios distintos. El número junto al icono de bifurcación cuenta los hijos en otros espacios. Selecciona una fila o pasa el puntero sobre ella para resaltar las filas relacionadas.

Cambia a **Por relación** para ver quién inició cada tarea. Por ejemplo, el agente que prepara la pantalla de pago puede encargar la revisión del diseño móvil y las pruebas de pago a dos subagentes. Ambos aparecen debajo del agente que los inició, incluso si trabajan en proyectos distintos. Vuelve a **Por proyecto** para ver los grupos.

## Activar la vista

Tanto la aplicación como el servicio de Paseo necesitan la versión 0.16 o posterior. Activa los plugins en el host. No necesitas cuentas, credenciales ni herramientas adicionales.

1. Abre **Ajustes → Barra lateral**.
2. En **Vista**, elige **Grupos de proyectos**.
3. Pulsa **Nuevo grupo**, escribe un nombre y arrastra un proyecto al grupo.

La segunda captura muestra dónde elegir la vista. Si vuelves a la vista predeterminada, se conservan los grupos.

## Organizar proyectos

- Suelta un proyecto sobre el encabezado para añadirlo al final del grupo. Para colocarlo entre dos proyectos, suéltalo en la línea de inserción. Arrastra el encabezado para mover todo el grupo. En pantallas táctiles, mantén pulsado el nombre antes de arrastrarlo.
- Los proyectos nuevos aparecen en **Sin grupo**. Al borrar un grupo, sus proyectos vuelven allí. Cada espacio de trabajo pertenece a su proyecto y no se puede arrastrar por separado.
- En **⋯ → Anidar en un proyecto**, elige un proyecto del mismo grupo. Se admite un nivel de anidación. Elige **Volver al nivel principal** para sacarlo. Si quitas el proyecto padre, los subproyectos ocupan su lugar.
- Fija un espacio de trabajo para verlo arriba. El menú **⋯** también permite cambiar el nombre o las etiquetas, marcarlo como leído o no leído, copiar la ruta o la rama y archivarlo.
- En escritorio y web, al pasar el puntero por un espacio de trabajo aparece un botón Archivar junto a **⋯**. En **Por relación**, el mismo botón en la fila de un agente archiva solo ese agente. Un worktree o algo que sigue en ejecución pide confirmación; lo demás se archiva al momento. En el teléfono se usa el menú **⋯**.
- Las filas contraídas muestran el estado más urgente. Primero aparecen las solicitudes de respuesta, luego los fallos, las tareas en curso y los resultados pendientes de revisión. Un fondo sombreado indica dónde está el espacio abierto.
- Al conectar varios hosts, **Sin grupo** se divide por host. Mover un proyecto no cambia su host. Si uno se desconecta, sus proyectos vuelven a la misma posición cuando se conecta de nuevo.

## Personalizar la barra lateral

Usa la paleta de un grupo o proyecto para elegir entre 11 colores, buscar iconos de Lucide o escribir un emoji. Para cambiar el color del nombre de un espacio, usa **⋯ → Cambiar color**.

Abre **Opciones de vista → Ajustes…** para ver cómo quedarán los cambios.

- **Actividad** permite elegir un círculo giratorio, un gato o un perro corriendo, un conejo saltando o un cohete despegando. También puedes cambiar el color y dónde aparece el estado.
- **Líneas** cambia el color y el grosor en ambas vistas. Puedes elegir 1, 2 o 3 píxeles. El valor inicial es de 2 píxeles con colores automáticos. Si desactivas **Líneas entre espacios**, las ramas internas siguen visibles.
- **Apariencia** ajusta el tamaño del texto, la altura de las filas, la distancia entre grupos y la sangría. Puedes mostrar los iconos de proyecto, los grupos en negrita y las etiquetas de host.
- **Espacios de trabajo** permite ordenar por nombre, creación o último mensaje. Puedes usar el nombre de la rama como título, mostrar etiquetas debajo y ver las líneas modificadas o la última actividad a la derecha.

El plugin sigue el idioma de la aplicación. También puedes elegir español, inglés, coreano o chino simplificado.

## Atajos de teclado

En la aplicación de escritorio y en el navegador, enfoca una fila de la barra lateral. Usa ↑ y ↓ para cambiar de fila, ← para contraer y → para expandir. **P** abre el agente padre. **[** y **]** abren el hermano anterior o el siguiente. Desde un agente raíz, **]** abre el primer hijo y **[** el último.

## Datos y límites

- El host que ofrece la vista guarda los grupos, su orden, la jerarquía, los colores y los iconos. Cada dispositivo guarda la apariencia y las filas contraídas. Actualiza el plugin sin desinstalarlo para conservar los grupos y los iconos.
- El plugin lee información de proyectos, espacios de trabajo y agentes de Paseo. Usa el servicio local de Paseo para las imágenes, los colores de las etiquetas, el estado de lectura, las acciones de proyecto y los subagentes del proveedor. No contacta con servicios externos ni envía instrucciones o resultados de herramientas a proveedores.
- Los subagentes internos de proveedores como Codex solo aparecen en el host del plugin. La barra lateral usa sus identificadores, títulos, relaciones y estados. Con Paseo 0.19 o posterior, al pulsar un nombre se abre su panel o se enfoca la pestaña existente. Los clientes anteriores abren la conversación principal.
- Junto al nombre de cada subagente aparecen su modelo y nivel de razonamiento cuando están disponibles. Si Paseo omite estos datos para un subagente activo de Codex, el plugin consulta únicamente esos dos campos por identificador en la base de datos local de Codex (`~/.codex/state_5.sqlite` por defecto). No lee las conversaciones ni modifica la base de datos.
- Solo puedes cambiar el nombre o quitar proyectos del host que ejecuta el plugin. El nombre nuevo aparece en todo Paseo. Los ajustes del proyecto están disponibles en la aplicación de escritorio y el navegador.
- **Revisa los cambios sin confirmar antes de quitar un proyecto.** Paseo archiva los espacios de trabajo y puede borrar los árboles de trabajo que creó. La carpeta original del proyecto se conserva.
