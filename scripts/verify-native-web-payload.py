"""Compare the built web payload to the actual native package. Standard library only."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys
import zipfile


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(source, target, prefix, candidate):
    if not re.fullmatch(r"[0-9a-f]{40}", candidate):
        raise ValueError("Exact lowercase candidate SHA required")
    if not source.is_dir() or not (source / "index.html").is_file():
        raise ValueError("Built web index is missing")
    expected = {}
    embedded = False
    for path in sorted(source.rglob("*")):
        if path.is_symlink():
            raise ValueError("Unexpected source symlink")
        if path.is_file():
            name = path.relative_to(source).as_posix()
            data = path.read_bytes()
            expected[name] = digest(data)
            if name.startswith("assets/") and name.endswith(".js"):
                embedded |= candidate.encode() in data
    if not embedded:
        raise ValueError("Candidate SHA not found in built JavaScript")
    if not expected:
        raise ValueError("Empty web payload")
    actual = {}
    if target.is_dir():
        for path in sorted(target.rglob("*")):
            if path.is_symlink():
                raise ValueError("Unexpected native payload symlink")
            if path.is_file():
                name = path.relative_to(target).as_posix()
                actual[name] = digest(path.read_bytes())
    else:
        with zipfile.ZipFile(target) as archive:
            for entry in archive.infolist():
                if entry.is_dir() or not entry.filename.startswith(prefix):
                    continue
                name = entry.filename[len(prefix):]
                if not name or PurePosixPath(name).is_absolute() or ".." in PurePosixPath(name).parts or name in actual:
                    raise ValueError("Invalid or duplicate packaged web path")
                actual[name] = digest(archive.read(entry))
    missing = sorted(expected.keys() - actual.keys())
    changed = sorted(name for name in expected.keys() & actual.keys() if expected[name] != actual[name])
    # Capacitor may generate bridge files outside Vite's assets directory.
    stale = sorted(name for name in actual.keys() - expected.keys() if name.startswith("assets/"))
    if missing or changed or stale:
        raise ValueError(f"Payload mismatch: missing={missing}, changed={changed}, unexpected_assets={stale}")
    manifest = json.dumps(expected, sort_keys=True, separators=(",", ":")).encode()
    return {"candidate": candidate, "matched_files": len(expected),
            "web_manifest_sha256": digest(manifest),
            "extra_non_asset_files": sorted(actual.keys() - expected.keys()),
            "scope": "built web bytes, not native signing or runtime acceptance"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--target", type=Path, required=True)
    parser.add_argument("--prefix", default="")
    parser.add_argument("--candidate", required=True)
    parser.add_argument("--receipt", type=Path, required=True)
    args = parser.parse_args()
    if args.receipt.exists():
        raise ValueError("Receipt already exists; use a fresh path")
    result = verify(args.source, args.target, args.prefix, args.candidate)
    args.receipt.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, zipfile.BadZipFile) as error:
        print(f"Native web payload verification failed: {error}", file=sys.stderr)
        sys.exit(1)
