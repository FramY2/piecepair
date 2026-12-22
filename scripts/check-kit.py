"""Build or verify the local release archive from a prepared PiecePair checkout."""
import argparse
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "dist/PiecePair.html", "dist/sample-front.jpg", "dist/sample-back.jpg",
    "docs/print-mat.pdf", "docs/practice-tokens.pdf", "docs/START-HERE.txt",
    "LICENSE", "THIRD_PARTY.md",
)


def assemble(files):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        for name, data in files.items():
            entry = zipfile.ZipInfo(name)  # Fixed timestamp, stored without compression.
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)
    return stream.getvalue()


def check(archive, files):
    with tempfile.TemporaryDirectory(prefix="PiecePair kit ") as directory:
        root = Path(directory)
        with zipfile.ZipFile(archive) as kit:
            if kit.namelist() != list(files):
                raise ValueError(f"Unexpected kit entries or order: {kit.namelist()}")
            for item in kit.infolist():
                if item.file_size != len(files[item.filename]):
                    raise ValueError(f"Wrong size: {item.filename}")
                path = Path(kit.extract(item, root))
                if path.read_bytes() != files[item.filename]:
                    raise ValueError(f"Kit differs from build: {item.filename}")
        if archive.read_bytes() != assemble(files):
            raise ValueError("ZIP differs from a fresh assembly")
        subprocess.run(["node", "scripts/check-kit.mjs", str(root)], cwd=ROOT, check=True)
        subprocess.run(["node", "scripts/check-print.mjs", "--kit", str(root)], cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="check the existing ZIP without rebuilding it")
    args = parser.parse_args()
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Expected a numeric release version")
    archive = ROOT / "dist" / f"PiecePair-{version}-kit.zip"
    files = {}
    for source in FILES:
        data = (ROOT / source).read_bytes()
        if not data:
            raise ValueError(f"Empty input: {source}")
        files[Path(source).name] = data
    if f"/releases/download/v{version}/{archive.name})" not in (ROOT / "README.md").read_text(encoding="utf-8"):
        raise ValueError("Kit name or version differs from README download link")
    if not args.verify:
        with archive.open("xb") as output:
            output.write(assemble(files))
    check(archive, files)
    print(f"PASS {archive.name} · {len(files)} files · reproducible ZIP and clean extraction")


if __name__ == "__main__":
    main()
