"""Regenera los relieves del calendario con Python 3 y Pillow al cambiar las miniaturas."""
from pathlib import Path
from math import sqrt
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def relief(day, rows):
    with Image.open(ROOT / f"public/2026/chocolates/mini/{day}.webp") as image:
        scale = min(rows / image.height, 3.1 * rows / (2.5 * image.width))
        w, h = (max(1, int(n * scale + 0.5)) for n in image.size)
        pixels = image.convert("RGBA").resize((w, h), Image.Resampling.BILINEAR).load()

    # Dos pasadas de distancia al borde, con un píxel transparente de margen.
    dist = [[0] * (w + 2) for _ in range(h + 2)]
    for y in range(h):
        for x in range(w):
            if pixels[x, y][3] >= 128:
                dist[y + 1][x + 1] = 100
    for step in (1, -1):
        for y in range(1, h + 1)[::step]:
            for x in range(1, w + 1)[::step]:
                prev = dist[y - step]
                dist[y][x] = min(dist[y][x], dist[y][x - step] + 1, prev[x] + 1,
                                 prev[x - 1] + 1.4, prev[x + 1] + 1.4)

    # Ancho y alto, seguidos de profundidad por celda y RGB solo para celdas sólidas.
    data = bytearray([w, h])
    empty = 0
    for y in range(h):
        for x in range(w):
            depth = min(4, int(1.4 * sqrt(dist[y + 1][x + 1]) + 0.5))
            if not depth:
                empty += 1
                if empty == 127:
                    data.append(128 + empty)
                    empty = 0
                continue
            if empty:
                data.append(128 + empty)
                empty = 0
            data.append(depth)
            data.extend(pixels[x, y][:3])
    if empty:
        data.append(128 + empty)
    return data


for rows in (20, 24, 32):
    atlas = b"".join(relief(day, rows) for day in range(1, 25))
    (ROOT / f"src/factory/reliefs/chocolate-{rows}.bin").write_bytes(atlas)
