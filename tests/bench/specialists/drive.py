"""The whole measurement in small batches that make way for others: python3 -I drive.py [set...] (background).

Each batch is up to BATCH files with one model, at low priority, in its own turn of scripts/heavy.sh. No batch starts
while a release runs, memory is short or another chat waits for its turn, and a running one stops after the file it is
on (yields.py). Every answer is saved as it is made, so stopping loses nothing. Real songs first.
"""
import json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from yields import STOPPED, make_way

ROOT = os.path.abspath(f"{HERE}/../../..")
HOME = os.path.expanduser("~")
WORK = os.environ.get("SPECIALISTS") or f"{HOME}/Developer/Music Tool/scratch/split-specialists"
BATCH = os.environ.get("BATCH", "12")
ENVS = f"{HOME}/.cache/practice-lab-note-models/envs"
PY = f"{WORK}/env/bin/python"
PYTHON = {"dettato": f"{ENVS}/dettato/bin/python", "muscriptor-medium": f"{ENVS}/muscriptor/bin/python",
          "basic-pitch": f"{WORK}/env-bp/bin/python"}
SYSTEMS = ["muscriptor-medium", "dettato", "tsumugi", "adtof", "bass-filo", "guitar-gaps", "guitar-fl", "kong",
           "transkun", "basic-pitch"]
# At most two processor cores a run, whichever maths library it uses (the graphics chip does most of the work).
CORES = {**{k: "2" for k in ("OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS",
                             "NUMBA_NUM_THREADS", "TF_NUM_INTRAOP_THREADS")}, "TF_NUM_INTEROP_THREADS": "1"}
SETS = sys.argv[1:] or ["real", "songs", "scores", "kits", "voices", "guitar"]


def say(*words):
    print(time.strftime("%H:%M:%S"), *words, flush=True)


def heavy(command, set):
    said = None
    while why := make_way():
        if why.split()[-1] != said:
            say("waiting:", why)
            said = why.split()[-1]
        time.sleep(20)
    r = subprocess.run([f"{ROOT}/scripts/heavy.sh", "nice", "-n", "15", *command], cwd=ROOT, text=True,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env={**os.environ, **CORES, "BATCH": BATCH, "ONLY_SET": set})
    return r.returncode, r.stdout


def until_done(name, command, left, set):
    """Batches until nothing is left; gives a model up when a batch does nothing though no release stopped it."""
    idle = 0
    while (n := left()):
        code, text = heavy(command, set)
        if left() < n:
            idle = 0
            say(set, name, left(), "left")
        elif code != STOPPED:
            idle += 1
            if idle == 2:
                say(set, name, "GAVE UP, exit", code, "\n" + "\n".join(text.splitlines()[-15:]))
                return


def quick(*command):
    subprocess.run(["nice", "-n", "15", *command], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)


def unsplit(set):
    return sum(p["set"] == set and set != "voices" and not os.path.exists(p["stems"]["other"])
               for p in json.load(open(f"{WORK}/pieces.json")))


def unheard(system, set):
    return sum(j["set"] == set and not os.path.exists(f"{WORK}/out/{system}/{j['id']}.json")
               for j in json.load(open(f"{WORK}/jobs/{system}.json")))


for set in SETS:
    quick(PY, "-I", f"{HERE}/pieces.py")
    until_done("splitter", [f"{HOME}/.cache/practice-lab-stems/env/bin/python", "-I", f"{HERE}/separate.py"],
               lambda: unsplit(set), set)
    quick(PY, "-I", f"{HERE}/pieces.py")
    quick("npx", "tsx", f"{HERE}/drum-hits.ts")
    for system in SYSTEMS:
        until_done(system, [PYTHON.get(system, PY), "-I", f"{HERE}/run_models.py", system,
                            f"{WORK}/jobs/{system}.json", f"{WORK}/out/{system}"], lambda: unheard(system, set), set)
    say(set, "DONE")
