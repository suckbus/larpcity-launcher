"""Rebuild web/assets/larpcity.ico as a standards-compliant multi-size icon.

Why: the supplied .ico stored *every* size (16/32/48/64/128/256) as PNG-compressed
entries.  Windows tolerates that in most places, but Shell / taskbar icon cache
paths are far happier with the conventional layout:
    <=128 px : 32-bit BMP/DIB entries (BITMAPINFOHEADER + BGRA + AND mask)
    256 px   : PNG entry
This script reads the largest PNG frame of the source ICO with Pillow, resamples
the conventional sizes and writes a new ICO.

Usage:  python tools/make_icon.py [source.ico] [output.ico]
"""
from __future__ import annotations

import io
import struct
import sys
from pathlib import Path

try:
    from PIL import Image
except Exception as exc:  # pragma: no cover
    raise SystemExit("Pillow is required: pip install pillow\n" + str(exc))

SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]


def load_source_frame(path: Path) -> Image.Image:
    im = Image.open(path)
    sizes = getattr(im, "ico", None)
    if sizes is not None:
        try:
            all_sizes = list(im.ico.sizes())
            biggest = max(all_sizes, key=lambda s: s[0] * s[1])
            im.size = biggest
            im.load()
        except Exception:
            im.load()
    return im.convert("RGBA")


def bmp_entry(img: Image.Image) -> bytes:
    """32-bit DIB icon entry: BITMAPINFOHEADER(height*2) + BGRA bottom-up + AND mask."""
    w, h = img.size
    rgba = img.convert("RGBA")
    raw = rgba.tobytes("raw", "BGRA")
    stride = w * 4
    xor = b"".join(raw[y * stride:(y + 1) * stride] for y in range(h - 1, -1, -1))
    mask_stride = ((w + 31) // 32) * 4
    and_mask = b"\x00" * (mask_stride * h)
    header = struct.pack("<IiiHHIIiiII", 40, w, h * 2, 1, 32, 0, len(xor) + len(and_mask), 0, 0, 0, 0)
    return header + xor + and_mask


def png_entry(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def build_ico(src: Path, dst: Path) -> list[tuple[int, str, int]]:
    base = load_source_frame(src)
    frames: list[tuple[int, bytes, str]] = []
    for size in SIZES:
        frame = base.resize((size, size), Image.LANCZOS)
        if size >= 256:
            data = png_entry(frame)
            kind = "PNG"
        else:
            data = bmp_entry(frame)
            kind = "BMP"
        frames.append((size, data, kind))

    out = bytearray()
    out += struct.pack("<HHH", 0, 1, len(frames))
    offset = 6 + 16 * len(frames)
    directory = bytearray()
    info = []
    for size, data, kind in frames:
        w = 0 if size >= 256 else size
        directory += struct.pack("<BBBBHHII", w, w, 0, 0, 1, 32, len(data), offset)
        info.append((size, kind, len(data)))
        offset += len(data)
    out += directory
    for _size, data, _kind in frames:
        out += data
    dst.write_bytes(bytes(out))
    return info


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "web" / "assets" / "larpcity-source.ico"
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "web" / "assets" / "larpcity.ico"
    if not src.is_file():
        print(f"source ico not found: {src}", file=sys.stderr)
        return 1
    info = build_ico(src, dst)
    print(f"wrote {dst} ({dst.stat().st_size} bytes)")
    for size, kind, n in info:
        print(f"  {size:>3}px  {kind}  {n} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
