#!/usr/bin/env python3
"""
NB fix 340 - unpacker of the New Balance installer (NewBalanceMod.exe + *.bin) for an OpenGothic Android launcher.

A self-contained patch: it carries every file inside and needs neither git nor the files of the original commit.
Run it in the folder of the project (or give the folder):

    python3 nb-installer-340.py                 # in the project folder
    python3 nb-installer-340.py path/to/project
    python3 nb-installer-340.py --dry-run       # only tells what it would do

What it does:
  * adds NbInstaller.java, Lzma1Decoder.java, NbInstallService.java, NbInstallUi.java next to LauncherActivity.java
    (the package is taken from LauncherActivity.java, so a fork with another package works too);
  * adds tools/nb_unpack.py (the unpacker for a PC) and docs/NB_INSTALLER.md;
  * AndroidManifest.xml: the service NbInstallService and the permissions it needs, when missing;
  * LauncherActivity.java: three hooks - the item "Unpack the installer (.exe)" in the menu of a card (only the
    New Balance card when the launcher has one), its click, and NbInstallUi.onResume(this) in onResume().
Running it again changes nothing. Files that exist with other content are replaced only with --force.
Python 3.6+, standard library only.
"""
import argparse
import base64
import os
import re
import sys
import zlib

FILES = {
    'NbInstaller.java': (
        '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'
    ),
    'Lzma1Decoder.java': (
        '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'
    ),
    'NbInstallService.java': (
        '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'
    ),
    'NbInstallUi.java': (
        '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'
    ),
    'tools/nb_unpack.py': (
        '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'
        'NsVp'
    ),
    'docs/NB_INSTALLER.md': (
        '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'
    ),
}

JAVA_FILES = ['NbInstaller.java', 'Lzma1Decoder.java', 'NbInstallService.java', 'NbInstallUi.java']
OTHER_FILES = ['tools/nb_unpack.py', 'docs/NB_INSTALLER.md']

PERMISSIONS = [
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_DATA_SYNC',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.WAKE_LOCK',
    'android.permission.MANAGE_EXTERNAL_STORAGE',
]

log_lines = []


def say(msg):
    log_lines.append(msg)
    print(msg)


def content(name):
    return zlib.decompress(base64.b64decode(FILES[name])).decode('utf-8')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text, args, what):
    if os.path.isfile(path):
        old = read(path)
        if old == text:
            say('  = %s (already up to date)' % what)
            return
        if not args.force and what not in ('AndroidManifest.xml', 'LauncherActivity.java'):
            say('  ! %s exists with other content - kept (use --force to replace)' % what)
            return
    say(('  + ' if not os.path.isfile(path) else '  * ') + what)
    if args.dry_run:
        return
    d = os.path.dirname(path)
    if d and not os.path.isdir(d):
        os.makedirs(d)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def find_file(root, name, prefer=None):
    found = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ('.git', 'build', 'lib', 'node_modules', '.gradle')]
        if name in filenames:
            found.append(os.path.join(dirpath, name))
    if prefer:
        for f in found:
            if prefer in f.replace('\\', '/'):
                return f
    return found[0] if found else None


# ---- manifest -------------------------------------------------------------------------

def patch_manifest(text, package):
    changed = []
    if 'NbInstallService' not in text:
        m = re.search(r'\n([ \t]*)</application>', text)
        if not m:
            raise ValueError('no </application> in AndroidManifest.xml')
        ind = m.group(1) + '    '
        block = ('\n%s<!-- NB fix 340: the installer of New Balance (NewBalanceMod.exe + *.bin) unpacked on the phone -->\n'
                 '%s<service android:name="%s.NbInstallService" android:exported="false"\n'
                 '%s    android:foregroundServiceType="dataSync" />' % (ind, ind, package, ind))
        text = text[:m.start()] + block + text[m.start():]
        changed.append('service NbInstallService')
    missing = [p for p in PERMISSIONS if '"%s"' % p not in text]
    storage = []
    if '"android.permission.READ_EXTERNAL_STORAGE"' not in text:
        storage.append('<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="29" />')
    if '"android.permission.WRITE_EXTERNAL_STORAGE"' not in text:
        storage.append('<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />')
    if missing or storage:
        m = re.search(r'<manifest\b[^>]*>', text)
        if not m:
            raise ValueError('no <manifest> in AndroidManifest.xml')
        lines = ['<uses-permission android:name="%s" />' % p for p in missing] + storage
        text = text[:m.end()] + ''.join('\n    ' + l for l in lines) + text[m.end():]
        changed.append('permissions: ' + ', '.join(p.split('.')[-1] for p in missing)
                       + (', storage' if storage else ''))
    return text, changed


# ---- launcher -------------------------------------------------------------------------

def enclosing_int_param(text, pos):
    """The name of an int parameter of the method that contains pos (e.g. 'game' of cardMenu(int game, ...))."""
    head = text[:pos]
    ms = list(re.finditer(r'\n[ \t]*(?:private|public|protected|static|final|\s)*void\s+\w+\s*\(([^)]*)\)\s*\{', head))
    if not ms:
        return None
    m = re.search(r'\bint\s+(\w+)', ms[-1].group(1))
    return m.group(1) if m else None


def patch_launcher(text):
    """Returns (text, changes, manual) - manual lists what has to be done by hand."""
    changes, manual = [], []
    if 'NbInstallUi' in text:
        return text, changes, manual
    if 'confirmNbInstall' in text or 'NbInstallService' in text:
        manual.append('LauncherActivity.java already has the first version of fix 340 (pickExe/confirmNbInstall); '
                      'it keeps working, the hooks of NbInstallUi were not added')
        return text, changes, manual

    # 1. the menu of a card: the PopupMenu whose listener is set with a lambda
    ms = list(re.finditer(r'([ \t]*)(\w+)\.setOnMenuItemClickListener\(\s*\(?\s*(\w+)\s*\)?\s*->\s*\{', text))
    if ms:
        pick = ms[0]
        for m in ms:
            if re.search(r'void\s+cardMenu\s*\(', text[:m.start()][-3000:]):
                pick = m
                break
        ind, var, item = pick.group(1), pick.group(2), pick.group(3)
        param = enclosing_int_param(text, pick.start())
        cond = 'true'
        if param and '"NewBalance"' in text and re.search(r'GAMES\s*\[[^\]]+\]\s*\.folder', text):
            cond = '"NewBalance".equals(GAMES[%s].folder)' % param
        before = '%sNbInstallUi.addMenu(%s.getMenu(), %s);   // NB fix 340\n' % (ind, var, cond)
        inside = '\n%s    if (NbInstallUi.onMenu(this, %s))   // NB fix 340\n%s        return true;' % (ind, item, ind)
        text = text[:pick.start()] + before + text[pick.start():pick.end()] + inside + text[pick.end():]
        changes.append('menu item in %s (%s)' % ('cardMenu' if 'cardMenu' in text else 'the card menu',
                                                  'New Balance card only' if cond != 'true' else 'every card'))
    else:
        manual.append('no PopupMenu with setOnMenuItemClickListener(item -> {...}) found: add by hand\n'
                      '      NbInstallUi.addMenu(popup.getMenu(), true);  and in the listener\n'
                      '      if (NbInstallUi.onMenu(this, item)) return true;')

    # 2. onResume
    m = re.search(r'super\.onResume\(\);', text)
    if m:
        line_start = text.rfind('\n', 0, m.start()) + 1
        ind = re.match(r'[ \t]*', text[line_start:]).group(0)
        text = text[:m.end()] + '\n%sNbInstallUi.onResume(this);   // NB fix 340' % ind + text[m.end():]
        changes.append('NbInstallUi.onResume(this) in onResume()')
    else:
        end = text.rstrip().rfind('}')
        method = ('\n    @Override\n    protected void onResume() {\n        super.onResume();\n'
                  '        NbInstallUi.onResume(this);   // NB fix 340\n    }\n')
        text = text[:end] + method + text[end:]
        changes.append('new onResume() with NbInstallUi.onResume(this)')
    return text, changes, manual


def main():
    ap = argparse.ArgumentParser(description='NB fix 340: unpacker of the New Balance installer for the launcher')
    ap.add_argument('project', nargs='?', default='.', help='folder of the project (default: current)')
    ap.add_argument('--dry-run', action='store_true', help='only tell what would change')
    ap.add_argument('--force', action='store_true', help='replace files of fix 340 that exist with other content')
    args = ap.parse_args()
    root = os.path.abspath(args.project)

    launcher = find_file(root, 'LauncherActivity.java', 'android/java/')
    if not launcher:
        print('error: LauncherActivity.java not found under %s - is this the OpenGothic Android project?' % root)
        return 2
    ltext = read(launcher)
    m = re.search(r'^\s*package\s+([\w.]+)\s*;', ltext, re.M)
    package = m.group(1) if m else 'org.opengothic.app'
    jdir = os.path.dirname(launcher)
    print('Project : %s' % root)
    print('Launcher: %s (package %s)%s' % (os.path.relpath(launcher, root), package, '  [dry run]' if args.dry_run else ''))

    print('\nNew files:')
    for name in JAVA_FILES:
        text = content(name)
        if package != 'org.opengothic.app':
            text = text.replace('package org.opengothic.app;', 'package %s;' % package, 1)
        write(os.path.join(jdir, name), text, args, os.path.relpath(os.path.join(jdir, name), root))
    for name in OTHER_FILES:
        write(os.path.join(root, name), content(name), args, name)

    manual = []
    print('\nAndroidManifest.xml:')
    manifest = find_file(root, 'AndroidManifest.xml', 'android/AndroidManifest.xml')
    if not manifest:
        manual.append('AndroidManifest.xml not found: add <service android:name="%s.NbInstallService" '
                      'android:exported="false" android:foregroundServiceType="dataSync" />' % package)
        print('  ! not found')
    else:
        try:
            mtext, ch = patch_manifest(read(manifest), package)
            if ch:
                for c in ch:
                    say('  * ' + c)
                if not args.dry_run:
                    with open(manifest, 'w', encoding='utf-8', newline='\n') as f:
                        f.write(mtext)
            else:
                say('  = already has the service and the permissions')
        except ValueError as e:
            manual.append(str(e))
            print('  ! %s' % e)

    print('\nLauncherActivity.java:')
    ntext, ch, man = patch_launcher(ltext)
    manual += man
    if ch:
        for c in ch:
            say('  * ' + c)
        if not args.dry_run:
            with open(launcher, 'w', encoding='utf-8', newline='\n') as f:
                f.write(ntext)
    elif not man:
        say('  = hooks already there')

    if manual:
        print('\nTo do by hand:')
        for x in manual:
            print('  - ' + x)
    print('\n%s. Build the APK as usual; the option is in the menu (three dots) of the card.'
          % ('Nothing written (dry run)' if args.dry_run else 'Done'))
    return 1 if manual else 0


if __name__ == '__main__':
    sys.exit(main())
