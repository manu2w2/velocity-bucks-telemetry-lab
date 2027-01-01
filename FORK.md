# Telemetry Lab para FTC

Este código permite desplegar una instancia independiente. El nombre, logotipo, datos, infraestructura y software del robot de Velocity Bucks quedan fuera de la licencia MIT. No se incluye una cuenta, conexión, clave ni acceso de escritura del equipo original.

## Código abierto y versión estable

[Repositorio público](https://github.com/manu2w2/ftc-telemetry-lab) · [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md) · [Licencia MIT](LICENSE)

Cualquier persona puede hacer un fork, modificarlo y alojar una versión propia. La [edición oficial de Velocity Bucks](https://github.com/manu2w2/velocity-bucks-telemetry-lab) se mantiene por separado. Un cambio en un fork o en esta rama pública no actualiza el sitio del equipo. Para instalar una versión publicada, elige una etiqueta de versión cuando esté disponible. El campo y otros recursos de terceros conservan sus licencias. El valor `private: true` evita publicar accidentalmente el paquete en npm.

## Probar en tu computadora

1. Clona el repositorio o descomprime el ZIP y abre la carpeta que contiene package.json.
2. Con Node.js 24, ejecuta npm start y abre http://127.0.0.1:4173. La vista previa crea dos recorridos sintéticos en memoria, indicados por la columna synthetic. Solo permite lectura y no necesita credenciales. El campo es local. Las fuentes web se piden a Google y tienen alternativas del sistema.
3. Prueba el mapa general, elige una celda y abre una de sus visitas. En Sesiones puedes marcar ambos CSV y comparar. Para ver un registro tuyo usa «Analizar mi CSV». El archivo permanece en tu navegador.
4. Con npm ci y npm test puedes verificar el analizador y las respuestas de rechazo de la API.

## Configurar el equipo

Edita public/site.js antes de desplegar. El navegador puede leer este archivo completo. No pongas secretos en él.

| Campo | Uso |
|---|---|
| name, number, initials | Identidad del equipo, número FTC e iniciales del chasis. |
| home, logo, accent | Sitio del equipo, ruta local de su logo y color de acento. Coloca el logo en public y usa una ruta como /equipo.webp. |
| origin, zone | URL de tu propia instancia para las herramientas de descarga e índice y zona horaria IANA de los registros. |
| robot | width y length en pulgadas. pivotMm y leftMm sitúan el punto medido hacia delante y hacia la izquierda en milímetros. Usa cero si se registra el centro. |
| columns | Diccionario de nombre original a nombre estándar del analizador. Los nombres deben quedar únicos. |
| timeScale, positionScale, headingScale | Multiplicadores para convertir tiempo a segundos, posición a pulgadas y ángulo a grados. Se aplican en toda la instancia. |
| historyRuns | Número de sesiones de tu referencia histórica. Déjalo en cero hasta generar tu propia referencia. |
| publicUploads | Solo permite la publicación cuando se activa y el servidor tiene los secretos adecuados. La lectura es pública. |

Si tu registro expresa el tiempo en milisegundos, posición en centímetros y rumbo en radianes, adapta las siguientes propiedades en la configuración.

    columns:{time_ms:'seconds',x:'pivot_x_in',y:'pivot_y_in',theta:'heading_deg',voltage:'hub_v'},
    timeScale:0.001, positionScale:1/2.54, headingScale:180/Math.PI

El tiempo se mide en segundos relativos. La cancha utiliza coordenadas cartesianas en pulgadas desde la esquina inferior izquierda, con cero grados hacia +X y giro positivo antihorario. El origen y los ejes deben coincidir antes de mezclar registros. El campo interior mide 141.5 pulgadas por lado. La posición es opcional para analizar señales. Para el mapa se requieren posiciones X, Y y rumbo completos. El gráfico usa la posición del centro, que puede diferir del punto registrado.

## Formato de entrada

CSV UTF-8, separador coma, punto decimal, encabezado único, una muestra por línea. Admite hasta 32 MB, 150 000 filas, 256 columnas y 5 millones de celdas. Usa seconds, tiempo_sesion_s o tiempo_s y al menos un canal numérico. Se reconocen hub_v, loop_ms, fault y ensayo. Un ejemplo sintético mínimo es el siguiente.

    seconds,pivot_x_in,pivot_y_in,heading_deg,hub_v,loop_ms,fault
    0,20,30,0,12.8,25,
    0.025,20.2,30.1,1.5,12.7,25,
    0.050,20.5,30.2,2,12.7,25,

Usa nombres teleop-red-<marca de tiempo en milisegundos>.csv o teleop-blue-<marca de tiempo en milisegundos>.csv para que se detecten la alianza y la fecha. El mapa general reúne el archivo completo. La lista inicial muestra solo las prácticas con movimiento sostenido de las 20 más recientes. Puedes elegir «Archivo completo» para abrir registros de cualquier duración.

## Publicar una instancia propia

Crea un proyecto independiente en Vercel con la carpeta public como salida y api/files.js como función. La opción npm start es solo para pruebas locales. Las sesiones de demostración nunca se suben. Sin almacenamiento, la instancia puede analizar CSV locales. Para publicar registros conecta tu propio Vercel Blob privado exclusivo para archivos que sí deseas compartir públicamente. Configura TELEMETRY_KEY en las variables secretas del proyecto con un valor largo y aleatorio, comprueba la conexión de Blob y activa publicUploads. Nunca confirmes archivos .env en Git. La API de lectura expone todos los CSV admitidos. No hay autenticación de lectores ni aislamiento entre equipos en una misma instancia.

El servicio admite cuerpos gzip de hasta 4.2 MB. La carga requiere la clave del equipo y confirmación expresa. No publiques información sensible. Las herramientas download.js y catalog.test.js consultan el origen de public/site.js. Usa node download.js list para listar, node download.js ID para descargar sin sobrescribir y node catalog.test.js para regenerar el índice antes del siguiente despliegue. Con una carpeta de originales como argumento también se verifican sus bytes. Los CSV sin índice se analizan bajo demanda en el navegador. La referencia opcional se genera con node history.test.js RUTA_CSV y requiere al menos dos registros válidos del equipo.

El ZIP descargable se genera con python package_source.py antes de desplegar. Incluye solo los archivos de la lista permitida y restaura la configuración neutra. El código está bajo MIT. Conserva LICENSE y los avisos Apache 2.0 de la imagen de BIOBUZZ procedente de Pedro Pathing Visualizer. Los cálculos ayudan a revisar telemetría y requieren validación física antes de sacar conclusiones sobre el robot.

## Comparar el uso de la cancha

- Usa «% por práctica» para que una sesión larga no domine el resultado. En cada CSV se divide el tiempo de la zona entre el tiempo válido en la cancha. Se promedian los porcentajes de todos los CSV con tiempo medible, incluidos los que nunca visitaron esa zona. Un recorrido muy corto pesa tanto como uno completo. Para comparar prácticas completas conviene filtrar por movimiento y alianza.
- Elige «Diferencia A/B» y dos prácticas que compartan origen, unidades y orientación del campo. El mapa resta el porcentaje de A al de B. Por ejemplo, pasar del 3 % al 8 % da +5 puntos porcentuales. El azul indica mayor presencia relativa en A, el dorado en B. La escala simétrica de raíz cuadrada se ajusta al máximo absoluto del par. Consulta los números al comparar distintos pares. Un cambio de presencia puede deberse a una ruta, una espera o un error de localización.
- Puedes agrupar las celdas de 3 pulgadas en zonas de 6, 12 o 24 pulgadas. Cada archivo cuenta una vez por zona. Si excluyes la espera inicial se descuenta el tiempo hasta abandonar la primera celda de 3 pulgadas, incluso al elegir una zona mayor. Las visitas posteriores se conservan. El CSV de la cuadrícula incluye los centros, los segundos acumulados, el recuento de archivos y el porcentaje medio. Al comparar dos sesiones incluye ambos identificadores, sus porcentajes y la diferencia.
- Selecciona una zona con las flechas o un toque y despliega sus sesiones. El replay se centra en la visita continua más larga y añade hasta tres segundos de contexto por lado. Puedes recorrer las demás visitas o volver al mapa. Cada intervalo se atribuye a la posición de su primera muestra. Una pérdida de datos interrumpe la visita. El enlace del mapa guarda la selección y los filtros. El grupo de los últimos 20 se actualiza con cada carga.

## Aislar un intervalo

Arrastra horizontalmente sobre una gráfica o indica dos tiempos en segundos del tramo. Los extremos se ajustan a las muestras más cercanas. El zoom actualiza las dos señales, la cancha, los incidentes visibles y el recorte CSV. «Deshacer» recupera la selección anterior del mismo tramo.

El histograma de cada señal utiliza las lecturas numéricas visibles, con el mismo peso por muestra. Los percentiles P5, mediana y P95 se calculan por rango más próximo. Cada pulsación de una barra salta a otra lectura de ese intervalo de valores. Los ángulos se agrupan según su valor registrado, por lo que un giro que cruza ±180° puede aparecer en ambos extremos. Estos resultados requieren interpretación y verificación física.

## Guía y exportación de datos

Abre /#docs en tu instancia para consultar los ocho temas. Puedes definir featured en site.example.js con el nombre de un CSV cuya trayectoria esté disponible en el índice. La versión de demostración selecciona un recorrido sintético. Conserva las columnas originales de tiempo, posición y rumbo o configura sus equivalencias.

Para pasar a AdvantageScope, abre un ensayo, elige los dos canales y el estado, ajusta el intervalo y descarga WPILOG. Se exportan también voltaje, ciclo y pose cuando existen. La conversión de la pose presupone el sistema de coordenadas Pedro del campo de 141,5 pulgadas y el desplazamiento de pivote configurado para tu equipo. Verifica en cancha el centro y el rumbo antes de interpretar la trayectoria. La exportación se genera en el navegador y no necesita un servidor de telemetría.

## Registrar desde una biblioteca Java

Instala [Telemetry Log 1.0.0](logger/README.md) mediante Gradle o un JAR local. Solo necesitas Java 8 en el destino. La biblioteca escribe un CSV compatible con «Analizar mi CSV» y no necesita acceso a internet durante el registro. Consulta la guía para configurar columnas, elegir la carpeta y cerrar la sesión.

## Perfiles de robot y registro en Java

1. Entra a /#robots y selecciona «Nuevo robot». Configura dimensiones, origen de la pose y subsistemas. Guarda para aplicar y exporta un JSON para compartir el perfil. Este archivo no contiene muestras.
2. En /#guide-java descarga RobotLog.java y TelemetryExample.java. También encontrarás una versión con las columnas de ejemplo en [examples/java](examples/java). La clase de registro usa Java 8 y el OpMode de ejemplo se comprobó con FTC SDK 12.0.0. En TelemetryExample.java se genera una línea de ejemplo por cada canal activo. Sustituye las variables con prefijo value_ por lecturas ya disponibles y elimina las dos barras de esas líneas. El ejemplo solo lee el voltaje si incluyes hub_v. No copies las pausas de la demostración al ciclo de control.
3. Usa center_x_in, center_y_in y heading_deg si el CSV identifica explícitamente el centro. Los nombres pivot_x_in y pivot_y_in se interpretan según el perfil. Los campos pivotMm y leftMm representan el punto registrado respecto al centro, con signos positivos hacia delante e izquierda. Si Pinpoint ya entrega el centro, usa cero en ambos. Los offsets de los pods están en el localizador.
4. Comprueba en una prueba corta las unidades, el rumbo y el impacto del registro en el tiempo de ciclo. En Comparar, cada CSV local puede tener su propio perfil. En la instalación pública se utiliza la geometría del equipo para el catálogo compartido.

La navegación de la guía incluye un índice, búsqueda con Ctrl+K o ⌘K, enlaces entre capítulos y secciones enlazables. Las modificaciones del editor se guardan en el navegador. Los enlaces de descarga apuntan al código base en GitHub. Para ofrecer tu propia distribución ejecuta python package_source.py y cambia los enlaces ZIP de public/index.html a /analizador.zip. Revisa site.example.js y las reglas de exclusión antes de distribuir una versión personalizada.

## Compartir y ajustar la vista

Comparte la URL completa con /#heatmap al final o usa «Copiar enlace al mapa» para conservar filtros. Una dirección 127.0.0.1 solo sirve en tu computadora. Si falla el índice, la web intenta mostrar el catálogo incluido y ofrece reintentar. Una instalación nueva sin catálogo necesita sesiones para dibujar el mapa general.

Arrastra el borde inferior del mapa o de las gráficas. La altura de las gráficas se comparte entre canales. En Replay de escritorio también puedes desplazar la división vertical. Con el borde enfocado, usa las flechas y pulsa Inicio para volver a Auto. Un doble clic también restablece el tamaño.

En Replay, Gráficas y Control, abre Ajustes y marca Escala logarítmica en el eje deseado. Con ambos límites positivos se usa log₁₀. Para los demás intervalos se usa signo(y) × ln(1 + |y|). Al cambiar el intervalo automático puede cambiar la transformación. Fija los límites para comparar con la misma escala. El tiempo, las estadísticas y los archivos exportados conservan los valores originales.

## Gráficas y diagnóstico de control

Las vistas #charts y #control comparten con Replay el intervalo, el cursor y los estados. En Comparar también se puede ocultar la cancha. Para estudiar el seguimiento hacen falta dos columnas numéricas con unidades compatibles, además del tiempo. La selección de canales es editable. Se reconocen setpoint y measurement, target y actual, y las columnas de control efectivo en ticks por segundo. El ejemplo `seconds,setpoint,measurement,applied_v,ff_v,p_v,i_v,d_v` incluye términos opcionales de salida en voltios. Usa los aportes por muestra en lugar de las ganancias.

Los indicadores describen las muestras válidas del intervalo. Probar ajustes recalcula la suma ponderada de los términos registrados sin simular la planta ni mandar órdenes. Consulta /#guide-control para conocer los criterios de escalón, bandas y cobertura. Los cálculos independientes de la vista están en public/control.js y se prueban con npm test.
