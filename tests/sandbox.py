# SPDX-License-Identifier: MIT
"""Reproduce the grader's offline, unprivileged, read-only container handoff twice.
Requires a cached Node 22 Docker image and permission to run Docker (sudo -n here).
No images are downloaded. Scratch files live under TMPDIR, never the repository.
"""
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import time

repo = Path(__file__).resolve().parents[1]
scratch = Path(tempfile.mkdtemp(prefix="saltshift-sandbox-"))
snapshot = scratch / "snapshot"
snapshot.mkdir(mode=0o755)
archive = subprocess.check_output(["git", "archive", "HEAD"], cwd=repo)
with tarfile.open(fileobj=io.BytesIO(archive)) as tf:
    tf.extractall(snapshot, filter="data")
scratch.chmod(0o755)
image = os.environ.get("NODE_IMAGE")
if not image:
    image = subprocess.check_output(
        ["sudo", "-n", "docker", "image", "ls", "--filter", "reference=node", "--quiet"], text=True
    ).strip().splitlines()[0]
assert image, "A cached Node 22 image is required"

def manifest(root):
    result = {}
    for p in sorted(root.rglob("*")):
        assert not p.is_symlink(), p
        if p.is_file():
            result[str(p.relative_to(root))] = hashlib.sha256(p.read_bytes()).hexdigest()
    return result

initial_snapshot = manifest(snapshot)
manifests = []
for number in [1, 2]:
    output = scratch / f"output-{number}"
    output.mkdir(mode=0o777)
    output.chmod(0o777)
    command = [
        "sudo", "-n", "docker", "run", "--rm", "--pull", "never",
        "--network", "none", "--read-only", "--memory", "512m", "--memory-swap", "512m",
        "--cpus", "1", "--pids-limit", "64", "--user", "65534:65534", "--workdir", "/",
        "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
        "--mount", f"type=bind,src={snapshot},dst=/bot,readonly",
        "--mount", f"type=bind,src={output},dst=/output",
        "--entrypoint", "/usr/bin/env", image,
        "-i", "MAKEFUN_OUTPUT_DIR=/output", "/usr/local/bin/node", "/bot/main.ts",
    ]
    start = time.monotonic()
    run = subprocess.run(command, capture_output=True, text=True, timeout=10)
    elapsed = time.monotonic() - start
    assert run.returncode == 0, (run.returncode, run.stdout, run.stderr)
    print(f"PASS sandbox run {number}: exit 0; {elapsed:.3f}s including container startup")
    print(run.stderr.strip()) if run.stderr.strip() else None
    entries = list(output.rglob("*"))
    total = sum(p.stat().st_size for p in entries if p.is_file())
    assert len(entries) <= 1000 and total <= 64 * 1024 * 1024
    dossier = json.loads((output / "dossier.json").read_bytes())
    assert (output / "game/index.html").is_file()
    assert len(list((output / "screenshots").iterdir())) in [3, 4]
    manifests.append(manifest(output))
    print(f"  {len(entries)} entries, {total} bytes; dossier parsed, game and screenshots present")
assert manifests[0] == manifests[1], "Outputs must match byte-for-byte"
assert manifest(snapshot) == initial_snapshot, "Committed input files must remain unchanged"
print("PASS determinism: every output file identical across both isolated runs")
print("CONDITIONS: Node 22, cwd /, env -i, /bot read-only, root filesystem read-only,")
print("  no network, uid/gid 65534, 512 MiB RAM/no swap, 1 CPU, 64 PIDs, timeout 10s")
print("ARTIFACTS:", scratch)
