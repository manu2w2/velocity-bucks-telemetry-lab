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
                if (battery != null) log.put("hub_v", battery.getVoltage());
                // Sustituye cada value_ por un dato ya disponible en tu OpMode.
                // log.put("pivot_x_in", value_pivot_x_in);
                // log.put("pivot_y_in", value_pivot_y_in);
                // log.put("heading_deg", value_heading_deg);
                // log.put("vx_ips", value_vx_ips);
                // log.put("vy_ips", value_vy_ips);
                // log.put("turn_dps", value_turn_dps);
                // log.put("strafe", value_strafe);
                // log.put("forward", value_forward);
                // log.put("turn", value_turn);
                // log.put("drive_ms", value_drive_ms);
                // log.put("target_rpm", value_target_rpm);
                // log.put("measured_rpm", value_measured_rpm);
                // log.put("power", value_power);
                // log.put("standby", value_standby);
                // log.put("intake_power", value_intake_power);
                // log.put("transfer_power", value_transfer_power);
                // log.put("feed_state", value_feed_state);
                // log.put("pinpoint_ms", value_pinpoint_ms);
                // log.put("fault", value_fault);
                log.sample(now);
                sleep(25); // Solo en esta demostración de registro.
            }
        } catch (IOException error) {
            telemetry.addData("Error CSV", error.getMessage());
            telemetry.update();
        }
    }
}
