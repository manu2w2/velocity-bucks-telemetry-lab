# Telemetry Log 1.0.0

Telemetry Log has its own version number. Telemetry Lab v0.2.0 uses the 1.0.0 library shown below.

Write one UTF-8 CSV per practice session from Java 8. The library has no external dependencies. It runs offline and leaves sensor access, file placement and sampling frequency to your OpMode.

## Install from Maven Central

In an FTC project with `mavenCentral()`, add one line inside `dependencies` in `TeamCode/build.gradle` and sync Gradle.

```groovy
implementation 'io.github.manu2w2:telemetry-log:1.0.0'
```

If your project does not yet use `mavenCentral()`, add it to your dependency repositories. [Telemetry Log 1.0.0 on Maven Central](https://repo.maven.apache.org/maven2/io/github/manu2w2/telemetry-log/1.0.0/) is publicly readable. No account or token is required.

**Migrating from GitHub Releases?** Keep the dependency line, remove the Telemetry Log Ivy block and sync again. If you previously installed a local JAR, remove that file dependency to avoid duplicate classes.

<details>
<summary>Optional fallback for projects that cannot access Maven Central</summary>

Add this Ivy repository to the dependency repositories for your FTC project. Most FTC projects use `allprojects.repositories` in the root `build.gradle`. If you centralize repositories, use `dependencyResolutionManagement.repositories` in `settings.gradle`.

```groovy
ivy {
    url = uri("https://github.com/manu2w2/ftc-telemetry-lab/releases/download")
    patternLayout { artifact "v[revision]/[artifact]-[revision].[ext]" }
    metadataSources { artifact() }
    content { includeModule("io.github.manu2w2", "telemetry-log") }
}
```

Use the same dependency line shown above.

</details>

## Install offline

Download [telemetry-log-1.0.0.jar](https://github.com/manu2w2/ftc-telemetry-lab/releases/download/v1.0.0/telemetry-log-1.0.0.jar) and compare its SHA-256 digest with the [release notes](https://github.com/manu2w2/ftc-telemetry-lab/releases/tag/v1.0.0). Place it in `TeamCode/libs` and use `implementation files('libs/telemetry-log-1.0.0.jar')`. Choose one installation method to avoid duplicate classes.

## Record a session in a LinearOpMode

Add these imports at the top of your file. This example uses the FTC SDK 12.0.0 data directory. Choose another writable directory if your environment requires it.

```java
import io.github.manu2w2.telemetry.TelemetryLog;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import java.io.File;
import java.io.IOException;
```

Place this block in `runOpMode` after waiting for the start signal. It records an iteration counter and the time between samples. If you already have a control loop, open the file once, call `put` and `sample` inside that loop, and close the log when the session ends.

```java
File file = new File(AppUtil.ROBOT_DATA_DIR,
        "practice-" + System.currentTimeMillis() + ".csv");
try (TelemetryLog log = new TelemetryLog(file, "iteration", "loop_ms")) {
    long iteration = 0;
    while (opModeIsActive()) {
        log.put("iteration", iteration++);
        log.sample();
        sleep(25); // Limit the sample rate in this demo only.
    }
} catch (IOException error) {
    telemetry.addData("CSV error", error.getMessage());
    telemetry.update();
}
```

Copy the CSV to your computer and open **Sesiones → Analizar mi CSV** (Sessions → Analyze my CSV). For a route, also record `center_x_in`, `center_y_in` and `heading_deg` in inches and degrees. The logger neither reads sensors nor uploads files.

## API and limits

- Use one instance per file from a single thread. The constructor creates missing directories and refuses to overwrite an existing file. Supply 1–255 unique channel names that follow the profile editor rules. Time columns are reserved.
- `tracks(key)` checks whether a channel is configured. `put(key, value)` returns false for unknown names. The last value written in a cycle wins. Booleans become 1 or 0. Nulls, nonfinite numbers and missing readings leave empty cells. Text is escaped and limited to 128 characters.
- `sample()` uses `System.nanoTime()`. If you already have a monotonic timestamp, use `sample(nowNanos)` with the same clock throughout. Each call writes a row and clears its readings. Time starts at zero. From the second sample onward, the logger fills in `loop_ms` if you requested it and did not supply a value.
- `flush()` clears the Java buffer. The logger also flushes about once per second while sampling and on `close()`. Use try-with-resources. An abrupt shutdown can lose buffered data. Writes are synchronous. Measure loop latency on your hardware, plan for storage errors and leave the demo delay out of your control loop.
- Split long sessions yourself. The analyzer accepts up to 150,000 rows, five million cells and 32 MB per file. The logger does not rotate files automatically.

## Build and test

From the repository root, with Node 24 and the JDK 21 binaries on PATH, run `npm run logger`. It compiles with `--release 8`, creates the JAR in `logger/build` and checks a generated CSV with the web analyzer. Edit `TelemetryLog.java` as the source of truth. Include the regenerated `public/logger.js` and `examples/java/RobotLog.java` in the same pull request. Desktop tests cannot verify storage or latency on a Control Hub.

For maintainers, see the [Maven Central publishing guide](PUBLISHING.md).
