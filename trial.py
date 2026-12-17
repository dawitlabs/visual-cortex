"""Run from project root. Only synthetic fixtures go to the model."""

import argparse, json, random, time, tempfile, subprocess, shutil, statistics
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("agent", choices=["codex", "claude", "selftest"])
p.add_argument("--model")
p.add_argument("--seed", type=int, default=17)
p.add_argument("--limit", type=int, default=None)
a = p.parse_args()
if a.limit is None:
    a.limit = 1500 if a.agent == "selftest" else 1
if not 1 <= a.limit <= 1500:
    p.error("limit must be 1 to 1500")
if a.agent != "selftest" and not a.model:
    p.error("pin --model")
rows = json.loads(Path("key.json").read_text())
modes = ["final", "sequence", "augmented"]
jobs = [(m, r) for m in modes for r in rows]
random.Random(a.seed).shuffle(jobs)
out = Path(f"{a.agent}-{a.seed}.jsonl")
if a.agent != "selftest" and out.exists():
    p.error("choose an unused seed")


def run(d, imgs, prompt):
    if a.agent == "codex":
        cmd = [
            "codex",
            "exec",
            "--skip-git-repo-check",
            "--ephemeral",
            "-s",
            "read-only",
            "--json",
            "-m",
            a.model,
        ]
        for f in imgs:
            cmd += ["-i", str(f)]
        cmd += ["--", prompt]
    else:
        cmd = [
            "claude",
            "-p",
            "--model",
            a.model,
            "--no-session-persistence",
            "--output-format",
            "json",
            "--tools",
            "Read",
            "--allowedTools",
            "Read",
            "--",
            prompt
            + " Read only these PNGs in order: "
            + ", ".join(f.name for f in imgs),
        ]
    res = subprocess.run(
        cmd,
        cwd=d,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=120,
        check=True,
    )
    if a.agent == "codex":
        events = [json.loads(l) for l in res.stdout.splitlines() if l.strip()]
        items = [e["item"] for e in events if e["type"] == "item.completed"]
        if any(
            i["type"] not in ("agent_message", "reasoning", "image_view") for i in items
        ):
            raise ValueError("tool activity")
        answer = [i["text"] for i in items if i["type"] == "agent_message"][-1]
        usage = [e["usage"] for e in events if e["type"] == "turn.completed"][-1]
    else:
        event = json.loads(res.stdout)
        if event.get("is_error"):
            raise ValueError("Claude error")
        answer, usage = event["result"], event.get("usage")
    try:
        value = json.loads(answer.strip().removeprefix("```json").removesuffix("```"))
        if value["verdict"] not in ["pass", "fail", "unknown"] or not isinstance(
            value["evidence"], str
        ):
            raise ValueError()
    except (ValueError, KeyError, TypeError):
        value = {"verdict": "invalid", "evidence": answer}
    return value, usage


records = []
for mode, row in jobs[: a.limit]:
    folder = Path("cases") / row["id"]
    obj = json.loads((folder / "input.json").read_text())
    pics = [folder / f"{i}.png" for i in range(len(row["frames"]))]
    if mode == "final":
        pics = pics[-1:]
    prompt = (
        "Audit this rule: "
        + obj["rule"]
        + " Evidence: "
        + ("last frame only" if mode == "final" else "all sampled frames in order")
        + '. Use only supplied evidence. Return only JSON {"verdict":"pass|fail|unknown","evidence":"brief observed value, location and rule comparison"}. Fail on any observed violation. If evidence cannot establish compliance or violation choose unknown.'
    )
    if mode == "augmented":
        prompt += (
            " Measurements in order: " + obj["units"] + " " + json.dumps(obj["trace"])
        )
    with tempfile.TemporaryDirectory() as d:
        imgs = [
            Path(shutil.copy(f, Path(d) / f"frame{i}.png")) for i, f in enumerate(pics)
        ]
        start = time.monotonic()
        if a.agent == "selftest":
            answer, usage = {
                "verdict": "fail" if row["broken"] else "pass",
                "evidence": "scorer test",
            }, None
        else:
            try:
                answer, usage = run(d, imgs, prompt)
            except (
                subprocess.SubprocessError,
                OSError,
                ValueError,
                IndexError,
                KeyError,
            ) as exc:
                answer, usage = {
                    "verdict": "error",
                    "evidence": type(exc).__name__,
                }, None
        record = dict(
            agent=a.agent,
            model=a.model,
            mode=mode,
            id=row["id"],
            broken=row["broken"],
            seconds=time.monotonic() - start,
            usage=usage,
            answer=answer,
        )
        records.append(record)
        if a.agent != "selftest":
            with out.open("a") as f:
                print(json.dumps(record), file=f)
            if len(records) >= 3 and all(
                z["answer"]["verdict"] == "error" for z in records[-3:]
            ):
                break
for mode in modes:
    group = [r for r in records if r["mode"] == mode]
    if not group:
        continue
    total = len(group)
    count = lambda label: sum(r["answer"]["verdict"] == label for r in group)
    correct = sum(
        r["answer"]["verdict"] == ("fail" if r["broken"] else "pass") for r in group
    )
    controls = [r for r in group if not r["broken"]]
    fp = sum(r["answer"]["verdict"] == "fail" for r in controls)
    print(
        mode,
        dict(
            n=total,
            correct=correct,
            accuracy=correct / total,
            false_positive_rate=fp / len(controls) if controls else None,
            unknown=count("unknown"),
            invalid=count("invalid"),
            errors=count("error"),
            median_seconds=statistics.median(r["seconds"] for r in group),
        ),
    )
    if a.agent == "selftest":
        assert correct == total and not fp
