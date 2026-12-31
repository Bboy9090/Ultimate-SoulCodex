#!/usr/bin/env python3
"""Check the declared public name and compatibility metadata; not release certification."""
import argparse
import json
import re
from pathlib import Path
import sys


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(root, relative):
    path = Path(relative)
    if path.is_absolute() or ".." in path.parts or not relative or "\\" in relative:
        raise ValueError("Unsafe metadata path")
    target = root / path
    for parent in (target, *target.parents):
        if parent == root:
            break
        if parent.is_symlink():
            raise ValueError("Symlink metadata rejected")
    if not target.resolve().is_relative_to(root) or not target.is_file():
        raise ValueError(f"Missing metadata: {relative}")
    return json.loads(target.read_text(encoding="utf-8"), object_pairs_hook=unique_object)


def verify(root):
    root = root.resolve()
    contract = read_json(root, "product-identity.json")
    if contract["schema_version"] != 1 or contract["repository"] != "Bboy9090/Ultimate-SoulCodex":
        raise ValueError("Wrong repository contract")
    if contract["status"] != "recorded" or contract["public_name"] != "Soul Codex":
        raise ValueError("Unresolved or changed public identity; owner review required")
    required = {
        ("desktop_suite/app_meta.json", "title"): ("Soul Codex", "public_name"),
        ("desktop_suite/app_meta.json", "slug"): ("ultimate-soulcodex", "internal_identifier"),
        ("desktop_suite/app_meta.json", "exe_name"): ("UltimateSoulCodex", "internal_identifier"),
        **{(name, key): ("Soul Codex", "public_name")
           for name in ("public/manifest.webmanifest", "public/manifest.json")
           for key in ("name", "short_name")},
    }
    seen = set()
    for check in contract["checks"]:
        if check["format"] != "json":
            raise ValueError("Unexpected metadata format")
        key, = check["key"]
        pair = (check["path"], key)
        if pair not in required or pair in seen:
            raise ValueError("Unexpected or duplicate check")
        expected, role = required[pair]
        if (check["expected"], check["role"]) != (expected, role):
            raise ValueError("Contract changed; independent owner review required")
        actual = read_json(root, check["path"])[key]
        if type(actual) is not str or actual != expected:
            raise ValueError(f"Identity mismatch: {pair}: {actual!r} != {expected!r}")
        seen.add(pair)
    if seen != required.keys():
        raise ValueError("Required identity checks missing")
    for relative, label in (("desktop_suite/ui/index.html", "Desktop UI"), ("client/index.html", "Foundation HTML")):
        ui = root / relative
        if ui.is_symlink() or not ui.is_file() or not ui.resolve().is_relative_to(root):
            raise ValueError(f"Missing or unsafe {label}")
        html = ui.read_text(encoding="utf-8")
        if html.count("<title>Soul Codex</title>") != 1 or re.search(r"\bultimate\s+soul\s*codex\b", html, re.I):
            raise ValueError(f"{label} title mismatch")
        if label == "Foundation HTML":
            for key in ("application-name", "apple-mobile-web-app-title"):
                if f'name="{key}" content="Soul Codex"' not in html:
                    raise ValueError(f"Foundation HTML metadata mismatch: {key}")
        else:
            if 'data-testid="missing-foundation-bundle"' not in html or re.search(r"<script\b|<form\b|<input\b|fetch\s*\(", html, re.I):
                raise ValueError("Desktop recovery screen must not expose unsupported reading or input actions")
    return len(seen) + 2



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    try:
        count = verify(args.root)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        print(f"IDENTITY CHECK FAILED: {exc}", file=sys.stderr)
        return 1
    print(f"SOURCE METADATA MATCH: {count} fields; installed UI, binary and store NOT VERIFIED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
