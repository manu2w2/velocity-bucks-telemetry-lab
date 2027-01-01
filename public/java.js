import {enabled} from './robots.js'

import {logger} from './logger.js'

// Use only validated channel names in the legacy single-file download.
export function javaSource(robot){
  const lines=enabled(robot).map(s=>'        '+s.channels.map(c=>'"'+c+'"').join(', ')).join(',\n')
  return logger.replace('io.github.manu2w2.telemetry','org.firstinspires.ftc.teamcode')
    .replaceAll('TelemetryLog','RobotLog')
    .replace('    private final Map',`    private static final String[] COLUMNS = {
${lines}
    };

    public RobotLog(File file) throws IOException {
        this(file, COLUMNS);
    }

    private final Map`)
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
