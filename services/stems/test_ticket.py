"""The ticket check against a token made by the Worker (apps/worker/src/stems.ts), and which files the zip
holds: python3 services/stems/test_ticket.py
Spending a ticket once is the front door's modal.Dict (checked live, see docs/log/2026-12-17-e27-stems.md)."""
import ast, base64, hashlib, hmac, json, pathlib, sys

here = pathlib.Path(__file__).parent
source = (here / "app.py").read_text()
tree = ast.parse(source)
fns = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in ("ticket_nonce", "signed_report", "time_left")]
limits = [n for n in tree.body if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)
          and n.targets[0].id in ("ANSWER_WITHIN", "SHORTEST")]
scope = {"base64": base64, "hashlib": hashlib, "hmac": hmac, "json": json}
exec(compile(ast.Module(limits + fns, []), "app.py", "exec"), scope)
ticket_nonce = scope["ticket_nonce"]
signed_report = scope["signed_report"]
sys.path.insert(0, str(here))
import separator  # noqa: E402 (standard library only at its top: no torch needed here)
stem_files = separator.stem_files

# The zip's files (Bryan, 20 December 2026): the four every app knows, then the three pieces of `other`.
assert separator.MODEL == "bs-roformer-sw"
assert separator.STEMS == ("vocals", "drums", "bass", "other", "guitar", "piano", "rest")
assert separator.SOURCES == ("bass", "drums", "other", "vocals", "guitar", "piano")  # BS-Rofo-SW-Fixed.yaml
assert sum(separator.CONFIG["freqs_per_bands"]) == separator.CONFIG["dim_freqs_in"]
six = list(separator.SOURCES)
files = {name: sorted(six[i] for i in parts) for name, parts in stem_files(six).items()}
assert files == {
    "vocals": ["vocals"], "drums": ["drums"], "bass": ["bass"],
    "other": ["guitar", "other", "piano"],  # everything but vocals, drums and bass: the whole song still sums
    "guitar": ["guitar"], "piano": ["piano"], "rest": ["other"],
}, files

NONCE = "6f1c2a9e-1111-4c3b-9d7e-0a1b2c3d4e5f"


def make(secret, exp, nonce=NONCE, v=1):
    body = base64.urlsafe_b64encode(json.dumps({"v": v, "exp": exp, "nonce": nonce}).encode()).rstrip(b"=").decode()
    mac = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    return f"{body}.{mac}"


assert ticket_nonce(make("s", 200), "s", 100) == NONCE

# The time a separation may take counts from the start of the request, upload included.
time_left = scope["time_left"]
assert time_left(1000, 1000) == 135
assert time_left(1000, 1060) == 75
assert time_left(1000, 1106) is None
assert ticket_nonce(make("s", 50), "s", 100) is None, "expired"
assert ticket_nonce(make("other", 200), "s", 100) is None, "wrong secret"
assert ticket_nonce(make("s", 200, v=2), "s", 100) is None, "unknown version"
assert ticket_nonce(make("s", 200, nonce=""), "s", 100) is None, "no nonce"
assert ticket_nonce(make("s", 200, nonce=7), "s", 100) is None, "nonce not text"
assert ticket_nonce("junk", "s", 100) is None
assert ticket_nonce("a.b.c", "s", 100) is None
# The report the Worker checks (apps/worker/src/app.test.ts has the same vector).
body, signature = signed_report("n-1", True, "stems-secret", 1000.9)
assert body == '{"nonce":"n-1","ok":true,"at":1000}', body
assert signature == hmac.new(b"stems-secret", body.encode(), hashlib.sha256).hexdigest()
print(signature)
if len(sys.argv) == 4:  # a real Worker token: token secret now
    assert ticket_nonce(sys.argv[1], sys.argv[2], float(sys.argv[3])), "Worker token refused"
print("ok")
