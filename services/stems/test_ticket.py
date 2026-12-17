"""The ticket check against a token made by the Worker (apps/worker/src/stems.ts): python3 services/stems/test_ticket.py"""
import ast, base64, hashlib, hmac, json, pathlib

source = pathlib.Path(__file__).with_name("app.py").read_text()
tree = ast.parse(source)
fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "ticket_ok")
scope = {"base64": base64, "hashlib": hashlib, "hmac": hmac, "json": json}
exec(compile(ast.Module([fn], []), "app.py", "exec"), scope)
ticket_ok = scope["ticket_ok"]


def make(secret, exp):
    body = base64.urlsafe_b64encode(json.dumps({"v": 1, "exp": exp, "nonce": "n"}).encode()).rstrip(b"=").decode()
    mac = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    return f"{body}.{mac}"


assert ticket_ok(make("s", 200), "s", 100)
assert not ticket_ok(make("s", 50), "s", 100), "expired"
assert not ticket_ok(make("other", 200), "s", 100), "wrong secret"
assert not ticket_ok("junk", "s", 100)
used = {}
once = make("s", 200)
assert ticket_ok(once, "s", 100, used)
assert not ticket_ok(once, "s", 101, used), "a ticket works once"
assert ticket_ok(make("s", 900), "s", 300, used) and len(used) == 1, "spent tickets are forgotten once expired"
import sys
if len(sys.argv) == 4:  # a real Worker token: token secret now
    assert ticket_ok(sys.argv[1], sys.argv[2], float(sys.argv[3])), "Worker token refused"
print("ok")
