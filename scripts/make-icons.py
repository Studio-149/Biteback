#!/usr/bin/env python3
"""Generate the launcher versions of the same pixel mark used on the title."""
import json
import struct
import zlib
from pathlib import Path

root = Path(__file__).resolve().parents[1]
brand = json.loads((root / 'src/brand.json').read_text())
ink = {k: bytes.fromhex(v[1:]) for k, v in brand['colors'].items()}


def png_chunk(tag, body):
    return struct.pack('>I', len(body)) + tag + body + struct.pack('>I', zlib.crc32(tag + body))


for size, target in [(8, 'front'), (11, 'back')]:
    offset = (size - 8 + 1) // 2
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            px, py = x - offset, y - offset
            stroke = brand['pixels'][py][px] if 0 <= px < 8 and 0 <= py < 8 else '.'
            rgb = ink.get(stroke)
            if rgb is None:
                rows.extend(bytes(4))
                continue
            if target == 'back':
                gray = round(.2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2])
                rgb = bytes([gray] * 3)
            rows.extend(rgb + b'\xff')
    header = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    image = b'\x89PNG\r\n\x1a\n' + png_chunk(b'IHDR', header) + png_chunk(b'IDAT', zlib.compress(rows)) + png_chunk(b'IEND', b'')
    (root / f'src/appmeta/icon_{target}_{size}x{size}.png').write_bytes(image)
