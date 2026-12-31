package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.VoltageSensor;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import java.io.File;
import java.io.IOException;
import java.util.Iterator;

@TeleOp(name = "Telemetry Lab - Registro", group = "Diagnostico")
public final class TelemetryExample extends LinearOpMode {
    @Override public void runOpMode() throws InterruptedException {
        Iterator<VoltageSensor> sensors = hardwareMap.voltageSensor.iterator();
        VoltageSensor battery = sensors.hasNext() ? sensors.next() : null;
        waitForStart();
        if (isStopRequested()) return;
        File file = new File(AppUtil.ROBOT_DATA_DIR, "practice-" +
                System.currentTimeMillis() + ".csv");
        try (RobotLog log = new RobotLog(file)) {
            telemetry.addData("Archivo", file.getName());
            telemetry.update();
            while (opModeIsActive()) {
                long now = System.nanoTime();
                if (battery != null && log.tracks("hub_v"))
                    log.put("hub_v", battery.getVoltage());
                // Sustituye estos ejemplos con datos ya disponibles en tu OpMode.
                // log.put("pivot_x_in", xInches);
                // log.put("pivot_y_in", yInches);
                // log.put("heading_deg", headingDegrees);
                // log.put("intake_power", intakePower);
                log.sample(now);
                sleep(25); // Solo en esta demostración de registro.
            }
        } catch (IOException error) {
            telemetry.addData("Error CSV", error.getMessage());
            telemetry.update();
        }
    }
}
