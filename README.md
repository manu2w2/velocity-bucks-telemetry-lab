# Velocity Bucks · Telemetría
La licencia MIT cubre el código del analizador web y su API. No incluye la marca, el logo, los registros ni el software del robot. Las dependencias y fuentes conservan sus propias licencias.

La [web oficial](https://telemetria.manuelrodz.work/) se despliega desde main de [velocity-bucks-telemetry-lab](https://github.com/manu2w2/velocity-bucks-telemetry-lab). Para crear una instalación propia usa la [edición independiente](https://github.com/manu2w2/ftc-telemetry-lab) con configuración neutra, sin logo y sin datos del equipo.

## Registrar CSV desde Java

Instala [Telemetry Log 1.0.0](logger/README.md) en TeamCode mediante Gradle o un JAR local. Usa una instancia por sesión, llama a put para los canales que quieras guardar y a sample una vez por fila. Abre el CSV en «Analizar mi CSV». La [guía Java](https://telemetria.manuelrodz.work/#guide-java) también permite generar una clase por perfil.

## Versión estable y contribuciones

Ambas ediciones admiten [contribuciones por pull request](CONTRIBUTING.md). Solo main de la edición oficial está conectada al despliegue de Velocity Bucks. Revisa los cambios en una rama y conserva configuración, catálogo e identidad del equipo al integrar mejoras externas.

1. Con Node 24, Python 3 y JDK 21 ejecuta `npm ci --ignore-scripts`, `npm run logger`, `npm test` y `python package_source.py`. Revisa los archivos generados. El ZIP usa FORK.md como README, configuración de ejemplo y catálogo vacío.
2. Sincroniza el ZIP en una rama de la edición independiente. Revisa el diff para conservar las contribuciones externas. Comprueba la [seguridad](SECURITY.md), las licencias y la demo antes de aceptar el PR.
3. Para main usa PR, comprobación test, conversaciones resueltas y bloqueo de borrado y force push. CODEOWNERS solicita revisión al mantenedor. Con un único mantenedor, la regla permite integrar su propio PR una vez superadas las comprobaciones.
4. Etiqueta cada versión aceptada de la distribución independiente con vMAJOR.MINOR.PATCH. Conserva el JAR de cada versión en su release. Verifica la web y la descarga después de integrar en main oficial.

Comparte [el mapa público](https://telemetria.manuelrodz.work/#heatmap) o usa «Copiar enlace al mapa». Para diagnosticar problemas abre el enlace sin sesión y comprueba la página, el catálogo y GET /api/files. Un HEAD de la API devuelve 405. Si el índice falla, el mapa usa el catálogo incluido y permite reintentar. Consulta [la guía de uso](FORK.md) para redimensionar paneles y ajustar la escala.

Con Node 24, ejecuta `npm ci` y `npm test`. Usa `npm start` para ver recorridos de prueba y `vercel dev` para probar la API con tu configuración local. Vercel sirve `public/` y las funciones de `api/`. Los registros se conservan en el almacén privado de Vercel Blob y se distribuyen desde la API de lectura pública. Define `TELEMETRY_KEY` como secreto de entorno para autorizar las publicaciones. Nunca guardes claves en Git ni en archivos de `public/`.

GET /api/files devuelve files y cursor. Usa ?cursor= para paginar. GET /api/files?id= devuelve el CSV comprimido. La lectura es pública. POST requiere autorización Bearer, X-Public: yes, X-Name con nombre CSV y cuerpo gzip de hasta 4.2 MB. Máximo 32 MB descomprimido.

node download.js list muestra el índice público de Velocity Bucks. node download.js ID descarga una sesión en la carpeta actual.

## Velocity Bucks Telemetry Lab

El modo predeterminado compara registros completos. También se puede normalizar al 100 %, recortar al tiempo común, seleccionar intervalos relativos en segundos o alinear al primer mensaje fault. Los extremos y percentiles usan muestras. La media temporal integra trapecios, descarta discontinuidades y no extrapola. El rumbo heading_deg se promedia por vectores unitarios. El modo temporal integra por trapecios sus dos componentes. Si la dirección resultante es indeterminada, se muestra «—». Los extremos corresponden a las lecturas originales.

El panel usa una referencia fija de 30 sesiones. Para regenerar public/history.js, ejecuta node history.test.js con la ruta a la carpeta de los 30 CSV originales y la opción --verify-velocity. La referencia incluida es estadística agregada. Los registros no forman parte del paquete MIT. Consulta AUDITORIA.md para los límites y las pruebas.

Los avisos de calidad, los extremos y los cambios de mediana son indicios estadísticos. Los mensajes fault se muestran tal como se registraron. El primer cero de hub_v seguido de una lectura positiva se considera ausente sin modificar el CSV. No hay validación física. La orientación de la flecha supone cero hacia +X y giro antihorario. La imagen de 144 pulgadas corresponde a 141.5 pulgadas entre paredes con un margen de 1.25 pulgadas por lado. Los datos sin pose no se interpolan.

## Campo BIOBUZZ
public/biobuzz-dark.webp procede sin cambios de https://github.com/Pedro-Pathing/Visualizer/blob/4115cae8fb39ce559dcb13322fb4f0d0dad73b8f/public/fields/biobuzz-dark.webp y conserva la licencia Apache 2.0 del Visualizer. Véanse public/visualizer-license.txt y public/visualizer-notice.txt. El rectángulo mide 13 × 14 pulgadas en la escala de la cancha. Los CSV de Velocity registran directamente la pose de Pinpoint respecto al centro, pese al nombre histórico pivot_x_in. La web no resta los 21,6 mm del pivote ni repite la compensación de los pods. En registros antiguos sin metadatos, verifica el punto usado al grabar. Los trazos y el mapa de calor usan ese centro. Cada celda de 3 pulgadas acumula el tiempo hasta la siguiente lectura válida consecutiva sin huecos. La visualización usa una escala logarítmica y suavizado, la consulta devuelve los segundos originales por celda.

## Índice y publicación

El índice opcional public/catalog.json se reconstruye con node catalog.test.js RUTA_CSV desde la raíz de esta app. Indica ../Arranques_PSVD.csv como segundo argumento si el derivado está fuera de la carpeta de originales. Sin argumentos el script genera el índice desde los archivos públicos de la instancia. Los archivos recién publicados se abren aunque falten sus métricas. La fecha de adquisición se infiere de los nombres TeleOp y se muestra en America/Mexico_City.

El analizador acepta texto UTF-8 con un encabezado y una fila por línea. Reconoce seconds, tiempo_sesion_s o tiempo_s. Admite hasta 150 000 filas, 256 columnas y cinco millones de celdas. Analizar un CSV local no lo publica. «Copiar instante» está disponible para sesiones públicas y conserva la fila, el intervalo, los canales y la capa del campo. Al imprimir se incluyen los episodios cargados del filtro activo. El JSON contiene todos los episodios.

Antes de desplegar, ejecuta npm test y python package_source.py. El ZIP excluye .env, credenciales, datos de sesión, el índice derivado e imágenes de marca. El campo conserva sus avisos de licencia.

## Selección inicial de sesiones

El catálogo y el selector de comparación empiezan con los TeleOp de movimiento sostenido. Se toman los 20 más recientes según la marca temporal del nombre antes de filtrar. El archivo completo y las descargas individuales siguen disponibles. Si falta una métrica en el índice, se calcula en el navegador para los TeleOp recientes.

La selección requiere un solo tramo, posición válida del centro dentro del campo en al menos el 90 % de las muestras, cobertura temporal del 90 % o más y traslación durante al menos 5 s y el 20 % de la duración. Se suman ventanas consecutivas independientes de 0.25 a 0.5 s con velocidad de desplazamiento entre 4 y 100 in/s, interrumpiendo el cálculo en huecos y posiciones ausentes. Son umbrales de selección para estas prácticas. Los giros sobre el centro y los saltos bruscos quedan fuera. Los avisos fault se conservan y no se evalúa la salud mecánica del robot.

## Mapa de calor general

El enlace /#heatmap reúne todos los CSV públicos, independientemente del filtro del catálogo. El mapa permite elegir los 20 TeleOp más recientes o el subconjunto con movimiento sostenido y separar alianzas. Las coordenadas se conservan en el marco de campo de cada registro, sin reflejar las alianzas. El mapa presupone que los CSV comparten origen y unidades.

Se acumula el tiempo entre pares consecutivos válidos en la celda inicial del par, con los dos centros dentro del campo y sin cruzar huecos. El índice guarda pares de celda y microsegundos acumulados por archivo, redondeados una sola vez por celda. Cada archivo contribuye como máximo una vez al contador de CSV de una celda. Se distinguen los registros sin tiempo medible de los archivos que no se pudieron leer. La opción «Excluir la espera inicial» descuenta la primera permanencia en la celda de inicio de cada CSV hasta salir de ella. Puede incluir maniobras pequeñas dentro de esa celda. Los regresos cuentan de nuevo.

La escala de tiempo es logarítmica y la de archivos es lineal. Cada selección recalcula su escala. El suavizado afecta solo a la imagen. Las flechas o un toque permiten consultar los valores por celda. El PNG exporta el campo, los filtros y la leyenda.


## Distribución

El despliegue oficial utiliza public/site.js. El paquete MIT reemplaza su configuración por site.example.js, omite los datos y la marca y arranca como una instancia independiente. FORK.md documenta la configuración y las pruebas locales. El código de la API y la interfaz es común. La publicación requiere clave y confirmación de que el archivo será público.

## Comparar el uso de la cancha

- Usa «% por práctica» para que una sesión larga no domine el resultado. En cada CSV se divide el tiempo de la zona entre el tiempo válido en la cancha. Se promedian los porcentajes de todos los CSV con tiempo medible, incluidos los que nunca visitaron esa zona. Un recorrido muy corto pesa tanto como uno completo. Para comparar prácticas completas conviene filtrar por movimiento y alianza.
- Elige «Diferencia A/B» y dos prácticas que compartan origen, unidades y orientación del campo. El mapa resta el porcentaje de A al de B. Por ejemplo, pasar del 3 % al 8 % da +5 puntos porcentuales. El azul indica mayor presencia relativa en A, el dorado en B. La escala simétrica de raíz cuadrada se ajusta al máximo absoluto del par. Consulta los números al comparar distintos pares. Un cambio de presencia puede deberse a una ruta, una espera o un error de localización.
- Puedes agrupar las celdas de 3 pulgadas en zonas de 6, 12 o 24 pulgadas. Cada archivo cuenta una vez por zona. Si excluyes la espera inicial se descuenta el tiempo hasta abandonar la primera celda de 3 pulgadas, incluso al elegir una zona mayor. Las visitas posteriores se conservan. El CSV de la cuadrícula incluye los centros, los segundos acumulados, el recuento de archivos y el porcentaje medio. Al comparar dos sesiones incluye ambos identificadores, sus porcentajes y la diferencia.
- Selecciona una zona con las flechas o un toque y despliega sus sesiones. El replay se centra en la visita continua más larga y añade hasta tres segundos de contexto por lado. Puedes recorrer las demás visitas o volver al mapa. Cada intervalo se atribuye a la posición de su primera muestra. Una pérdida de datos interrumpe la visita. El enlace del mapa guarda la selección y los filtros. El grupo de los últimos 20 se actualiza con cada carga.

## Aislar un intervalo

Arrastra horizontalmente sobre una gráfica o indica dos tiempos en segundos del tramo. Los extremos se ajustan a las muestras más cercanas. El zoom actualiza las dos señales, la cancha, los incidentes visibles y el recorte CSV. «Deshacer» recupera la selección anterior del mismo tramo.

El histograma de cada señal utiliza las lecturas numéricas visibles, con el mismo peso por muestra. Los percentiles P5, mediana y P95 se calculan por rango más próximo. Cada pulsación de una barra salta a otra lectura de ese intervalo de valores. Los ángulos se agrupan según su valor registrado, por lo que un giro que cruza ±180° puede aparecer en ambos extremos. Estos resultados requieren interpretación y verificación física.

## Referencias de diseño

Las gráficas toman como referencia la navegación temporal de [Foxglove](https://docs.foxglove.dev/docs/visualization/panels/plot) y los histogramas del intervalo visible de [AdvantageScope](https://docs.advantagescope.org/tab-reference/statistics/). El mapa de diferencias utiliza una [paleta divergente centrada en cero](https://colorbrewer2.org/learnmore/schemes_full.html) y muestra la escala junto al campo para interpretar los cambios de intensidad entre selecciones, siguiendo las [recomendaciones sobre la escala de los mapas de calor](https://pro.arcgis.com/en/pro-app/3.6/help/mapping/layer-properties/heat-map.htm).

## Flujo de análisis y formatos

La guía de la propia página está en /#docs. El banner conserva la práctica configurada en site.featured y usa como alternativa una sesión del catálogo con trazo. El trazo se reduce por distancia y se interrumpe al perder posición. El catálogo de producción se regenera con catalog.test.js. Las visitas, duraciones y comparaciones usan las muestras completas.

La alineación por desplazamiento usa como referencia el primer centro del chasis que se separa al menos 4 pulgadas del inicio de una secuencia continua de posiciones en cancha. El reloj puede mostrar tiempos negativos. La ventana de cálculo sigue abarcando la sesión completa. No confundir este anclaje con el filtro de movimiento sostenido.

La exportación local WPILOG 1.0 incluye las señales visibles, hub_v, loop_ms, el estado seleccionado y Pose2d cuando están disponibles. Se conserva el número de fila en /Log/CSVRow y el tiempo original en /Log/Seconds. El reloj del archivo comienza en cero. Los huecos quedan señalados por /Log/Segment. Se convierten las pulgadas desde la esquina y los grados a metros y radianes bajo Center/Rotated. Para un centro (x, y, h) se escribe ((70.75 − y) × 0.0254, (x − 70.75) × 0.0254, (h + 90) × π / 180). Verificar el marco y el desplazamiento del pivote en cancha.

La implementación usa como referencia el [lector de WPILib](https://github.wpilib.org/allwpilib/docs/release/java/src-html/edu/wpi/first/util/datalog/DataLogReader.html), la [definición de Pose2d](https://github.wpilib.org/allwpilib/docs/release/java/src-html/edu/wpi/first/math/geometry/struct/Pose2dStruct.html) y los [sistemas de coordenadas de AdvantageScope](https://docs.advantagescope.org/more-features/coordinate-systems/). La guía explica qué se adaptó de cada herramienta.

## Publicación de Velocity

El repositorio oficial velocity-bucks-telemetry-lab corresponde a la raíz del proyecto web. La rama main se destina al proyecto Vercel biobuzz-telemetria. Los CSV se conservan en el almacenamiento de la instalación. Quedan fuera de Git junto con la configuración local, las claves y las credenciales.

La web ofrece perfiles locales en /#robots y clases personalizables en /#guide-java. Los ejemplos del directorio examples/java representan el perfil inicial. Para generar la portada y la distribución independiente ejecuta python package_source.py después de actualizar el catálogo. El paquete usa una lista explícita de archivos y sustituye la configuración, el banner y las referencias históricas por versiones neutras. Verifica el ZIP con npm test en una copia separada antes de sincronizarlo con el repositorio público https://github.com/manu2w2/ftc-telemetry-lab.

En los registros actuales el constructor de Pinpoint ya recibe los offsets de los pods. La localización que llega al CSV es la del centro del chasis. Se eliminó la segunda corrección hacia atrás de 21,6 mm. Las lecturas fuera del campo se informan sin desplazar ni recortar las muestras. La comprobación de esquinas usa las semidimensiones proyectadas según el rumbo. La práctica de cada robot debe confirmar las medidas y el origen.

## Gráficas y diagnóstico de control

Las vistas #charts y #control comparten con Replay el intervalo, el cursor y los estados. En Comparar también se puede ocultar la cancha. Para estudiar el seguimiento hacen falta dos columnas numéricas con unidades compatibles, además del tiempo. La selección de canales es editable. Se reconocen setpoint y measurement, target y actual, y las columnas de control efectivo en ticks por segundo. El ejemplo `seconds,setpoint,measurement,applied_v,ff_v,p_v,i_v,d_v` incluye términos opcionales de salida en voltios. Usa los aportes por muestra en lugar de las ganancias.

Los indicadores describen las muestras válidas del intervalo. Probar ajustes recalcula la suma ponderada de los términos registrados sin simular la planta ni mandar órdenes. Consulta /#guide-control para conocer los criterios de escalón, bandas y cobertura. Los cálculos independientes de la vista están en public/control.js y se prueban con npm test.
