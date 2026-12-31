package org.opengothic.app;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

/**
 * Gothic II with the mod New Balance, played from the card of Gothic II. The folder of the game is a copy of the installation of
 * the PC with the volumes of the mod (Data/AB_*.vdf), or Gothic II with the files of its installer (NbInstaller), which has no
 * System/GothicII.ini. The mods of a game are found by their ini files, so the launcher writes it when it is missing.
 */
final class NewBalance {
    private NewBalance() {
    }

    private static final String INI = "GothicII.ini";

    /** Are the scripts of New Balance in this folder. */
    static boolean hasMod(File root) {
        return volumes(root).containsKey("AB_SCRIPTS.VDF");
    }

    /** The volumes of the mod in Data (and its subfolders), by the name in upper case. */
    private static TreeMap<String, String> volumes(File root) {
        TreeMap<String, String> found = new TreeMap<>();
        File data = new File(root, "Data");
        collect(data, 0, found);
        return found;
    }

    private static void collect(File dir, int depth, TreeMap<String, String> found) {
        File[] files = dir.listFiles();
        if (files == null)
            return;
        for (File f : files) {
            String up = f.getName().toUpperCase(Locale.ROOT);
            if (f.isDirectory() && depth < 2)
                collect(f, depth + 1, found);
            else if (f.isFile() && up.startsWith("AB_") && up.endsWith(".VDF"))
                found.put(up, f.getName());
        }
    }

    /** System/GothicII.ini of the mod for a folder that has its volumes and no such file. One that is there is never changed. */
    static void writeIni(Context c, File root) {
        File system = new File(root, "System");
        if (existing(system, INI) != null)
            return;
        TreeMap<String, String> found = volumes(root);
        if (!found.containsKey("AB_SCRIPTS.VDF"))
            return;
        try {
            String template = new String(readAll(c.getAssets().open("nb/" + INI)), StandardCharsets.UTF_8);
            if (!system.isDirectory() && !system.mkdirs())
                throw new IOException("mkdir " + system);
            try (OutputStream out = new FileOutputStream(new File(system, INI))) {
                out.write(withVolumes(template, new ArrayList<>(found.values())).getBytes(StandardCharsets.ISO_8859_1));
            }
        } catch (IOException e) {
            LifecycleLog.note("System/GothicII.ini of New Balance could not be written: " + e.getMessage());
        }
    }

    /** The ini of the mod with the list of the volumes that the installation has: the order of the template, then the others. */
    static String withVolumes(String template, List<String> names) {
        String nl = template.contains("\r\n") ? "\r\n" : "\n";
        StringBuilder out = new StringBuilder();
        for (String line : template.split("\r?\n", -1)) {
            if (line.regionMatches(true, 0, "VDF=", 0, 4)) {
                List<String> order = new ArrayList<>();
                for (String t : line.substring(4).trim().split("\\s+")) {
                    for (String n : names) {
                        if (n.equalsIgnoreCase(t) && !order.contains(n))
                            order.add(n);
                    }
                }
                for (String n : names) {
                    if (!order.contains(n))
                        order.add(n);
                }
                line = "VDF=" + String.join(" ", order);
            }
            out.append(line).append(nl);
        }
        // split keeps an empty piece after the last line break
        out.setLength(out.length() - nl.length());
        return out.toString();
    }

    /** A file of the folder whatever the case of its name (a copy from the PC: GOTHICII.INI). */
    private static File existing(File dir, String name) {
        File[] files = dir.listFiles();
        if (files != null) {
            for (File f : files) {
                if (f.isFile() && f.getName().equalsIgnoreCase(name))
                    return f;
            }
        }
        return null;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream is = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0)
                out.write(buf, 0, n);
            return out.toByteArray();
        }
    }
}
