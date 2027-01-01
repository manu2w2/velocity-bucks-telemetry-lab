import io.github.manu2w2.telemetry.TelemetryLog;
import java.io.File;
import java.io.IOException;

public class Smoke {
    public static void main(String[] args) throws IOException {
        File file = new File(args[0]);
        for (String key : new String[]{"seconds", "bad,name", "hub_v", "tiempo_s"}) {
            try (TelemetryLog ignored = new TelemetryLog(file, "hub_v", key)) {
                throw new AssertionError("Invalid header accepted");
            } catch (IllegalArgumentException expected) {
                assert !file.exists();
            }
        }
        try (TelemetryLog log = new TelemetryLog(file, "hub_v", "loop_ms", "ready", "fault")) {
            assert log.tracks("hub_v") && !log.put("unknown", 5);
            log.put("hub_v", 12.5);
            log.put("ready", true);
            log.put("fault", "prueba, \"texto\"\nfin");
            log.sample(0L);
            try {
                log.sample(0L);
                throw new AssertionError("Duplicate timestamp");
            } catch (IOException expected) {}
            log.put("hub_v", Double.NaN);
            log.sample(25000000L);
            log.flush();
            assert file.length() > 0;
            log.put("hub_v", 12.2);
            log.sample(50000000L);
        }
        try (TelemetryLog ignored = new TelemetryLog(file, "hub_v")) {
            throw new AssertionError("Existing file overwritten");
        } catch (IOException expected) {}
    }
}
