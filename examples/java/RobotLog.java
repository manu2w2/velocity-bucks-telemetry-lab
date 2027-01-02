package org.firstinspires.ftc.teamcode;

import java.io.BufferedWriter;
import java.io.Closeable;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Buffered UTF-8 CSV writer for one telemetry session, used from a single thread.
 * The first column is elapsed time in seconds. Close with try-with-resources.
 */
public final class RobotLog implements Closeable {
    private static final String[] COLUMNS = {
        "pivot_x_in", "pivot_y_in", "heading_deg", "vx_ips", "vy_ips", "turn_dps", "strafe", "forward", "turn", "drive_ms",
        "target_rpm", "measured_rpm", "power", "standby",
        "intake_power", "transfer_power", "feed_state",
        "hub_v", "loop_ms", "pinpoint_ms", "fault"
    };

    public RobotLog(File file) throws IOException {
        this(file, COLUMNS);
    }

    private final Map<String, Integer> index = new HashMap<>();
    private final String[] values;
    private final BufferedWriter out;
    private long first, previous, flushed;
    private boolean started, closed;

    /**
     * Creates a new log and writes its header. Parent directories are created as needed.
     * @param file new output file
     * @param columns one to 255 unique channel names, excluding time
     * @throws IllegalArgumentException if the channel list is invalid
     * @throws IOException if the file already exists or cannot be created or written
     */
    public RobotLog(File file, String... columns) throws IOException {
        if (columns == null || columns.length == 0 || columns.length > 255)
            throw new IllegalArgumentException("Se requieren entre 1 y 255 canales");
        values = new String[columns.length];
        for (int i = 0; i < columns.length; i++) {
            String key = columns[i];
            if (key == null || !key.matches("[a-zA-Z_][a-zA-Z0-9_./-]{0,79}")
                    || key.contains("..") || key.contains("//") || key.endsWith("/")
                    || key.equals("seconds") || key.equals("tiempo_s") || key.equals("tiempo_sesion_s")
                    || index.put(key, i) != null)
                throw new IllegalArgumentException("Canal inválido o repetido: " + key);
        }
        File dir = file.getAbsoluteFile().getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory())
            throw new IOException("Directorio CSV no disponible");
        if (!file.createNewFile()) throw new IOException("El archivo ya existe");
        out = new BufferedWriter(new OutputStreamWriter(
                new FileOutputStream(file), StandardCharsets.UTF_8), 65536);
        try {
            out.write("seconds");
            for (int i = 0; i < columns.length; i++) {
                out.write(',');
                out.write(columns[i]);
            }
            out.newLine();
        } catch (IOException error) {
            out.close();
            throw error;
        }
    }

    /**
     * Checks the configured channels.
     * @param key channel name
     * @return true if the channel is configured
     */
    public boolean tracks(String key) {
        return index.containsKey(key);
    }

    /**
     * Sets the next value for a channel. The last write before sampling wins.
     * @param key channel name
     * @param value reading, or null for a blank cell
     * @return false for an unknown channel
     * @throws IllegalStateException if the log is closed
     */
    public boolean put(String key, Object value) {
        if (closed) throw new IllegalStateException("Registro cerrado");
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

    /**
     * Writes one row using the monotonic system clock.
     * @throws IOException if the clock fails to advance or writing fails
     */
    public void sample() throws IOException {
        sample(System.nanoTime());
    }

    /**
     * Flushes buffered rows to the underlying stream.
     * @throws IOException if the stream cannot be flushed
     */
    public void flush() throws IOException {
        out.flush();
    }

    /**
     * Writes a row and clears pending readings. Use one clock for the whole session.
     * When configured and missing, loop_ms is computed after the first row.
     * @param nowNanos strictly increasing timestamp in nanoseconds
     * @throws IOException if the timestamp fails to advance or writing fails
     */
    public void sample(long nowNanos) throws IOException {
        if (closed) throw new IOException("Registro cerrado");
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
            values[i] = null; // Missing readings never inherit the last value.
        }
        out.newLine();
        if (nowNanos - flushed >= 1000000000L) {
            out.flush();
            flushed = nowNanos;
        }
    }

    @Override public void close() throws IOException {
        closed = true;
        out.close();
    }
}
