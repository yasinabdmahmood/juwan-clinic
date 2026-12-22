"""Start the Juwan Clinic prototype with one command:  python run.py

First run: creates the Python environment, installs packages, sets up the
database with demo logins, and installs the Angular packages. Later runs
start in seconds. Open http://localhost:4200 when it says it's ready.
Press Ctrl+C to stop.

    python run.py --reset-demo   wipes the database and rebuilds the demo data
                                 (use it before showing the app to a customer).
"""
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
VENV = BACKEND / ".venv"
IS_WIN = os.name == "nt"
PY = VENV / ("Scripts/python.exe" if IS_WIN else "bin/python")


def run(cmd, cwd, shell=False):
    print(f"\n> {' '.join(map(str, cmd)) if isinstance(cmd, list) else cmd}")
    subprocess.run(cmd, cwd=cwd, check=True, shell=shell)


def outdated(marker: Path, source: Path) -> bool:
    """True when `source` changed after the last install recorded by `marker`."""
    return not marker.exists() or source.stat().st_mtime > marker.stat().st_mtime


def reset_demo():
    db = BACKEND / "db.sqlite3"
    if db.exists():
        print("\nResetting the demo: deleting the old database (all data in it is lost).")
        db.unlink()


def setup_backend():
    if not PY.exists():
        run([sys.executable, "-m", "venv", str(VENV)], BACKEND)
    marker = VENV / ".installed"
    if outdated(marker, BACKEND / "requirements.txt"):
        run([str(PY), "-m", "pip", "install", "-q", "-r", "requirements.txt"], BACKEND)
        marker.touch()
    run([str(PY), "manage.py", "migrate", "-v", "0"], BACKEND)
    run([str(PY), "manage.py", "setup_demo"], BACKEND)


def setup_frontend():
    # Re-install after a `git pull` that added packages.
    if outdated(FRONTEND / "node_modules" / ".package-lock.json", FRONTEND / "package-lock.json"):
        run("npm install", FRONTEND, shell=True)


def main():
    if sys.version_info < (3, 12):
        sys.exit("Python 3.12 or newer is needed.")
    if "--reset-demo" in sys.argv:
        reset_demo()
    setup_backend()
    setup_frontend()

    procs = [
        subprocess.Popen([str(PY), "manage.py", "runserver", "127.0.0.1:8000"], cwd=BACKEND),
        subprocess.Popen("npm start -- --port 4200", cwd=FRONTEND, shell=True),
    ]
    print("\nStarting... open http://localhost:4200 once Angular says it's ready.")
    print("Logins: admin, manager, doctor, doctor2, reception, accountant, inventory (password demo1234)")
    try:
        while all(p.poll() is None for p in procs):
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        for p in procs:
            p.terminate()


if __name__ == "__main__":
    main()
