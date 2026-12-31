import {enabled} from './robots.js'

// Use a validated list of column names. Never insert profile labels in Java.
export function javaSource(robot){
  const lines=enabled(robot).map(s=>'        '+s.channels.map(c=>'"'+c+'"').join(', ')).join(',\n')
  return String.raw`package org.firstinspires.ftc.teamcode;

import java.io.BufferedWriter;
import java.io.Closeable;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

// Una instancia por sesión. Llama desde un solo hilo.
public final class RobotLog implements Closeable {
    private static final String[] COLUMNS = {
`+lines+String.raw`
    };

    private final Map<String, Integer> index = new HashMap<>();
    private final String[] values = new String[COLUMNS.length];
    private final BufferedWriter out;
    private long first, previous, flushed;
    private boolean started;

    public RobotLog(File file) throws IOException {
        File dir = file.getAbsoluteFile().getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory())
            throw new IOException("Directorio CSV no disponible");
        if (!file.createNewFile()) throw new IOException("El archivo ya existe");
        out = new BufferedWriter(new OutputStreamWriter(
                new FileOutputStream(file), StandardCharsets.UTF_8), 65536);
        try {
            out.write("seconds");
            for (int i = 0; i < COLUMNS.length; i++) {
                index.put(COLUMNS[i], i);
                out.write(',');
                out.write(COLUMNS[i]);
            }
            out.newLine();
        } catch (IOException error) {
            out.close();
            throw error;
        }
    }

    public boolean tracks(String key) {
        return index.containsKey(key);
    }

    // Guarda un dato ya leído. Una columna desactivada devuelve false.
    public boolean put(String key, Object value) {
        Integer i = index.get(key);
        if (i == null) return false;
        if (value == null) values[i] = null;
        else if (value instanceof Boolean) values[i] = (Boolean) value ? "1" : "0";
        else if (value instanceof Number) {
            double n = ((Number) value).doubleValue();
            values[i] = Double.isNaN(n) || Double.isInfinite(n) ? null : value.toString();
        } else {
            String text = value.toString().replace('\r',' ').replace('\n',' ');
            if (text.length() > 128) text = text.substring(0, 128);
            if (text.trim().matches("^[=+@-].*")) text = "'" + text;
            values[i] = "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return true;
    }

    // Usa el mismo reloj monótono durante todo el registro.
    public void sample(long nowNanos) throws IOException {
        if (!started) {
            first = flushed = nowNanos;
            started = true;
        } else {
            if (nowNanos <= previous) throw new IOException("El reloj debe avanzar");
            Integer cycle = index.get("loop_ms");
            if (cycle != null && values[cycle] == null)
                put("loop_ms", (nowNanos - previous) / 1.0e6);
        }
        previous = nowNanos;
        out.write(Double.toString((nowNanos - first) / 1.0e9));
        for (int i = 0; i < values.length; i++) {
            out.write(',');
            if (values[i] != null) out.write(values[i]);
            values[i] = null; // Un dato ausente no hereda el valor anterior.
        }
        out.newLine();
        if (nowNanos - flushed >= 1000000000L) {
            out.flush();
            flushed = nowNanos;
        }
    }

    @Override public void close() throws IOException {
        out.close();
    }
}
`
}

export function opMode(robot){
  const keys=enabled(robot).flatMap(s=>s.channels)
  const voltage=keys.includes('hub_v')
  const samples=keys.filter(k=>k!=='loop_ms'&&k!=='hub_v').map(k=>{
    const variable='value_'+k.replace(/[^a-zA-Z0-9_]/g,'_')
    return '                // log.put("'+k+'", '+variable+');'
  })
  if(samples.length)samples.unshift('                // Sustituye cada value_ por un dato ya disponible en tu OpMode.')
  if(voltage)samples.unshift('                if (battery != null) log.put("hub_v", battery.getVoltage());')
  return String.raw`package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
`+(voltage?'import com.qualcomm.robotcore.hardware.VoltageSensor;\n':'')+String.raw`import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import java.io.File;
import java.io.IOException;
`+(voltage?'import java.util.Iterator;\n':'')+String.raw`
@TeleOp(name = "Telemetry Lab - Registro", group = "Diagnostico")
public final class TelemetryExample extends LinearOpMode {
    @Override public void runOpMode() throws InterruptedException {
`+(voltage?String.raw`        Iterator<VoltageSensor> sensors = hardwareMap.voltageSensor.iterator();
        VoltageSensor battery = sensors.hasNext() ? sensors.next() : null;
`:'')+String.raw`        waitForStart();
        if (isStopRequested()) return;
        File file = new File(AppUtil.ROBOT_DATA_DIR, "practice-" +
                System.currentTimeMillis() + ".csv");
        try (RobotLog log = new RobotLog(file)) {
            telemetry.addData("Archivo", file.getName());
            telemetry.update();
            while (opModeIsActive()) {
                long now = System.nanoTime();
`+(samples.length?samples.join('\n')+'\n':'')+String.raw`                log.sample(now);
                sleep(25); // Solo en esta demostración de registro.
            }
        } catch (IOException error) {
            telemetry.addData("Error CSV", error.getMessage());
            telemetry.update();
        }
    }
}
`
}
