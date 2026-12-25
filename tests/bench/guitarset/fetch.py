"""Only the bench's 24 GuitarSet clips, not the whole 657 MB archive: python -I tests/bench/guitarset/fetch.py

Downloads from https://zenodo.org/records/3371780 (CC BY 4.0) into ~/.cache/practice-lab-band-sound/guitarset, where
clips.ts looks: annotation.zip whole (39 MB, unpacked to jams/), and from audio_mono-mic.zip just the `run` clips of
manifest.json (about 65 MB), read through HTTP ranges. The holdout clips are left alone. Skips what is there.
"""

import concurrent.futures
import io
import json
import os
import urllib.request
import zipfile

URL = "https://zenodo.org/records/3371780/files/{}?download=1"
ROOT = os.path.expanduser("~/.cache/practice-lab-band-sound/guitarset")
HERE = os.path.dirname(os.path.abspath(__file__))


class Remote(io.RawIOBase):
    """A file on a server that answers ranges, for zipfile to seek in."""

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


def unpack(archive, name, folder):
    """One member, by its base name only (nothing in an archive chooses where it is written)."""
    path = os.path.join(folder, os.path.basename(name))
    data = archive.read(name)
    with open(path + ".part", "wb") as f:
        f.write(data)
    os.replace(path + ".part", path)


def main():
    jams, audio = os.path.join(ROOT, "jams"), os.path.join(ROOT, "audio_mono-mic")
    os.makedirs(jams, exist_ok=True)
    os.makedirs(audio, exist_ok=True)
    if len([f for f in os.listdir(jams) if f.endswith(".jams")]) < 360:
        with urllib.request.urlopen(URL.format("annotation.zip")) as r:
            archive = zipfile.ZipFile(io.BytesIO(r.read()))
        for name in archive.namelist():
            if name.endswith(".jams"):
                unpack(archive, name, jams)
    print(len(os.listdir(jams)), "annotations")
    clips = json.load(open(os.path.join(HERE, "manifest.json"), encoding="utf8"))["run"]
    wanted = [f"{c['id']}_mic.wav" for c in clips]
    missing = [w for w in wanted if not os.path.exists(os.path.join(audio, w))]
    url = URL.format("audio_mono-mic.zip")

    def some(names):
        # A megabyte at a time, and a reader per thread: zipfile's own reads are tiny.
        archive = zipfile.ZipFile(io.BufferedReader(Remote(url), 1 << 20))
        inside = {os.path.basename(n): n for n in archive.namelist()}
        for name in names:
            unpack(archive, inside[name], audio)
            print(name, flush=True)

    if missing:
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(some, [missing[i::3] for i in range(3)]))
    print(len(wanted), "clips ready,", len(missing), "downloaded")


if __name__ == "__main__":
    main()
