package org.opengothic.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.system.Os;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * The graphics settings of the launcher (the drawer on the left): how the frames reach the display (FIFO or mailbox) and which
 * Vulkan driver the engines use - the one of the system or a driver of the user (Turnip and others) imported from a ZIP of
 * adrenotools (meta.json + libvulkan_*.so). The engine activity hands them to Tempest in the environment before the engine starts
 * (lib/Tempest: gapi/vulkan/vloader.cpp, vswapchain.cpp). OpenGothic and Gothic 3 read them; New Balance has a Tempest of its own
 * and always uses the system driver with FIFO.
 */
final class GraphicsSettings {
    static final String PREFS = "graphics";
    static final String FIFO = "fifo";
    static final String MAILBOX = "mailbox";

    private static final long MAX_LIBRARY = 256L * 1024 * 1024;

    /** A driver imported by the user: a folder of files/drivers with its meta.json and the library. */
    static final class Driver {
        final String id;            // the name of the folder
        final String name;          // of meta.json
        final String description;
        final String library;       // libraryName of meta.json
        final File dir;

        Driver(String id, String name, String description, String library, File dir) {
            this.id = id;
            this.name = name;
            this.description = description;
            this.library = library;
            this.dir = dir;
        }
    }

    private GraphicsSettings() {
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static String presentMode(Context c) {
        return MAILBOX.equals(prefs(c).getString("presentMode", FIFO)) ? MAILBOX : FIFO;
    }

    static void setPresentMode(Context c, String mode) {
        prefs(c).edit().putString("presentMode", MAILBOX.equals(mode) ? MAILBOX : FIFO).apply();
    }

    /** The id of the chosen driver, "" for the one of the system. */
    static String driverId(Context c) {
        return prefs(c).getString("driver", "");
    }

    static void setDriver(Context c, String id) {
        prefs(c).edit().putString("driver", id == null ? "" : id).apply();
    }

    /** Drivers must be in the files of the application: Android does not load a library from the shared storage. */
    static File driversDir(Context c) {
        return new File(c.getFilesDir(), "drivers");
    }

    /** Whether this APK has the hooks of adrenotools (the build with lib/adrenotools): without them no driver can be loaded. */
    static boolean hooksPackaged(Context c) {
        return new File(c.getApplicationInfo().nativeLibraryDir, "libmain_hook.so").isFile();
    }

    static List<Driver> drivers(Context c) {
        List<Driver> out = new ArrayList<>();
        File[] dirs = driversDir(c).listFiles();
        if (dirs == null)
            return out;
        java.util.Arrays.sort(dirs);
        for (File d : dirs) {
            Driver drv = read(d);
            if (drv != null)
                out.add(drv);
        }
        return out;
    }

    static Driver driver(Context c, String id) {
        if (id == null || id.isEmpty())
            return null;
        return read(new File(driversDir(c), id));
    }

    private static Driver read(File dir) {
        File meta = new File(dir, "meta.json");
        if (!dir.isDirectory() || !meta.isFile())
            return null;
        try {
            JSONObject o = new JSONObject(readText(meta));
            String lib = o.optString("libraryName", "");
            if (lib.isEmpty() || !new File(dir, lib).isFile())
                return null;
            return new Driver(dir.getName(), o.optString("name", dir.getName()), o.optString("description", ""), lib, dir);
        } catch (Exception e) {
            return null;
        }
    }

    static void remove(Context c, String id) {
        File dir = new File(driversDir(c), id);
        File[] files = dir.listFiles();
        if (files != null)
            for (File f : files)
                //noinspection ResultOfMethodCallIgnored
                f.delete();
        //noinspection ResultOfMethodCallIgnored
        dir.delete();
        if (id.equals(driverId(c)))
            setDriver(c, "");
    }

    /**
     * A ZIP of a driver for adrenotools: meta.json (libraryName) and the library, at its top or in one folder. A ZIP without
     * meta.json but with one libvulkan*.so gets a meta.json of its own. A library for Linux (a build for Winlator: glibc, X11)
     * cannot run in an Android application and is refused. Returns the imported driver, throws with the reason.
     */
    static Driver importZip(Context c, Uri uri) throws IOException {
        File root = driversDir(c);
        if (!root.isDirectory() && !root.mkdirs())
            throw new IOException("files/drivers");
        File staging = new File(root, ".import");
        deleteTree(staging);
        if (!staging.mkdirs())
            throw new IOException("files/drivers/.import");
        String metaText = null;
        String soName = null;
        try (InputStream raw = c.getContentResolver().openInputStream(uri)) {
            if (raw == null)
                throw new IOException(Texts.t("The file cannot be read", "Nie można odczytać pliku"));
            try (ZipInputStream zip = new ZipInputStream(new BufferedInputStream(raw))) {
                ZipEntry e;
                byte[] buf = new byte[1 << 16];
                while ((e = zip.getNextEntry()) != null) {
                    if (e.isDirectory())
                        continue;
                    String path = e.getName().replace('\\', '/');
                    String base = path.substring(path.lastIndexOf('/') + 1);
                    if (base.equals("meta.json")) {
                        ByteArrayOutputStream m = new ByteArrayOutputStream();
                        copy(zip, m, buf, 1L << 20);
                        metaText = new String(m.toByteArray(), StandardCharsets.UTF_8);
                    } else if (base.endsWith(".so") && base.matches("[A-Za-z0-9_.+-]+")) {
                        try (OutputStream out = new FileOutputStream(new File(staging, base))) {
                            copy(zip, out, buf, MAX_LIBRARY);
                        }
                        if (soName == null || base.startsWith("libvulkan"))
                            soName = base;
                    }
                }
            }
        } catch (IOException e) {
            deleteTree(staging);
            throw e;
        }
        try {
            String lib = null, name = null, description = "";
            if (metaText != null) {
                try {
                    JSONObject o = new JSONObject(metaText);
                    lib = o.optString("libraryName", "");
                    name = o.optString("name", "");
                    description = o.optString("description", "") + " " + o.optString("driverVersion", "");
                } catch (Exception ignored) {
                    // a broken meta.json: as without it
                }
            }
            if (lib == null || lib.isEmpty())
                lib = soName;
            if (lib == null || !new File(staging, lib).isFile())
                throw new IOException(Texts.t("No Vulkan library (libvulkan_*.so) in the ZIP",
                                              "W pliku ZIP nie ma biblioteki Vulkan (libvulkan_*.so)"));
            String why = checkLibrary(new File(staging, lib));
            if (why != null)
                throw new IOException(why);
            if (name == null || name.isEmpty())
                name = lib;
            JSONObject meta = new JSONObject();
            meta.put("name", name.trim());
            meta.put("description", description.trim());
            meta.put("libraryName", lib);
            try (OutputStream out = new FileOutputStream(new File(staging, "meta.json"))) {
                out.write(meta.toString(2).getBytes(StandardCharsets.UTF_8));
            }
            String id = name.trim().replaceAll("[^A-Za-z0-9_.-]+", "_");
            if (id.isEmpty() || id.startsWith("."))
                id = "driver";
            File dir = new File(root, id);
            for (int n = 2; dir.exists(); ++n)
                dir = new File(root, id + "_" + n);
            if (!staging.renameTo(dir))
                throw new IOException("files/drivers/" + dir.getName());
            Driver d = read(dir);
            if (d == null)
                throw new IOException("meta.json");
            return d;
        } catch (IOException e) {
            deleteTree(staging);
            throw e;
        } catch (Exception e) {
            deleteTree(staging);
            throw new IOException(e.getMessage());
        }
    }

    /** null when the library can be a driver of Android: a 64-bit ARM ELF that does not need the libraries of Linux. */
    private static String checkLibrary(File so) throws IOException {
        byte[] head = new byte[20];
        try (InputStream in = new FileInputStream(so)) {
            if (in.read(head) != head.length)
                return Texts.t("The library is empty", "Biblioteka jest pusta");
        }
        if (head[0] != 0x7f || head[1] != 'E' || head[2] != 'L' || head[3] != 'F')
            return Texts.t("Not a library (ELF)", "To nie jest biblioteka (ELF)");
        if (head[4] != 2 || (head[18] & 0xff) != 183)
            return Texts.t("Not a 64-bit ARM library", "To nie jest biblioteka 64-bitowa ARM");
        // the names of the needed libraries are plain text in the file: libc.so.6 and libX11 are of Linux (glibc)
        if (contains(so, "libc.so.6") || contains(so, "libX11"))
            return Texts.t("This driver is built for Linux (Winlator, glibc). An Android build is needed: a ZIP for adrenotools with meta.json (Turnip for emulators).",
                           "Ten sterownik jest zbudowany dla Linuksa (Winlator, glibc). Potrzebna jest wersja na Androida: ZIP dla adrenotools z meta.json (Turnip dla emulatorów).");
        return null;
    }

    private static boolean contains(File f, String what) throws IOException {
        byte[] pat = what.getBytes(StandardCharsets.US_ASCII);
        byte[] buf = new byte[1 << 16];
        int keep = 0;
        try (InputStream in = new BufferedInputStream(new FileInputStream(f))) {
            int n;
            while ((n = in.read(buf, keep, buf.length - keep)) > 0) {
                int len = keep + n;
                for (int i = 0; i + pat.length <= len; ++i) {
                    int k = 0;
                    while (k < pat.length && buf[i + k] == pat[k])
                        ++k;
                    if (k == pat.length)
                        return true;
                }
                keep = Math.min(pat.length - 1, len);
                System.arraycopy(buf, len - keep, buf, 0, keep);
            }
        }
        return false;
    }

    /**
     * Called by the engine activity before the engine starts (its process is new): the environment that Tempest reads when it
     * creates the Vulkan instance and the swapchain.
     */
    static void applyToEnvironment(Context c) {
        String mode = presentMode(c);
        Driver d = driver(c, driverId(c));
        try {
            Os.setenv("TEMPEST_PRESENT_MODE", mode, true);
            if (d != null && hooksPackaged(c)) {
                Os.setenv("TEMPEST_VK_DRIVER_DIR", d.dir.getAbsolutePath() + "/", true);
                Os.setenv("TEMPEST_VK_DRIVER_NAME", d.library, true);
                Os.setenv("TEMPEST_VK_HOOK_DIR", c.getApplicationInfo().nativeLibraryDir + "/", true);
                File tmp = new File(c.getCodeCacheDir(), "adrenotools");
                //noinspection ResultOfMethodCallIgnored
                tmp.mkdirs();
                Os.setenv("TEMPEST_VK_TMP_DIR", tmp.getAbsolutePath() + "/", true);
            } else {
                Os.unsetenv("TEMPEST_VK_DRIVER_DIR");
                Os.unsetenv("TEMPEST_VK_DRIVER_NAME");
            }
        } catch (Exception e) {
            LifecycleLog.note("graphics settings: " + e);
            return;
        }
        LifecycleLog.note("graphics: present mode " + mode + ", driver "
                + (d == null ? "system" : d.name + " (" + d.library + ")" + (hooksPackaged(c) ? "" : " - no adrenotools hooks in this APK, system")));
    }

    private static void copy(InputStream in, OutputStream out, byte[] buf, long max) throws IOException {
        long total = 0;
        int n;
        while ((n = in.read(buf)) > 0) {
            total += n;
            if (total > max)
                throw new IOException(Texts.t("The file is too large", "Plik jest za duży"));
            out.write(buf, 0, n);
        }
    }

    private static String readText(File f) throws IOException {
        ByteArrayOutputStream m = new ByteArrayOutputStream();
        try (InputStream in = new FileInputStream(f)) {
            copy(in, m, new byte[8192], 1L << 20);
        }
        return new String(m.toByteArray(), StandardCharsets.UTF_8);
    }

    private static void deleteTree(File f) {
        File[] kids = f.listFiles();
        if (kids != null)
            for (File k : kids)
                deleteTree(k);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }
}
