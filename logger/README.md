# Telemetry Log 1.0.0

Biblioteca Java 8 sin dependencias para escribir una sesión en CSV UTF-8. No requiere red, cuenta ni SDK para compilar. El OpMode decide qué datos registrar y dónde crear el archivo.

## Instalación con Gradle

En el bloque de repositorios de dependencias del proyecto (en proyectos FTC suele ser el build.gradle raíz, dentro de allprojects.repositories), agrega este repositorio Ivy. Si usas repositorios centralizados, colócalo en dependencyResolutionManagement.repositories de settings.gradle.

```groovy
ivy {
    url = uri("https://github.com/manu2w2/ftc-telemetry-lab/releases/download")
    patternLayout { artifact "v[revision]/[artifact]-[revision].[ext]" }
    metadataSources { artifact() }
    content { includeModule("io.github.manu2w2", "telemetry-log") }
}
```

En TeamCode/build.gradle, dentro de dependencies, agrega una línea y sincroniza Gradle.

```groovy
implementation 'io.github.manu2w2:telemetry-log:1.0.0'
```

Para trabajar sin conexión, descarga [telemetry-log-1.0.0.jar](https://github.com/manu2w2/ftc-telemetry-lab/releases/download/v1.0.0/telemetry-log-1.0.0.jar) y comprueba su SHA-256 con el publicado en la versión. Colócalo en TeamCode/libs y usa `implementation files('libs/telemetry-log-1.0.0.jar')` en lugar de la dependencia remota. Elige un solo método.

## Uso en un LinearOpMode

Agrega los imports al comienzo del archivo. El ejemplo utiliza el directorio de datos de FTC SDK 12.0.0. Cambia la ruta si tu entorno usa otra carpeta escribible.

```java
import io.github.manu2w2.telemetry.TelemetryLog;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import java.io.File;
import java.io.IOException;
```

Dentro de runOpMode, después de esperar el inicio, el siguiente bloque registra el tiempo de ciclo y un contador. En tu código existente abre el archivo una vez, integra put y sample en el ciclo que ya tienes y ciérralo al finalizar.

```java
File file = new File(AppUtil.ROBOT_DATA_DIR,
        "practice-" + System.currentTimeMillis() + ".csv");
try (TelemetryLog log = new TelemetryLog(file, "iteration", "loop_ms")) {
    long iteration = 0;
    while (opModeIsActive()) {
        log.put("iteration", iteration++);
        log.sample();
        sleep(25); // Solo para limitar la frecuencia de esta demo.
    }
} catch (IOException error) {
    telemetry.addData("Error CSV", error.getMessage());
    telemetry.update();
}
```

Copia el CSV del directorio de datos y ábrelo en **Sesiones → Analizar mi CSV**. Para ver una ruta incluye center_x_in, center_y_in y heading_deg con lecturas reales en pulgadas y grados. La biblioteca no sube archivos ni consulta sensores.

## Contrato y límites

- Una instancia por archivo y un hilo por instancia. El constructor crea las carpetas necesarias y rechaza sobrescribir archivos. Acepta de 1 a 255 nombres únicos según las reglas del editor de perfiles. El tiempo está reservado.
- `tracks(key)` consulta si se registrará el canal. `put(key, value)` devuelve false para nombres desconocidos. La última escritura del ciclo gana. Los booleanos se codifican como 1 y 0. Los nulos, números no finitos y datos omitidos dejan celdas vacías. Los textos se limitan a 128 caracteres y se escapan.
- `sample()` toma System.nanoTime(). Si tu ciclo ya tiene una marca monótona, usa `sample(nowNanos)` con el mismo reloj durante toda la sesión. Cada muestra escribe una fila y limpia sus valores. El tiempo empieza en cero. loop_ms se calcula desde la segunda fila si lo incluyes y no lo rellenas.
- `flush()` vacía el búfer Java. También se vacía al tomar muestras aproximadamente cada segundo y al llamar a `close()`. Usa try-with-resources. Un cierre abrupto puede perder datos. La escritura es síncrona y puede introducir latencia. Mide el tiempo de ciclo en tu hardware y define cómo continuar si falla el almacenamiento. No copies el sleep de la demo al control.
- Divide sesiones largas. El analizador acepta hasta 150 000 filas, 5 millones de celdas y 32 MB por archivo. El registrador no hace rotación automática.

## Compilar y probar

Desde la raíz del repositorio, con Node 24 y el bin de JDK 21 en PATH, ejecuta `npm run logger`. Se compila con --release 8, se crea el JAR en logger/build y se verifica un CSV con el analizador web. La fuente principal es TelemetryLog.java. El proceso también actualiza public/logger.js y examples/java/RobotLog.java para mantener la descarga por perfil. Incluye estos cambios en el mismo PR. Las pruebas de escritorio no validan el almacenamiento o la latencia del Control Hub.
