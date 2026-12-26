// The files of the engine: zFILE_VDFS, a file in the volumes of the game, and zFILE_FILE, one on the disk. A plugin makes one
// (zfactory->CreateZFile(name), new zFILE_VDFS(name), zFILE_FILE(name) on its stack) and asks whether it is there or what its name is:
// UNION_ABI of New Balance counts the pictures of the loading of a world so (LOADING_NEWWORLD_01-C.TEX ...). OpenGothic has the volumes
// and the folders of the game as one, by the names of the files: a file is there when the game has one of its name. What is in it is not
// read here, Open fails. Nothing here knows a plugin: the functions are the ones of the tables of the engine (tools/union/hook_sites.py).
"use strict";

const SITES = require("./sites.js");

/// `exists(name)`: the game has a file of the name (without its folder). `own`: the addresses that run as they are in the program
function createFiles({ union, gothic, makeText, setText, textOf, exists, own = new Set(), log }) {
    const { fields: F = {}, files } = SITES[gothic] || {};
    const at = name => F[`zFILE_FILE_${name}`];
    const tables = new Map();                                // class -> the table of the virtual functions, in the memory of the plugins
    const made = new Set();                                  // the files that CreateZFile has made here: their memory is ours
    const fresh = new Set();                                 // the files whose texts are made already (setText, not makeText)
    const told = new Set();

    /// the parts of a path as the engine keeps them: C: \_WORK\DATA\ NAME TEX, in capitals
    function parts(path) {
        const full = String(path || "").replace(/\//g, "\\").toUpperCase();
        const drive = /^[A-Z]:/.test(full) ? full.slice(0, 2) : "";
        const rest = full.slice(drive.length), cut = rest.lastIndexOf("\\") + 1;
        const file = rest.slice(cut), dot = file.lastIndexOf(".");
        return { drive, dir: rest.slice(0, cut), filename: dot < 0 ? file : file.slice(0, dot), ext: dot < 0 ? "" : file.slice(dot + 1) };
    }
    const read = self => ({ drive: textOf(self + at("drive")), dir: textOf(self + at("dir")), filename: textOf(self + at("filename")), ext: textOf(self + at("ext")) });
    const fileOf = p => p.filename + (p.ext ? "." + p.ext : "");
    /// the texts of the file: what the setters change, the complete path and folder again
    function write(self, p) {
        const texts = [["drive", p.drive], ["dir", p.dir], ["filename", p.filename], ["ext", p.ext], ["complete_path", p.drive + p.dir + fileOf(p)], ["complete_directory", p.drive + p.dir]];
        const known = fresh.has(self);
        for (const [name, text] of texts) (known ? setText : makeText)(self + at(name), text);
        fresh.add(self);
    }
    function init(self, cls, path) {
        union.u32(self, tables.get(cls));
        for (const name of ["error", "file_handle", "file_mode"]) union.u32(self + at(name), 0);
        fresh.delete(self);
        write(self, parts(path));
        return self;
    }
    const isThere = path => { const p = parts(path), name = fileOf(p); return name !== "" && exists(name) ? 1 : 0; };
    const give = (ptr, text) => { makeText(ptr, text); return ptr; };
    /// a zSTRING given by its value: 5 places on the stack, the text at the third
    const valueText = z => (z[2] ? union.str(z[2]) : "");
    const once = (name, what) => { if (!told.has(name)) { told.add(name); log(`${name} of the engine: ${what}`); } };

    /// what the virtual functions of a file do, by their name in the table
    const change = fn => (self, ...z) => { const p = read(self); fn(p, valueText(z)); write(self, p); return 0; };
    const DO = {
        "~(unsigned int)": (self, flags) => { fresh.delete(self); if ((flags & 1) && made.delete(self)) union.free(self); return self; },
        "SetMode(long)": (self, mode) => { union.u32(self + at("file_mode"), mode); return 0; },
        "GetMode()": self => union.u32(self + at("file_mode")),
        "SetPath(zSTRING)": change((p, t) => { const q = parts(t); p.drive = q.drive; p.dir = q.dir + (q.filename || q.ext ? fileOf(q) + "\\" : ""); }),
        "SetDrive(zSTRING)": change((p, t) => { p.drive = t.toUpperCase(); }),
        "SetDir(zSTRING)": change((p, t) => { const d = t.replace(/\//g, "\\").toUpperCase(); p.dir = d === "" || d.endsWith("\\") ? d : d + "\\"; }),
        "SetFile(zSTRING)": change((p, t) => { const q = parts(t); p.filename = q.filename; p.ext = q.ext; }),
        "SetFilename(zSTRING)": change((p, t) => { p.filename = t.toUpperCase(); }),
        "SetExt(zSTRING)": change((p, t) => { p.ext = t.replace(/^\./, "").toUpperCase(); }),
        "GetFileHandle()": () => 0,
        "GetFullPath()": (self, r) => give(r, textOf(self + at("complete_path"))),
        "GetPath()": (self, r) => { const p = read(self); return give(r, p.drive + p.dir); },
        "GetDirectoryPath()": (self, r) => give(r, textOf(self + at("complete_directory"))),
        "GetDrive()": (self, r) => give(r, read(self).drive),
        "GetDir()": (self, r) => give(r, read(self).dir),
        "GetFile()": (self, r) => give(r, fileOf(read(self))),
        "GetFilename()": (self, r) => give(r, read(self).filename),
        "GetExt()": (self, r) => give(r, read(self).ext),
        "Exists()": self => isThere(textOf(self + at("complete_path"))),
        "Exists(zSTRING const&)": (self, name) => isThere(textOf(name)),
        "IsOpened()": () => 0,
        "Open(bool)": self => { once("zFILE::Open", `${textOf(self + at("complete_path"))} is not read here`); return 1; },
        "Open(zSTRING const&,bool)": (self, name) => { once("zFILE::Open", `${textOf(name)} is not read here`); return 1; },
        "Create()": () => 1, "Create(zSTRING const&)": () => 1,
        "Close()": () => 0, "Reset()": () => 0, "Append()": () => 0, "Size()": () => 0, "Pos()": () => 0, "Seek(long)": () => 0, "Eof()": () => 1,
        "FindFirst(zSTRING const&)": () => 0, "FindNext()": () => 0, "DirExists()": () => 0,
    };

    function define() {
        if (files === undefined || at("complete_path") === undefined) return;
        const defined = new Set();
        for (const cls of ["zFILE_VDFS", "zFILE_FILE"]) {
            const slots = files[cls];
            const table = union.alloc(slots.length * 4);
            slots.forEach(([, address], i) => union.u32(table + i * 4, address));
            tables.set(cls, table);
            for (const [name, address, places, gives] of slots) {
                if (defined.has(address) || own.has(address)) continue;
                defined.add(address);
                const fn = DO[name] || ((self, r) => { once(`zFILE::${name}`, "not done here"); return gives === "zSTRING" ? give(r, "") : 0; });
                union.define(address, { args: places }, fn);
            }
        }
        const make = files.make;
        const answer = (name, fn) => { if (make[name] !== undefined) union.define(make[name][0], { args: make[name][1] }, fn); };
        answer("zCObjectFactory::CreateZFile(zSTRING const&)", (self, name) => {
            const ptr = union.alloc(F.zFILE_VDFS_size + 0x40);
            made.add(ptr);
            return init(ptr, "zFILE_VDFS", textOf(name));
        });
        answer("zFILE_VDFS::zFILE_VDFS()", self => init(self, "zFILE_VDFS", ""));
        answer("zFILE_VDFS::zFILE_VDFS(zSTRING const&)", (self, name) => init(self, "zFILE_VDFS", textOf(name)));
        answer("zFILE_FILE::zFILE_FILE()", self => init(self, "zFILE_FILE", ""));
        answer("zFILE_FILE::zFILE_FILE(zSTRING const&)", (self, name) => init(self, "zFILE_FILE", textOf(name)));
        // the texts stay: the destructor of the class of a plugin calls these and then lets its memory go
        answer("zFILE_VDFS::~zFILE_VDFS()", self => { fresh.delete(self); return 0; });
        answer("zFILE_FILE::~zFILE_FILE()", self => { fresh.delete(self); return 0; });
    }

    return { define, parts, isThere };
}

module.exports = { createFiles };
