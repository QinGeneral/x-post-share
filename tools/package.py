"""Package and read back the unpacked Chrome extension without third-party modules."""
import json
from pathlib import Path
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "extension"
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
# Keep a stable ID when the archive is extracted to a different directory.
# Existing unpacked development installs retain their path-derived IDs.
manifest["key"] = (ROOT / "tools" / "release-key.b64").read_text().strip()


def contents(name):
    if name == "manifest.json":
        return (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
    return (source / name).read_bytes()


assert manifest["manifest_version"] == 3
files = {"manifest.json", "popup.js", manifest["action"]["default_popup"]}
for group in manifest["content_scripts"]:
    files.update(group["js"] + group["css"])
for size, name in manifest["icons"].items():
    dimensions = struct.unpack(">II", (source / name).read_bytes()[16:24])
    assert dimensions == (int(size), int(size)), (name, dimensions)
    files.add(name)
files.add("icons/mark.svg")
assert set(manifest["action"]["default_icon"].values()) <= files

dist = ROOT / "dist"
dist.mkdir(exist_ok=True)
target = dist / ("Shitie-" + manifest["version"] + ".zip")
with ZipFile(target, "w", compression=ZIP_DEFLATED) as z:
    for name in sorted(files):
        info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        z.writestr(info, contents(name), compress_type=ZIP_DEFLATED)
with ZipFile(target) as z:
    assert z.testzip() is None
    assert files == set(z.namelist())
    for name in files:
        assert z.read(name) == contents(name), name
print(f"{target} · {len(files)} files · {target.stat().st_size:,} bytes verified")
