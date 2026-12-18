"""The ticket check against a token made by the Worker (apps/worker/src/stems.ts): python3 services/stems/test_ticket.py
Spending a ticket once is the front door's modal.Dict (checked live, see docs/log/2026-12-17-e27-stems.md)."""
import ast, base64, hashlib, hmac, json, pathlib

source = pathlib.Path(__file__).with_name("app.py").read_text()
tree = ast.parse(source)
fns = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in ("ticket_nonce", "signed_report")]
scope = {"base64": base64, "hashlib": hashlib, "hmac": hmac, "json": json}
exec(compile(ast.Module(fns, []), "app.py", "exec"), scope)
ticket_nonce = scope["ticket_nonce"]
signed_report = scope["signed_report"]

NONCE = "6f1c2a9e-1111-4c3b-9d7e-0a1b2c3d4e5f"


def make(secret, exp, nonce=NONCE, v=1):
    body = base64.urlsafe_b64encode(json.dumps({"v": v, "exp": exp, "nonce": nonce}).encode()).rstrip(b"=").decode()
    mac = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    return f"{body}.{mac}"


assert ticket_nonce(make("s", 200), "s", 100) == NONCE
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
import sys
if len(sys.argv) == 4:  # a real Worker token: token secret now
    assert ticket_nonce(sys.argv[1], sys.argv[2], float(sys.argv[3])), "Worker token refused"
print("ok")
