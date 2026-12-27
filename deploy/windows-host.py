"""Supervise Campus Hub on Windows, with an optional Cloudflare Quick Tunnel."""

import argparse
import ctypes
import json
import os
import re
import socket
import subprocess
import time
from contextlib import contextmanager
from ctypes import wintypes
from pathlib import Path
from urllib.request import urlopen


class BasicLimits(ctypes.Structure):
    _fields_ = [
        ("per_process_time", ctypes.c_int64),
        ("per_job_time", ctypes.c_int64),
        ("flags", wintypes.DWORD),
        ("minimum_working_set", ctypes.c_size_t),
        ("maximum_working_set", ctypes.c_size_t),
        ("active_process_limit", wintypes.DWORD),
        ("affinity", ctypes.c_size_t),
        ("priority_class", wintypes.DWORD),
        ("scheduling_class", wintypes.DWORD),
    ]


class ExtendedLimits(ctypes.Structure):
    _fields_ = [
        ("basic", BasicLimits),
        ("io_counters", ctypes.c_uint64 * 6),
        ("process_memory_limit", ctypes.c_size_t),
        ("job_memory_limit", ctypes.c_size_t),
        ("peak_process_memory", ctypes.c_size_t),
        ("peak_job_memory", ctypes.c_size_t),
    ]


@contextmanager
def managed_children():
    """Closing the supervisor's Job handle stops its process tree, even after a crash."""
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    kernel.CreateJobObjectW.restype = wintypes.HANDLE
    kernel.SetInformationJobObject.argtypes = [
        wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD,
    ]
    kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    kernel.OpenProcess.restype = wintypes.HANDLE
    kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]

    handle = kernel.CreateJobObjectW(None, None)
    if not handle:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not kernel.SetInformationJobObject(handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            raise ctypes.WinError(ctypes.get_last_error())

        def start(command, *, cwd, log, env=None):
            with log.open("ab") as output:
                process = subprocess.Popen(
                    command, cwd=cwd, stdin=subprocess.DEVNULL, stdout=output,
                    stderr=subprocess.STDOUT, env=env, creationflags=subprocess.CREATE_NO_WINDOW,
                )
            child = kernel.OpenProcess(0x0101, False, process.pid)  # SET_QUOTA | TERMINATE
            try:
                if not child or not kernel.AssignProcessToJobObject(handle, child):
                    raise ctypes.WinError(ctypes.get_last_error())
            except OSError:
                process.kill()
                process.wait()
                raise
            finally:
                if child:
                    kernel.CloseHandle(child)
            return process

        yield start
    finally:
        kernel.CloseHandle(handle)


def wait_for_origin(process, log):
    pattern = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com(?=[\s|/]|$)")
    deadline = time.monotonic() + 90
    tail = ""
    with log.open(encoding="utf-8", errors="replace") as output:
        while time.monotonic() < deadline and process.poll() is None:
            tail += output.read()
            match = pattern.search(tail)
            if match:
                return match.group()
            tail = tail[-256:]
            time.sleep(0.5)
    raise RuntimeError("Cloudflare did not return a Quick Tunnel address; check the private log")


def health_ok(origin, sha):
    try:
        with urlopen(f"{origin}/api/health", timeout=5) as response:
            if json.load(response).get("status") != "ok":
                return False
        with urlopen(f"{origin}/api/version", timeout=5) as response:
            return json.load(response) == {"mode": "production", "sourceSha": sha}
    except (AttributeError, OSError, ValueError):
        return False


def wait_until_ready(process, origin, sha, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline and process.poll() is None:
        if health_ok(origin, sha):
            return
        time.sleep(1)
    raise RuntimeError("Campus Hub failed health or source verification; check the private log")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, required=True)
    parser.add_argument("--node", type=Path, required=True)
    parser.add_argument("--source-sha", required=True)
    parser.add_argument("--run-directory", type=Path, required=True)
    parser.add_argument("--port", type=int, default=3212)
    parser.add_argument("--cloudflared", type=Path)
    args = parser.parse_args()

    if os.name != "nt":
        parser.error("Use this supervisor on Windows only")
    if not re.fullmatch(r"[0-9a-f]{40}", args.source_sha):
        parser.error("--source-sha requires the full Git SHA")
    if args.cloudflared and args.port != 3212:
        parser.error("The public Campus Hub tunnel must point to port 3212")
    repo = Path(__file__).resolve().parents[1]
    database = args.database.resolve(strict=True)
    run_directory = args.run_directory.resolve()
    if database.is_relative_to(repo) or run_directory.is_relative_to(repo):
        parser.error("Keep the persistent database and runtime logs outside the source checkout")
    node = args.node.resolve(strict=True)
    if not database.is_file() or not (repo / ".next" / "BUILD_ID").is_file():
        parser.error("A verified SQLite file and a completed Next.js build are required")

    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        listener.bind(("127.0.0.1", args.port))
    local_origin = f"http://127.0.0.1:{args.port}"
    run_directory.mkdir(parents=True, exist_ok=True)
    run_stamp = f"{time.time_ns()}-{os.getpid()}"
    endpoint = run_directory / "origin.json"
    endpoint.unlink(missing_ok=True)

    with managed_children() as start:
        tunnel = None
        origin = local_origin
        if args.cloudflared:
            cloudflared = args.cloudflared.resolve(strict=True)
            log = run_directory / f"tunnel-{run_stamp}.log"
            tunnel = start(
                [cloudflared, "tunnel", "--no-autoupdate", "--protocol", "http2", "--url", local_origin],
                cwd=run_directory, log=log,
            )
            origin = wait_for_origin(tunnel, log)
        env = {
            **os.environ,
            "NODE_ENV": "production",
            "APP_ENV": "private",
            "DEMO_AUTH": "false",
            "APP_ORIGIN": origin,
            "APP_VERSION": args.source_sha,
            "DATABASE_URL": f"file:{database.as_posix()}",
            "NEXT_TELEMETRY_DISABLED": "1",
        }
        command = [node, repo / "node_modules/next/dist/bin/next", "start",
                   "--hostname", "127.0.0.1", "--port", str(args.port)]
        with (run_directory / f"supervisor-{run_stamp}.log").open("a", encoding="utf-8") as log:
            try:
                for attempt in range(4):
                    app = start(command, cwd=repo, log=run_directory / f"site-{run_stamp}.log", env=env)
                    wait_until_ready(app, local_origin, args.source_sha, 30)
                    if tunnel is not None:
                        wait_until_ready(tunnel, origin, args.source_sha, 45)
                    pending = run_directory / f"origin-{run_stamp}.tmp"
                    pending.write_text(json.dumps({"origin": origin, "sha": args.source_sha}), encoding="utf-8")
                    pending.replace(endpoint)
                    print(f"Verified Campus Hub origin: {origin}", file=log, flush=True)
                    next_check = time.monotonic() + 30
                    failures = 0
                    while app.poll() is None:
                        if tunnel is not None and tunnel.poll() is not None:
                            raise RuntimeError("Quick Tunnel ended; restart to acquire a new origin")
                        if time.monotonic() >= next_check:
                            failures = 0 if health_ok(origin, args.source_sha) else failures + 1
                            if failures == 3:
                                raise RuntimeError("Campus Hub failed three consecutive health checks")
                            next_check = time.monotonic() + 30
                        time.sleep(1)
                    endpoint.unlink(missing_ok=True)
                    print(f"Campus Hub process ended; restart attempt {attempt + 1}", file=log, flush=True)
                    time.sleep(2)
                raise RuntimeError("Campus Hub restart budget exhausted")
            finally:
                endpoint.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
