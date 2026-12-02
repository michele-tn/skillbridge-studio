"""Link an existing skill collection to Claude Code. Python 3.10+, no dependencies."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import platform
import re
import stat
import subprocess


def create_junction_or_symlink(link_path: Path, target_path: Path) -> None:
    """Create a directory junction on Windows or a symlink elsewhere."""
    if platform.system() == "Windows":
        if any(c in str(p) for p in (link_path, target_path) for c in '%!"\r\n'):
            raise ValueError("Windows paths cannot contain %, !, quotes or newlines")
        subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link_path), str(target_path)],
                       check=True, capture_output=True, text=True)
    else:
        link_path.symlink_to(target_path, target_is_directory=True)


def has_metadata_markers(path: Path) -> bool:
    """Check delimited frontmatter and metadata markers, not YAML syntax."""
    lines = path.read_text(encoding="utf-8-sig").splitlines()
    if not lines or lines[0].strip() != "---":
        return False
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        return False
    header = "\n".join(lines[1:end])
    return all(re.search(rf"^{key}:[ \t]*\S.*$", header, re.MULTILINE)
               for key in ("name", "description"))


def find_skill_files(source: Path) -> list[Path]:
    """Walk real directories once without following nested links or junctions."""
    found = []
    for root, directories, files in os.walk(source, followlinks=False):
        directories[:] = sorted(d for d in directories
                                if (Path(root) / d).resolve() == Path(root) / d)
        if "SKILL.md" in files:
            found.append(Path(root) / "SKILL.md")
    return sorted(found)


def sync_and_verify_skills(source: Path | None = None, target: Path | None = None,
                           dry_run: bool = False, expose_nested: bool = False) -> int:
    """Link and inspect skills, returning zero on success and one on issues."""
    source = (source or Path.home() / ".agents" / "skills").expanduser().resolve()
    target = (target or Path.home() / ".claude" / "skills").expanduser().absolute()
    print("=== 1. AUTOMATIC LINKING ===")
    if not source.is_dir():
        print(f"[ERROR] Source directory not found: {source}")
        return 1
    if source == target or target.is_relative_to(source) or source.is_relative_to(target):
        print("[ERROR] Source and target must be separate, non-nested paths")
        return 1
    try:
        if os.path.lexists(target):
            linked = target.is_symlink() or bool(
                getattr(target.lstat(), "st_file_attributes", 0)
                & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0)
            )
            if not linked or not target.is_dir() or target.resolve() != source:
                print(f"[ERROR] Target is occupied or points elsewhere: {target}")
                return 1
            print(f"[OK] Verified main link: {target} -> {source}")
        elif dry_run:
            print(f"[PLAN] Create main link: {target} -> {source}")
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            create_junction_or_symlink(target, source)
            print(f"[OK] Main link created: {target} -> {source}")
        print("\n=== 2. SKILL METADATA CHECK ===")
        skill_files = find_skill_files(source)
        if not skill_files:
            print("[WARNING] No SKILL.md files found")
            return 1
        passed, issues = 0, 0
        for skill_file in skill_files:
            folder = skill_file.parent
            label = str(folder.relative_to(source))
            try:
                if has_metadata_markers(skill_file):
                    print(f"[OK] {label}: frontmatter markers found")
                    passed += 1
                else:
                    print(f"[WARNING] {label}: missing frontmatter or metadata markers")
                    issues += 1
                    continue
                if expose_nested and folder.parent != source:
                    alias = source / folder.name
                    if os.path.lexists(alias):
                        if alias.resolve() != folder.resolve():
                            print(f"[ERROR] Alias name collision: {alias}")
                            issues += 1
                    elif dry_run:
                        print(f"[PLAN] Expose nested skill: {alias} -> {folder}")
                    else:
                        create_junction_or_symlink(alias, folder)
                        print(f"[LINK] Exposed nested skill: {folder.name}")
            except (OSError, UnicodeError, ValueError, subprocess.SubprocessError) as error:
                print(f"[ERROR] {label}: {error}")
                issues += 1
        print(f"\n=== COMPLETE: {passed} marker checks passed; {issues} issues ===")
        print("Metadata checks do not validate YAML syntax or agent compatibility.")
        return 1 if issues else 0
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"[ERROR] Unable to complete linking or discovery: {error}")
        return 1


def main() -> int:
    """Parse options and run the synchronizer."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Existing skill directory")
    parser.add_argument("--target", type=Path, help="Claude skill link path")
    parser.add_argument("--dry-run", action="store_true", help="Inspect without filesystem changes")
    parser.add_argument("--expose-nested", action="store_true",
                        help="Add top-level aliases INSIDE the source collection")
    args = parser.parse_args()
    return sync_and_verify_skills(args.source, args.target, args.dry_run, args.expose_nested)


if __name__ == "__main__":
    raise SystemExit(main())
