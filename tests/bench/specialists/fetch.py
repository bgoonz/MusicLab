"""The downloads Bryan agreed to on 29 December 2026 (README.md lists them with their licences), each in its own folder
of <WORK>/dl: python -I fetch.py list|rwc|vocadito. Only what is named; an archive's names never choose where a file goes."""
import io, json, os, re, sys, urllib.request, zipfile

WORK = os.environ.get("SPECIALISTS") or os.path.expanduser("~/Developer/Music Tool/scratch/split-specialists")
RWC_SONGS = [9, 34, 35, 37, 45, 47, 51, 55, 63, 95, 98]  # RWC Popular with a live guitar, bass and kit
RWC = "https://zenodo.org/records/17177919/files/RWC-CGJPR.zip?download=1"


class Remote(io.RawIOBase):
    """A file on a server that answers ranges, for zipfile to seek in (from claude/song-studio-experiments-2aaa42)."""

    def __init__(self, url):
        self.url, self.at = url, 0
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Range": "bytes=0-0"})) as r:
            if r.status != 206:
                raise SystemExit("The server sent the whole file, not a range: stopped.")
            self.size = int(r.headers["Content-Range"].rsplit("/", 1)[1])

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def readinto(self, into):
        end = min(self.size, self.at + len(into))
        if end <= self.at:
            return 0
        ask = urllib.request.Request(self.url, headers={"Range": f"bytes={self.at}-{end - 1}"})
        with urllib.request.urlopen(ask) as r:
            data = r.read()
        into[: len(data)] = data
        self.at += len(data)
        return len(data)


def save(folder, name, data):
    os.makedirs(os.path.join(WORK, "dl", folder), exist_ok=True)
    path = os.path.join(WORK, "dl", folder, os.path.basename(name))
    with open(path + ".part", "wb") as f:
        f.write(data)
    os.replace(path + ".part", path)
    print(path, len(data))


def rwc_members(z):
    want = {f"{n:03d}" for n in RWC_SONGS}
    return [i for i in z.infolist() if i.filename.lower().endswith(".wav")
            and (m := re.search(r"RWC[-_]?(?:MDB[-_])?P(?:[-_/].*?)?(\d{3})\D*\.wav$", i.filename)) and m.group(1) in want]


what = sys.argv[1]
if what in ("list", "rwc"):
    z = zipfile.ZipFile(io.BufferedReader(Remote(RWC), 1 << 22))
    if what == "list":
        print([i.filename for i in z.infolist()][:5], [i.filename for i in z.infolist() if "P" in i.filename][-5:])
    for i in rwc_members(z):
        print(i.filename, i.file_size, i.compress_size)
        if what == "rwc" and not os.path.exists(os.path.join(WORK, "dl/rwc", os.path.basename(i.filename))):
            save("rwc", i.filename, z.read(i))
elif what == "vocadito":
    with urllib.request.urlopen("https://zenodo.org/records/5578807/files/vocadito.zip?download=1") as r:
        save("vocadito", "vocadito.zip", r.read())
