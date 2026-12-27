#!/usr/bin/env python3
"""Watch this prototype directory and auto commit + push to GitHub on changes."""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

REPO_DIR = Path(__file__).resolve().parent.parent
DEPLOY_DIR = REPO_DIR / "deploy"
PID_FILE = DEPLOY_DIR / "auto-sync.pid"
LOG_FILE = DEPLOY_DIR / "auto-sync.log"

POLL_INTERVAL = 2.0      # seconds between lightweight scans
DEBOUNCE_SECONDS = 5.0   # wait after last change before pushing

IGNORE_DIRS = {".git", "node_modules", ".cache", "__pycache__"}
IGNORE_FILES = {".DS_Store", "auto-sync.pid", "auto-sync.log", ".public-tunnel.url"}
IGNORE_SUFFIXES = (".log", ".pid", ".swp", ".tmp")


def log(msg: str) -> None:
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    try:
        with LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        pass


def notify(title: str, message: str) -> None:
    try:
        script = f'display notification "{message}" with title "{title}"'
        subprocess.run(["osascript", "-e", script], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        pass


def run_git_in(repo_dir: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["git", *args],
        cwd=str(repo_dir),
        capture_output=True,
        text=True,
    )


def run_git(*args: str) -> subprocess.CompletedProcess:
    return run_git_in(REPO_DIR, *args)


def snapshot_tree() -> dict[str, tuple[int, int]]:
    snap: dict[str, tuple[int, int]] = {}
    for root, dirs, files in os.walk(REPO_DIR):
        dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
        for name in files:
            if name in IGNORE_FILES or name.endswith(IGNORE_SUFFIXES):
                continue
            full = os.path.join(root, name)
            try:
                st = os.stat(full)
                snap[full] = (st.st_mtime_ns, st.st_size)
            except OSError:
                continue
    return snap


def has_unpushed_commits() -> bool:
    res = run_git("rev-list", "--count", "@{u}..HEAD")
    return res.returncode == 0 and int((res.stdout or "0").strip() or "0") > 0


def push_with_retry(project_label: str, desc: str, retries: int = 3) -> bool:
    last_err = ""
    for attempt in range(1, retries + 1):
        push_res = run_git("push", "origin", "main")
        if push_res.returncode == 0:
            log(f"Successfully pushed ({desc}) to origin/main")
            notify(f"{project_label} 已同步", f"已自动推送 {desc}，约 1 分钟后线上更新")
            return True
        last_err = push_res.stderr.strip() or push_res.stdout.strip()
        log(f"git push attempt {attempt}/{retries} failed: {last_err}")
        if attempt < retries:
            time.sleep(5)
    notify(f"{project_label} 同步失败", "git push 重试失败，请查看 deploy/auto-sync.log")
    return False


def sync_downstream(downstream_dir: Path) -> bool:
    if not downstream_dir.exists() or not (downstream_dir / ".git").exists():
        log(f"Downstream repo not found, skipping: {downstream_dir}")
        return False

    log(f"Syncing downstream repo: {downstream_dir.name} ...")
    # Save any pending uncommitted local edits in downstream so merge is clean
    st = run_git_in(downstream_dir, "status", "--porcelain")
    if st.returncode == 0 and any(line.strip() for line in st.stdout.splitlines()):
        run_git_in(downstream_dir, "add", "-A")
        diff_res = run_git_in(downstream_dir, "diff", "--cached", "--quiet")
        if diff_res.returncode != 0:
            ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            run_git_in(downstream_dir, "commit", "-m", f"auto: save local changes before baseline sync {ts}")

    fetch_res = run_git_in(downstream_dir, "fetch", "baseline")
    if fetch_res.returncode != 0:
        log(f"Downstream git fetch failed: {fetch_res.stderr.strip()}")
        return False

    merge_res = run_git_in(downstream_dir, "merge", "baseline/main", "--no-edit")
    if merge_res.returncode != 0:
        log(f"Downstream merge conflict, aborting: {merge_res.stderr.strip() or merge_res.stdout.strip()}")
        run_git_in(downstream_dir, "merge", "--abort")
        notify(f"{downstream_dir.name} 同步冲突", "从 ui优化统一版 合并时发生冲突，已自动取消合并，请手动处理")
        return False

    # Push downstream to its own origin/main
    for attempt in range(1, 4):
        push_res = run_git_in(downstream_dir, "push", "origin", "main")
        if push_res.returncode == 0:
            log(f"Successfully synced & pushed downstream ({downstream_dir.name}) to origin/main")
            notify(f"{downstream_dir.name} 已联动同步", "已自动合并基线更新并推送到 GitHub")
            return True
        log(f"Downstream push attempt {attempt}/3 failed: {push_res.stderr.strip() or push_res.stdout.strip()}")
        if attempt < 3:
            time.sleep(5)
    notify(f"{downstream_dir.name} 推送失败", "已合并基线更新，但推送 GitHub 失败")
    return False


def sync_now(project_label: str, downstream_dirs: list[Path] | None = None) -> bool:
    status = run_git("status", "--porcelain")
    if status.returncode != 0:
        log(f"git status failed: {status.stderr.strip()}")
        return False
    changed = [line for line in status.stdout.splitlines() if line.strip()]
    pushed = False
    if changed:
        log(f"Detected {len(changed)} changed item(s), committing and pushing...")
        add_res = run_git("add", "-A")
        if add_res.returncode != 0:
            log(f"git add failed: {add_res.stderr.strip()}")
            return False

        diff_res = run_git("diff", "--cached", "--quiet")
        if diff_res.returncode != 0:
            ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            commit_res = run_git("commit", "-m", f"auto: sync prototype {ts}")
            if commit_res.returncode != 0:
                log(f"git commit failed: {commit_res.stderr.strip()}")
                return False
        pushed = push_with_retry(project_label, f"{len(changed)} 项变更")
        if not pushed:
            return False
    elif has_unpushed_commits():
        log("Found unpushed local commit(s), retrying push...")
        pushed = push_with_retry(project_label, "未推送提交")
        if not pushed:
            return False

    if pushed and downstream_dirs:
        for d in downstream_dirs:
            sync_downstream(d)
    return True


def main() -> None:
    args = sys.argv[1:]
    once = False
    downstream_dirs: list[Path] = []
    positional: list[str] = []
    i = 0
    while i < len(args):
        if args[i] == "--once":
            once = True
            i += 1
        elif args[i] == "--downstream" and i + 1 < len(args):
            downstream_dirs.append(Path(args[i + 1]).resolve())
            i += 2
        else:
            positional.append(args[i])
            i += 1

    project_label = positional[0] if positional else REPO_DIR.name

    if once:
        ok = sync_now(project_label, downstream_dirs)
        sys.exit(0 if ok else 1)

    DEPLOY_DIR.mkdir(parents=True, exist_ok=True)
    PID_FILE.write_text(str(os.getpid()), encoding="utf-8")

    def cleanup(_signum: int, _frame: object) -> None:
        log("Auto-sync watcher stopped.")
        try:
            if PID_FILE.exists() and PID_FILE.read_text(encoding="utf-8").strip() == str(os.getpid()):
                PID_FILE.unlink()
        except OSError:
            pass
        sys.exit(0)

    signal.signal(signal.SIGTERM, cleanup)
    signal.signal(signal.SIGINT, cleanup)

    log(f"Auto-sync watcher started for {project_label} ({REPO_DIR})")
    if downstream_dirs:
        log("Downstream sync targets: " + ", ".join(str(d) for d in downstream_dirs))
    sync_now(project_label, downstream_dirs)

    prev = snapshot_tree()
    dirty_since: float | None = None

    while True:
        time.sleep(POLL_INTERVAL)
        curr = snapshot_tree()
        if curr != prev:
            prev = curr
            dirty_since = time.monotonic()
        elif dirty_since is not None and (time.monotonic() - dirty_since) >= DEBOUNCE_SECONDS:
            dirty_since = None
            sync_now(project_label, downstream_dirs)
            prev = snapshot_tree()


if __name__ == "__main__":
    main()
