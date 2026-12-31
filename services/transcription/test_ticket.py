"""The notes service's tickets and reports agree with the Worker's (apps/worker/src/notes.ts and stems.ts).
No Modal or torch needed: the functions are read out of app.py.

    python3 services/transcription/test_ticket.py
"""

import ast, base64, hashlib, hmac, json, pathlib, re, time

here = pathlib.Path(__file__).parent
tree = ast.parse((here / "app.py").read_text())
wanted = ("notes_key", "signed_report", "ticket_nonce", "instrument_list", "wav_seconds")
fns = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in wanted]
consts = [n for n in tree.body if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)
          and n.targets[0].id == "INSTRUMENT"]
scope = {"base64": base64, "hashlib": hashlib, "hmac": hmac, "json": json, "re": re, "io": __import__("io"),
         "wave": __import__("wave")}
exec(compile(ast.Module(consts + fns, []), "app.py", "exec"), scope)

# The Worker's notesKey("stems-secret"), as Node's crypto computes it.
key = scope["notes_key"]("stems-secret")
assert key == "c0b78a26d33d40fda90cbe3f9334568b2fb75ad6ed471c5437f2b31e4660115b", key

# A ticket as the Worker's stemsToken makes it under that key: accepted; under the raw secret (a separation
# ticket): refused; expired: refused.
def ticket(secret, exp):
    body = base64.urlsafe_b64encode(json.dumps({"v": 1, "exp": exp, "nonce": "nonce-0123456789"}).encode()).rstrip(b"=").decode()
    mac = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    return f"{body}.{mac}"
now = time.time()
assert scope["ticket_nonce"](ticket(key, now + 60), key, now) == "nonce-0123456789"
assert scope["ticket_nonce"](ticket("stems-secret", now + 60), key, now) is None
assert scope["ticket_nonce"](ticket(key, now - 1), key, now) is None

# The report: JSON {nonce, ok, at} and its hex HMAC under the notes key (notesReportOk).
body, signature = scope["signed_report"]("nonce-0123456789", True, key, 1000)
assert body == '{"nonce":"nonce-0123456789","ok":true,"at":1000}'
assert signature == hmac.new(key.encode(), body.encode(), hashlib.sha256).hexdigest()

# Instruments: MuScriptor's group names only, at most 16.
assert scope["instrument_list"]("electric_bass,drums") == ["electric_bass", "drums"]
assert scope["instrument_list"]("") == []
assert scope["instrument_list"]("drums,<script>") is None
assert scope["instrument_list"](",".join(["drums"] * 17)) is None
assert scope["wav_seconds"](b"not a wav") is None
print("ok")

# Takes (a separated song, a channel per part): read as notes.py reads them, with nothing but the standard library.
import importlib.util, sys
spec = importlib.util.spec_from_file_location("notes", here / "notes.py")
notes = importlib.util.module_from_spec(spec); spec.loader.exec_module(notes)
assert notes.parse_takes("") == []
assert notes.parse_takes("electric_bass|electric_piano,organ|drums") == [["electric_bass"], ["electric_piano", "organ"], ["drums"]]
assert notes.parse_takes("electric_bass|electric_piano|-") == [["electric_bass"], ["electric_piano"], []]
for bad in ("electric_bass", "a|b|c|d", "-|-", "electric_bass|", "Bass|piano", "electric_bass|x" + "y" * 40, "bass|piano;rm"):
    assert notes.parse_takes(bad) is None, bad
print("takes ok")

# The six parts: the app sends them in the order part_models.py reads them, and app.py has only these models.
spec = importlib.util.spec_from_file_location("part_models", here / "part_models.py")
part_models = importlib.util.module_from_spec(spec); spec.loader.exec_module(part_models)
sent = (here / "../../apps/web/src/sandbox/transcription/local-parts.ts").read_text().split("export const STEMS_SENT = [")[1].split("]")[0]
assert tuple(re.findall(r'"(\w+)"', sent)) == part_models.STEMS, sent
assert {*part_models.AUTO.values(), *part_models.SILENT.values()} <= {"dettato", "tsumugi", part_models.MUSCRIPTOR, part_models.WHOLE}
print("parts ok")
