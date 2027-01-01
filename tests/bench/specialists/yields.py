"""When these runs make way for the rest of the Mac: checked before each batch and each file."""
import re, subprocess

STOPPED = 75  # the exit code of a batch that stopped to make way (heavy.sh gives the same when it never got a turn)
MIN_FREE = 30  # % of memory; scripts/heavy.sh holds everyone back below 25


def _out(*command):
    return subprocess.run(command, capture_output=True, text=True).stdout


def _seconds(etime):
    days, _, clock = etime.rpartition("-")
    total = 0
    for part in clock.split(":"):
        total = total * 60 + int(part)
    return total + int(days or 0) * 86400


def others_waiting(ps):
    """A scripts/heavy.sh that has waited over 15 seconds: one with no lockf (its turn) under it."""
    rows = [line.split(None, 3) for line in ps.splitlines() if line.strip()]
    rows = [r for r in rows if len(r) == 4]
    # Only the script itself, not a shell or a search with its name somewhere in the command.
    scripts = {pid: (ppid, etime) for pid, ppid, etime, cmd in rows if re.match(r"(/bin/)?sh .*?heavy\.sh( |$)", cmd)}
    having_turn = {ppid for _, ppid, _, cmd in rows if re.match(r"(\S*/)?lockf ", cmd)}
    return any(pid not in having_turn and ppid not in scripts and _seconds(etime) > 15
               for pid, (ppid, etime) in scripts.items())


def make_way():
    """Why to stop now, or None."""
    # The program itself: a chat's timer that only names land.mjs in its command is not a release.
    if _out("pgrep", "-f", r"^[^ ]*node .*scripts/(land\.mjs|checks\.mjs.*release)"):
        return "a release is running"
    free = re.search(r"free percentage: *(\d+)", _out("memory_pressure", "-Q"))
    if free and int(free[1]) < MIN_FREE:
        return f"{free[1]}% of memory is free"
    if others_waiting(_out("ps", "-axo", "pid=,ppid=,etime=,command=")):
        return "another chat is waiting in heavy.sh"
    return None
