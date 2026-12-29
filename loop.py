#!/usr/bin/env python3
"""
Autonomous Timed Loop Runner ("Persistent Mode") for Three.js + Bionic Local API.
Uses ONLY Python 3.12 standard library (zero pip installs required).

Example usage:
  python loop.py --minutes 15
  python loop.py --hours 6
  python loop.py --hours 4 --base-url http://localhost:1235/v1
"""

import argparse
import base64
import datetime
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC_DIR = ROOT / "src"
SHOTS_DIR = ROOT / "shots"
HISTORY_DIR = SHOTS_DIR / "history"
LOGS_DIR = ROOT / "logs"

CURRENT_SHOT = SHOTS_DIR / "current.png"
CANDIDATE_SHOT = SHOTS_DIR / "candidate.png"
VERIFY_REPORT = SHOTS_DIR / "last_verify.json"

SPEC_FILE = ROOT / "SPEC.md"
PROGRESS_FILE = ROOT / "PROGRESS.md"

PROTECTED_FILES = {
    "loop.py",
    "preview.py",
    "verify.mjs",
    "spec.md",
    "progress.md",
    "package.json",
    "package-lock.json",
    "vite.config.js",
    ".gitignore",
    "readme.md",
}

STOP_REQUESTED = False


def handle_sigint(_signum, _frame):
    global STOP_REQUESTED
    if not STOP_REQUESTED:
        STOP_REQUESTED = True
        print("\n[STOP] Ctrl+C ricevuto: annullo il passo in corso e chiudo in modo pulito...", flush=True)
    else:
        print("\n[STOP] Interruzione immediata.", flush=True)
        os._exit(130)


signal.signal(signal.SIGINT, handle_sigint)


def log(msg: str):
    ts = datetime.datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def run_cmd(cmd: list[str], timeout: int = 120) -> tuple[int, str, str]:
    proc = subprocess.run(
        cmd,
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def ensure_git_repo():
    if not (ROOT / ".git").exists():
        log("Inizializzo repository Git locale per checkpoint e rollback sicuri...")
        run_cmd(["git", "init"])
        run_cmd(["git", "config", "user.name", "AetherLoop"])
        run_cmd(["git", "config", "user.email", "loop@local.dev"])
        run_cmd(["git", "add", "."])
        run_cmd(["git", "commit", "-m", "iter 000: initial steampunk spaceship baseline"])
    else:
        # Ensure at least one commit exists
        code, _, _ = run_cmd(["git", "rev-parse", "--verify", "HEAD"])
        if code != 0:
            run_cmd(["git", "add", "."])
            run_cmd(["git", "commit", "-m", "iter 000: initial steampunk spaceship baseline"])


def rollback_working_tree():
    """Reverts only tracked code files and removes untracked files in src/."""
    run_cmd(["git", "checkout", "--", "src", "index.html"])
    run_cmd(["git", "clean", "-fd", "src"])


def git_commit_iteration(iter_num: int, summary: str) -> str:
    run_cmd(["git", "add", "src", "index.html", "PROGRESS.md"])
    clean_msg = re.sub(r"[\r\n]+", " ", summary).strip()[:90]
    code, out, err = run_cmd(["git", "commit", "-m", f"iter {iter_num:03d}: {clean_msg}"])
    if code != 0:
        return f"(no-commit: {err or out})"
    _, sha, _ = run_cmd(["git", "rev-parse", "--short", "HEAD"])
    return sha


def git_push_origin() -> bool:
    """Pushes to origin if a remote is configured (non-fatal if offline)."""
    code, remotes, _ = run_cmd(["git", "remote"])
    if code != 0 or "origin" not in remotes.splitlines():
        return False
    try:
        pcode, _, err = run_cmd(["git", "push"], timeout=45)
        if pcode == 0:
            log("  [PUSH] Push automatico su GitHub completato (GitHub Pages in aggiornamento).")
            return True
        log(f"  [PUSH WARN] Push automatico non riuscito (verrà riprovato al prossimo KEEP): {err[:160]}")
        return False
    except Exception as e:
        log(f"  [PUSH WARN] Push automatico saltato: {e}")
        return False


def has_code_changes() -> bool:
    _, out, _ = run_cmd(["git", "status", "--porcelain", "src", "index.html"])
    return bool(out.strip())


def run_verify(out_file: Path) -> dict:
    rel = out_file.relative_to(ROOT).as_posix()
    code, stdout, stderr = run_cmd(["node", "verify.mjs", "--out", rel], timeout=150)
    if VERIFY_REPORT.exists():
        try:
            data = json.loads(VERIFY_REPORT.read_text(encoding="utf-8"))
            return data
        except Exception:
            pass
    return {
        "ok": code == 0,
        "errors": [stderr or stdout or f"verify.mjs exited with code {code}"],
        "metrics": None,
    }


def encode_image_data_url(img_path: Path) -> str:
    b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def http_json(url: str, payload: dict | None = None, timeout: int = 900) -> dict:
    """HTTP JSON call executed on a daemon thread so Ctrl+C interrupts within ~0.3s on Windows."""
    headers = {"Content-Type": "application/json", "Authorization": "Bearer local-bionic"}
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")

    box: dict = {"result": None, "error": None}

    def _worker():
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                box["result"] = json.loads(raw)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")
            box["error"] = RuntimeError(f"HTTP {e.code} da {url}: {body[:500]}")
        except urllib.error.URLError as e:
            box["error"] = RuntimeError(f"Impossibile connettersi a {url}: {e.reason}")
        except Exception as e:
            box["error"] = e

    t = threading.Thread(target=_worker, daemon=True)
    started = time.time()
    next_heartbeat = started + 60.0
    t.start()

    while t.is_alive():
        if STOP_REQUESTED:
            raise KeyboardInterrupt("Interrotto dall'utente con Ctrl+C")
        now = time.time()
        if payload is not None and now >= next_heartbeat:
            elapsed = int(now - started)
            log(f"    ... in attesa risposta Bionic ({elapsed}s / {timeout}s) [Ctrl+C per fermare]")
            next_heartbeat = now + 60.0
        t.join(timeout=0.3)

    if box["error"] is not None:
        raise box["error"]
    return box["result"]


def _is_chat_model(entry: dict) -> bool:
    """Returns True only for real LLM/VLM models (excludes DFlash drafters and embeddings)."""
    mid = (entry.get("id") or "").lower()
    arch = (entry.get("arch") or "").lower()
    mtype = (entry.get("type") or "").lower()
    if arch == "dflash" or mtype == "embeddings":
        return False
    if "dflash" in mid or "embed" in mid:
        return False
    return True


def _get_bionic_last_selected_model_id(valid_ids: set[str]) -> str | None:
    """Best-effort lookup of the user's last selected model in Bionic settings."""
    try:
        internal_dir = Path.home() / ".lmstudio" / "apps" / "bionic" / ".internal"
        settings_path = internal_dir / "settings.json"
        index_path = internal_dir / "model-index-cache.json"
        if not settings_path.exists() or not index_path.exists():
            return None
        settings = json.loads(settings_path.read_text(encoding="utf-8"))
        indexed_id = (
            (settings.get("sessions") or {})
            .get("lastSelectedModelSpecifier", {})
            .get("indexedModelIdentifier")
        )
        if not indexed_id:
            return None
        index_data = json.loads(index_path.read_text(encoding="utf-8"))
        for entry in index_data.get("models", []):
            if entry.get("indexedModelIdentifier") != indexed_id:
                continue
            default_id = entry.get("defaultIdentifier")
            if default_id and default_id in valid_ids:
                return default_id
            for aid in entry.get("autoIdentifiers") or []:
                if aid in valid_ids:
                    return aid
        return None
    except Exception:
        return None


def detect_model(base_url: str, requested_model: str) -> str:
    base = base_url.rstrip("/")
    api_v0_url = f"{base[:-3]}/api/v0/models" if base.endswith("/v1") else f"{base}/api/v0/models"

    # Prefer Bionic / LM Studio native endpoint so we can inspect arch, type, and loaded state.
    v0_data = None
    try:
        resp = http_json(api_v0_url, payload=None, timeout=15)
        if isinstance(resp, dict) and isinstance(resp.get("data"), list):
            v0_data = resp
    except Exception:
        v0_data = None

    if v0_data is not None:
        all_entries = [m for m in v0_data.get("data", []) if m.get("id")]
        by_id = {m["id"]: m for m in all_entries}
        chat_models = [m for m in all_entries if _is_chat_model(m)]
        loaded_models = [m for m in chat_models if m.get("state") == "loaded"]
        valid_ids = [m["id"] for m in chat_models]

        if requested_model:
            entry = by_id.get(requested_model)
            if entry is not None and not _is_chat_model(entry):
                raise RuntimeError(
                    f"Il modello '{requested_model}' è un drafter/embedding ({entry.get('arch') or entry.get('type')}), "
                    f"non un LLM/VLM utilizzabile. Modelli validi installati: {', '.join(valid_ids) or '(nessuno)'}"
                )
            if entry is not None and entry.get("state") != "loaded":
                log(
                    f"[INFO] Il modello '{requested_model}' non è ancora in VRAM: "
                    "Bionic lo caricherà on-demand (JIT) alla prima richiesta."
                )
            return requested_model

        if loaded_models:
            # Prefer a loaded VLM (supports vision) over a text-only LLM.
            for m in loaded_models:
                if (m.get("type") or "").lower() == "vlm":
                    return m["id"]
            return loaded_models[0]["id"]

        if chat_models:
            chosen = _get_bionic_last_selected_model_id(set(valid_ids))
            if not chosen:
                chosen = next(
                    (m["id"] for m in chat_models if (m.get("type") or "").lower() == "vlm"),
                    chat_models[0]["id"],
                )
            log(
                f"Nessun modello attualmente in VRAM -> seleziono '{chosen}' "
                "(caricamento JIT automatico su Bionic)."
            )
            return chosen

        raise RuntimeError(
            "Nessun modello LLM/VLM valido installato in Bionic! "
            "Scarica o importa un modello chat/vision in Bionic e riprova."
        )

    # Fallback for non-Bionic / generic OpenAI-compatible servers.
    url = f"{base}/models"
    data = http_json(url, payload=None, timeout=15)
    models = [
        m.get("id")
        for m in data.get("data", [])
        if m.get("id") and "embed" not in m["id"].lower() and "dflash" not in m["id"].lower()
    ]
    if not models:
        raise RuntimeError(
            "Nessun modello LLM/VLM trovato sul server! Assicurati che il modello sia caricato."
        )
    if requested_model:
        return requested_model
    for m in models:
        if "glimmer" in m.lower() or "muse" in m.lower():
            return m
    return models[0]


def resolve_safe_path(rel_path: str, write: bool = False) -> Path:
    norm = rel_path.replace("\\", "/").lstrip("/")
    target = (ROOT / norm).resolve()
    if not str(target).startswith(str(ROOT.resolve())):
        raise ValueError(f"Path outside project root is forbidden: {rel_path}")
    rel_lower = target.relative_to(ROOT).as_posix().lower()
    if write:
        if rel_lower in PROTECTED_FILES or rel_lower.startswith(("shots/", "logs/", ".git/", "node_modules/")):
            raise ValueError(f"Cannot modify protected file: {rel_path}. Only edit files in src/ or index.html.")
        if not (rel_lower.startswith("src/") or rel_lower == "index.html"):
            raise ValueError(f"Writes are restricted to src/ and index.html (got: {rel_path}).")
    return target


def list_project_files() -> list[str]:
    files = []
    if (ROOT / "index.html").exists():
        files.append("index.html")
    if SRC_DIR.exists():
        for p in sorted(SRC_DIR.rglob("*")):
            if p.is_file():
                files.append(p.relative_to(ROOT).as_posix())
    return files


def list_project_files_summary() -> list[str]:
    """Compact map (path, line count, exported symbols) so the model reads only what it needs."""
    summary = []
    for rel in list_project_files():
        p = ROOT / rel
        try:
            text = p.read_text(encoding="utf-8", errors="replace")
            n_lines = len(text.splitlines())
            exports = re.findall(r"export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)", text)
            exp_str = f" | exports: {', '.join(exports[:6])}" if exports else ""
            summary.append(f"{rel} ({n_lines} lines{exp_str})")
        except Exception:
            summary.append(rel)
    return summary


TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "List editable source files in the Three.js project (src/ and index.html).",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read a text file in the project with line numbers. Use start_line/end_line for large files.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Relative path, e.g. src/ship.js"},
                    "start_line": {"type": "integer", "description": "1-based start line (optional)"},
                    "end_line": {"type": "integer", "description": "1-based inclusive end line (optional)"},
                },
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "patch_file",
            "description": "Replace an exact substring in an existing file under src/ or index.html. Preferred for focused edits.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Relative path under src/ or index.html"},
                    "target": {"type": "string", "description": "Exact existing text to find (must match uniquely)"},
                    "replacement": {"type": "string", "description": "Replacement text"},
                },
                "required": ["path", "target", "replacement"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "write_file",
            "description": "Create or completely overwrite a file under src/ or index.html.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Relative path under src/ or index.html"},
                    "content": {"type": "string", "description": "Complete file contents"},
                },
                "required": ["path", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_verify",
            "description": "Build the project and render a fresh 2x2 verification screenshot in headless Chromium via Playwright. Returns build status, console/WebGL errors, drawCalls, triangles, and pixel health.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "finish_iteration",
            "description": "Call this ONLY after run_verify returned ok=true to conclude this iteration and submit the candidate for visual comparison.",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string", "description": "Concise 1-sentence summary of what was upgraded"},
                    "phase": {"type": "string", "description": "Current roadmap phase, e.g. 'Phase 2 — Steampunk Mechanical Details'"},
                },
                "required": ["summary", "phase"],
            },
        },
    },
]


def execute_tool(name: str, args: dict) -> tuple[str, dict | None]:
    """Executes a builder tool and returns (result_text, optional_verify_report)."""
    try:
        if name == "list_files":
            return json.dumps({"files": list_project_files()}, indent=2), None

        if name == "read_file":
            p = resolve_safe_path(args["path"], write=False)
            if not p.exists():
                return f"ERROR: File not found: {args['path']}", None
            lines = p.read_text(encoding="utf-8", errors="replace").splitlines()
            start = max(1, int(args.get("start_line") or 1))
            end = min(len(lines), int(args.get("end_line") or len(lines)))
            # Cap single read to 400 lines to protect 64k budget
            if end - start + 1 > 400:
                end = start + 399
            numbered = [f"{i}: {lines[i - 1]}" for i in range(start, end + 1)]
            header = f"File {args['path']} (lines {start}-{end} of {len(lines)}):"
            return header + "\n" + "\n".join(numbered), None

        if name == "patch_file":
            p = resolve_safe_path(args["path"], write=True)
            if not p.exists():
                return f"ERROR: File not found: {args['path']}", None
            text = p.read_text(encoding="utf-8")
            target = args["target"]
            count = text.count(target)
            if count == 0:
                return f"ERROR: target text not found in {args['path']}. Read the file first and match exact whitespace.", None
            if count > 1:
                return f"ERROR: target matched {count} times in {args['path']}. Include more surrounding context to make it unique.", None
            new_text = text.replace(target, args["replacement"], 1)
            p.write_text(new_text, encoding="utf-8")
            return f"OK: patched {args['path']} ({len(new_text.splitlines())} lines).", None

        if name == "write_file":
            p = resolve_safe_path(args["path"], write=True)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(args["content"], encoding="utf-8")
            return f"OK: wrote {args['path']} ({len(args['content'].splitlines())} lines).", None

        if name == "run_verify":
            rep = run_verify(CANDIDATE_SHOT)
            compact = {
                "ok": rep.get("ok"),
                "buildOk": rep.get("buildOk"),
                "errors": rep.get("errors", [])[:6],
                "warnings": rep.get("warnings", [])[:4],
                "metrics": rep.get("metrics"),
                "pixelStats": rep.get("pixelStats"),
            }
            return json.dumps(compact, indent=2), rep

        if name == "finish_iteration":
            return json.dumps({"status": "submitted", "summary": args.get("summary", ""), "phase": args.get("phase", "")}), None

        return f"ERROR: Unknown tool {name}", None
    except Exception as e:
        return f"ERROR: {e}", None


def parse_json_from_text(text: str) -> dict | None:
    if not text:
        return None
    # Strip markdown fences if present
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.IGNORECASE | re.MULTILINE)
    try:
        return json.loads(cleaned)
    except Exception:
        pass
    m = re.search(r"\{[\s\S]*\}", text)
    if m:
        try:
            return json.loads(m.group(0))
        except Exception:
            pass
    return None


def call_visual_judge(
    base_url: str,
    model: str,
    timeout: int,
    spec_text: str,
    summary: str,
    before_metrics: dict | None,
    after_metrics: dict | None,
) -> dict:
    """Fresh single-turn vision call comparing BEFORE vs AFTER 2x2 contact sheets."""
    prompt = f"""You are a strict 3D art director evaluating an automated Three.js upgrade.
Compare Image 1 (BEFORE) and Image 2 (AFTER) of the Steampunk Sci-Fi Spaceship.

Claimed upgrade: {summary}
Metrics BEFORE: {json.dumps(before_metrics)}
Metrics AFTER: {json.dumps(after_metrics)}

Project target (abbreviated):
{spec_text[:2200]}

Evaluate honestly:
1. Is AFTER visibly better than BEFORE (richer silhouette, better Steampunk details, materials, lighting, engines, or cosmic environment)?
2. Are there broken/floating parts, severe clipping, ugly flat shapes, missing ship parts, or blown-out bloom?

Return ONLY a valid JSON object (no markdown prose outside JSON):
{{
  "decision": "KEEP" or "ROLLBACK",
  "score_before": <number 1.0 to 10.0>,
  "score_after": <number 1.0 to 10.0>,
  "critique": "<2-3 concise sentences describing what improved and what still looks weak>",
  "next_priorities": ["<concrete next upgrade 1>", "<concrete next upgrade 2>"]
}}"""

    payload = {
        "model": model,
        "temperature": 1.0,
        "top_p": 0.95,
        "messages": [
            {
                "role": "system",
                "content": "You are a strict, honest 3D visual critic. Output valid JSON only.",
            },
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "IMAGE 1 — BEFORE:"},
                    {"type": "image_url", "image_url": {"url": encode_image_data_url(CURRENT_SHOT)}},
                    {"type": "text", "text": "IMAGE 2 — AFTER:"},
                    {"type": "image_url", "image_url": {"url": encode_image_data_url(CANDIDATE_SHOT)}},
                    {"type": "text", "text": prompt},
                ],
            },
        ],
    }

    resp = http_json(f"{base_url.rstrip('/')}/chat/completions", payload=payload, timeout=timeout)
    msg = resp["choices"][0]["message"]
    content = msg.get("content") or ""
    parsed = parse_json_from_text(content)
    if not parsed or parsed.get("decision") not in ("KEEP", "ROLLBACK"):
        m_dec = re.search(r'"decision"\s*:\s*"(KEEP|ROLLBACK)"', content)
        m_sb = re.search(r'"score_before"\s*:\s*([0-9]+(?:\.[0-9]+)?)', content)
        m_sa = re.search(r'"score_after"\s*:\s*([0-9]+(?:\.[0-9]+)?)', content)
        return {
            "decision": m_dec.group(1) if m_dec else "KEEP",
            "score_before": float(m_sb.group(1)) if m_sb else None,
            "score_after": float(m_sa.group(1)) if m_sa else None,
            "critique": f"Judge output partial/non-JSON: {content[:240]}",
            "next_priorities": [],
        }
    return parsed


def update_progress_md(
    iter_num: int,
    phase: str,
    decision: str,
    summary: str,
    judge: dict | None,
    reason: str = "",
):
    """Maintains a compact PROGRESS.md so context stays lean over dozens of iterations."""
    existing = PROGRESS_FILE.read_text(encoding="utf-8") if PROGRESS_FILE.exists() else ""

    # Parse existing milestones and failures
    milestones = []
    failures = []
    section = None
    for line in existing.splitlines():
        if line.startswith("## Completed Milestones"):
            section = "milestones"
            continue
        elif line.startswith("## Failed / Rejected"):
            section = "failures"
            continue
        elif line.startswith("## "):
            section = None
            continue
        if section == "milestones" and line.strip().startswith("- "):
            milestones.append(line.strip())
        elif section == "failures" and line.strip().startswith("- ") and "(None yet)" not in line:
            failures.append(line.strip())

    score_str = "N/A"
    critique = reason
    next_prios = []
    if judge:
        sb = judge.get("score_before")
        sa = judge.get("score_after")
        if sb is not None and sa is not None:
            score_str = f"{sb} -> {sa}/10"
        critique = judge.get("critique") or reason
        next_prios = judge.get("next_priorities") or []

    if decision == "KEEP":
        milestones.append(f"- Iter {iter_num:03d} [{score_str}]: {summary}")
    else:
        failures.append(f"- Iter {iter_num:03d} (REJECTED): {summary} — {critique[:180]}")

    # Trim history to keep PROGRESS.md super lean for 64k context
    milestones = milestones[-12:]
    failures = failures[-8:]

    if not next_prios:
        next_prios = [
            "Inspect the 2x2 screenshot closely and address the weakest visual area according to SPEC.md.",
            "Enhance geometry silhouette, steampunk mechanical details, procedural PBR textures, lighting, or VFX.",
        ]

    lines = [
        "# Progress Log — HMS Aetheris (Steampunk Spaceship)",
        "",
        "## Current State",
        f"- **Current Phase:** {phase}",
        f"- **Last Iteration:** {iter_num} ({decision})",
        f"- **Last Visual Score:** {score_str}",
        "",
        "## Completed Milestones (Latest 12)",
        *(milestones or ["- Iter 000: Initial baseline"]),
        "",
        "## Latest Visual Critique & Next Priorities",
        f"- **Critique:** {critique}",
        *[f"{idx + 1}. {p}" for idx, p in enumerate(next_prios[:3])],
        "",
        "## Failed / Rejected Attempts (Do Not Repeat)",
        *(failures or ["- (None yet)"]),
        "",
    ]
    PROGRESS_FILE.write_text("\n".join(lines), encoding="utf-8")


def run_single_iteration(
    iter_num: int,
    base_url: str,
    model: str,
    max_steps: int,
    max_ctx_tokens: int,
    timeout: int,
    use_judge: bool,
    auto_push: bool,
    baseline_metrics: dict | None,
) -> tuple[bool, dict | None]:
    """Runs one fresh-context iteration. Returns (kept, latest_metrics)."""
    spec_text = SPEC_FILE.read_text(encoding="utf-8")
    progress_text = PROGRESS_FILE.read_text(encoding="utf-8")
    file_map = list_project_files_summary()

    system_prompt = (
        "You are an expert Three.js 3D artist, graphics programmer, and shader engineer working "
        "autonomously in a multi-hour loop to craft a breathtaking Steampunk Sci-Fi Spaceship.\n"
        "Rules:\n"
        "- Make ONE focused, high-impact visual or technical upgrade per iteration.\n"
        "- STAY FAST & LEAN: read ONLY the 1-2 files you actually need (use start_line/end_line on files > 250 lines). NEVER read 5+ unrelated files!\n"
        "- For big new ship expansions or features, create a clean new module under src/ (< 300 lines) and wire it into src/scene.js or src/ship.js with a small patch_file instead of rewriting giant existing files.\n"
        "- NEVER use external URLs/CDNs/image links. Everything must be 100% procedural.\n"
        "- NEVER break window.__VERIFY__ in src/main.js.\n"
        "- Avoid GLSL NaNs: always use pow(max(x, 1e-4), y) and guard length() before normalize().\n"
        "- After editing, ALWAYS call run_verify. If errors occur, fix them cleanly and re-run run_verify.\n"
        "- Once run_verify returns ok=true, call finish_iteration immediately with a clear summary.\n"
        "- Keep responses concise and action-oriented."
    )

    user_intro = (
        f"=== ITERATION {iter_num:03d} ===\n"
        f"Project files map:\n" + "\n".join(f"  - {line}" for line in file_map) + "\n\n"
        f"Current render metrics: {json.dumps(baseline_metrics)}\n\n"
        f"--- SPEC.md ---\n{spec_text}\n\n"
        f"--- PROGRESS.md ---\n{progress_text}\n\n"
        "Attached is the current 2x2 render (1. Hero 3/4, 2. Stern/Engines, 3. Detail Close-Up, 4. Top Overview).\n"
        "Study the image carefully, pick ONE high-impact improvement, read only the 1-2 files needed, implement it, verify with run_verify, and call finish_iteration."
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user",
            "content": [
                {"type": "text", "text": user_intro},
                {"type": "image_url", "image_url": {"url": encode_image_data_url(CURRENT_SHOT)}},
            ],
        },
    ]

    last_verify = None
    finished = False
    summary = f"Iteration {iter_num} upgrade"
    phase = "Phase 1 — Hero Silhouette & Primary Architecture"

    for step in range(1, max_steps + 1):
        if STOP_REQUESTED:
            log("Interruzione richiesta: annullo modifiche parziali dell'iterazione.")
            rollback_working_tree()
            return False, baseline_metrics

        payload = {
            "model": model,
            "temperature": 1.0,
            "top_p": 0.95,
            "messages": messages,
            "tools": TOOLS_SCHEMA,
            "tool_choice": "auto",
        }

        resp = http_json(f"{base_url.rstrip('/')}/chat/completions", payload=payload, timeout=timeout)
        usage = resp.get("usage") or {}
        prompt_tok = usage.get("prompt_tokens", 0)
        comp_tok = usage.get("completion_tokens", 0)
        total_tok = usage.get("total_tokens", 0)
        msg = resp["choices"][0]["message"]

        # Append assistant message verbatim for tool-call continuity
        assistant_entry = {"role": "assistant", "content": msg.get("content") or ""}
        if msg.get("tool_calls"):
            assistant_entry["tool_calls"] = msg["tool_calls"]
        messages.append(assistant_entry)

        tool_calls = msg.get("tool_calls") or []
        log(
            f"  Step {step}/{max_steps} | tok={total_tok} (in={prompt_tok}, out={comp_tok}) | "
            f"tools={[tc['function']['name'] for tc in tool_calls]}"
        )

        if not tool_calls:
            # Model replied with text only; nudge if verify hasn't succeeded yet
            if last_verify and last_verify.get("ok") and has_code_changes():
                finished = True
                if msg.get("content"):
                    summary = msg["content"].strip().splitlines()[0][:120]
                break
            messages.append({
                "role": "user",
                "content": "Please use the provided tools to make your code edit, run_verify, and call finish_iteration.",
            })
            continue

        for tc in tool_calls:
            fn_name = tc["function"]["name"]
            raw_args = tc["function"].get("arguments") or "{}"
            try:
                fn_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
            except Exception:
                fn_args = {}

            result_text, verify_rep = execute_tool(fn_name, fn_args)
            if verify_rep is not None:
                last_verify = verify_rep
                log(
                    f"    -> verify ok={verify_rep.get('ok')} "
                    f"draws={((verify_rep.get('metrics') or {}).get('drawCalls'))} "
                    f"tris={((verify_rep.get('metrics') or {}).get('triangles'))} "
                    f"errors={len(verify_rep.get('errors') or [])}"
                )

            messages.append({
                "role": "tool",
                "tool_call_id": tc.get("id", f"call_{step}_{fn_name}"),
                "content": result_text,
            })

            if fn_name == "finish_iteration":
                summary = fn_args.get("summary") or summary
                phase = fn_args.get("phase") or phase
                finished = True

        if finished:
            break

        # Guardrail well below 64k so Bionic never hits Truncate Middle
        if total_tok and total_tok > max_ctx_tokens:
            log(f"  [CTX GUARD] Contesto a {total_tok} token (> {max_ctx_tokens}): chiudo e verifico stato attuale.")
            break

    # Save debug transcript (without huge base64 strings)
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    safe_log = []
    for m in messages:
        if isinstance(m.get("content"), list):
            safe_log.append({"role": m["role"], "content": "[multimodal user prompt + current.png]"})
        else:
            safe_log.append(m)
    (LOGS_DIR / f"iter_{iter_num:03d}.json").write_text(json.dumps(safe_log, indent=2), encoding="utf-8")

    # Must have actual code changes
    if not has_code_changes():
        log("  Nessuna modifica al codice in questo giro -> skip.")
        update_progress_md(iter_num, phase, "ROLLBACK", summary, None, "No code changes were made.")
        return False, baseline_metrics

    # Always run final verification if not already verified cleanly on latest edits
    if not last_verify or not last_verify.get("ok"):
        log("  Eseguo verifica finale obbligatoria...")
        last_verify = run_verify(CANDIDATE_SHOT)

    if not last_verify.get("ok"):
        err_msg = "; ".join(last_verify.get("errors") or ["Verification failed"])
        log(f"  [ROLLBACK] Verifica fallita: {err_msg[:200]}")
        rollback_working_tree()
        update_progress_md(iter_num, phase, "ROLLBACK", summary, None, err_msg)
        return False, baseline_metrics

    # Visual judge (BEFORE vs AFTER)
    judge = None
    decision = "KEEP"
    if use_judge and CURRENT_SHOT.exists() and CANDIDATE_SHOT.exists():
        log("  Chiamo il Giudice Visivo (PRIMA vs DOPO)...")
        judge = call_visual_judge(
            base_url=base_url,
            model=model,
            timeout=timeout,
            spec_text=spec_text,
            summary=summary,
            before_metrics=baseline_metrics,
            after_metrics=last_verify.get("metrics"),
        )
        decision = judge.get("decision", "KEEP")
        log(
            f"  [JUDGE] {decision} | score: {judge.get('score_before')} -> {judge.get('score_after')} | "
            f"{(judge.get('critique') or '')[:160]}"
        )

    if decision == "KEEP":
        HISTORY_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(CANDIDATE_SHOT, CURRENT_SHOT)
        shutil.copy2(CANDIDATE_SHOT, HISTORY_DIR / f"iter_{iter_num:03d}.png")
        update_progress_md(iter_num, phase, "KEEP", summary, judge)
        sha = git_commit_iteration(iter_num, summary)
        log(f"  [KEEP] Commit {sha} salvato (incluso PROGRESS.md) + screenshot in shots/history/iter_{iter_num:03d}.png")
        if auto_push:
            git_push_origin()
        return True, last_verify.get("metrics")
    else:
        log("  [ROLLBACK] Scartato dal Giudice Visivo -> torno alla versione precedente.")
        rollback_working_tree()
        update_progress_md(iter_num, phase, "ROLLBACK", summary, judge)
        return False, baseline_metrics


def main():
    parser = argparse.ArgumentParser(description="Autonomous Timed Three.js Loop for Bionic Local API")
    parser.add_argument("--hours", type=float, default=4.0, help="Total duration in hours (default: 4.0)")
    parser.add_argument("--minutes", type=float, default=0.0, help="Duration in minutes (overrides --hours if > 0)")
    parser.add_argument("--max-iters", type=int, default=0, help="Optional max iterations (0 = timer only)")
    parser.add_argument("--base-url", type=str, default="http://localhost:1235/v1", help="Bionic OpenAI-compatible base URL")
    parser.add_argument("--model", type=str, default="", help="Model ID (auto-detected if empty)")
    parser.add_argument("--max-steps", type=int, default=12, help="Max tool steps per iteration (default: 12)")
    parser.add_argument("--max-ctx-tokens", type=int, default=42000, help="Soft context cap below 64k (default: 42000)")
    parser.add_argument("--timeout", type=int, default=900, help="HTTP timeout per call in seconds (default: 900 = 15 min)")
    parser.add_argument("--no-judge", action="store_true", help="Disable BEFORE/AFTER visual judge")
    parser.add_argument("--no-push", action="store_true", help="Disable automatic git push after each KEEP")
    args = parser.parse_args()

    duration_sec = args.minutes * 60.0 if args.minutes > 0 else args.hours * 3600.0
    deadline = time.time() + duration_sec

    SHOTS_DIR.mkdir(parents=True, exist_ok=True)
    HISTORY_DIR.mkdir(parents=True, exist_ok=True)
    LOGS_DIR.mkdir(parents=True, exist_ok=True)

    ensure_git_repo()

    log(f"Connessione a Bionic API su {args.base_url} ...")
    try:
        model = detect_model(args.base_url, args.model)
    except Exception as e:
        log(f"ERRORE: {e}")
        if "Impossibile connettersi" in str(e):
            log("-> Apri Bionic > Impostazioni > Modelli locali > API dei modelli locali e attiva 'Server API locale'!")
        sys.exit(1)

    log(f"Modello rilevato: {model}")
    log(
        f"Durata impostata: {duration_sec / 60:.1f} minuti | "
        f"Giudice visivo: {'ON' if not args.no_judge else 'OFF'} | "
        f"Auto-push GitHub: {'ON' if not args.no_push else 'OFF'}"
    )

    # Baseline verification
    log("Eseguo verifica baseline iniziale (shots/current.png)...")
    base_rep = run_verify(CURRENT_SHOT)
    if not base_rep.get("ok"):
        log(f"ERRORE baseline non valida: {base_rep.get('errors')}")
        sys.exit(1)
    if not (HISTORY_DIR / "iter_000_baseline.png").exists():
        shutil.copy2(CURRENT_SHOT, HISTORY_DIR / "iter_000_baseline.png")
    baseline_metrics = base_rep.get("metrics")
    log(f"Baseline OK! Metrics: {baseline_metrics}")

    # Resume iteration counter from existing history shots
    existing_iters = [
        int(m.group(1))
        for p in HISTORY_DIR.glob("iter_*.png")
        for m in [re.match(r"iter_(\d+)", p.name)]
        if m
    ]
    iter_num = (max(existing_iters) if existing_iters else 0) + 1

    kept_count = 0
    total_count = 0

    while not STOP_REQUESTED and time.time() < deadline:
        if args.max_iters > 0 and total_count >= args.max_iters:
            log(f"Raggiunto limite --max-iters={args.max_iters}.")
            break

        remaining_min = max(0.0, (deadline - time.time()) / 60.0)
        log("=" * 64)
        log(f"AVVIO ITERAZIONE {iter_num:03d} | Tempo rimasto: {remaining_min:.1f} min | Accettate finora: {kept_count}/{total_count}")
        log("=" * 64)

        try:
            kept, baseline_metrics = run_single_iteration(
                iter_num=iter_num,
                base_url=args.base_url,
                model=model,
                max_steps=args.max_steps,
                max_ctx_tokens=args.max_ctx_tokens,
                timeout=args.timeout,
                use_judge=not args.no_judge,
                auto_push=not args.no_push,
                baseline_metrics=baseline_metrics,
            )
            total_count += 1
            if kept:
                kept_count += 1
        except KeyboardInterrupt:
            log("  [STOP] Interruzione pulita -> ripristino file dell'iterazione in corso.")
            rollback_working_tree()
            break
        except Exception as e:
            log(f"  [ERRORE ITERAZIONE] {e}")
            rollback_working_tree()
            total_count += 1
            if "No models loaded" in str(e):
                log("Bionic ha rifiutato la richiesta con 'No models loaded': verifica che il caricamento JIT sia attivo o carica il modello manualmente in Bionic.")
                break
            time.sleep(5)

        iter_num += 1
        if not STOP_REQUESTED and time.time() < deadline:
            time.sleep(2)

    log("=" * 64)
    log(f"SESSIONE COMPLETATA! Iterazioni accettate: {kept_count}/{total_count}")
    log(f"Cronologia screenshot: {HISTORY_DIR}")
    log("Per aprire l'astronave nel browser: npm.cmd run dev")
    log("=" * 64)


if __name__ == "__main__":
    main()
