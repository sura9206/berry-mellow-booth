#!/usr/bin/env python3
"""Crisp Berry Mellow home-screen icons."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BERRY = (146, 44, 69, 255)
CREAM = (244, 239, 231, 255)
FONT_PATH = "/usr/share/fonts/truetype/noto/NotoSerif-BoldItalic.ttf"


def render(size: int, content_scale: float) -> Image.Image:
    img = Image.new("RGBA", (size, size), BERRY)
    scale = (size / 512) * content_scale
    font = ImageFont.truetype(FONT_PATH, max(12, int(204 * scale)))
    draw = ImageDraw.Draw(img)
    text = "BM"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (size - tw) / 2 - bbox[0]
    y = (size - th) / 2 - bbox[1] + size * 0.028 * content_scale
    rule_w = tw * 0.42
    rule_h = max(2, int(7 * scale))
    rule_x = (size - rule_w) / 2
    rule_y = y + bbox[1] - size * 0.055 * content_scale
    draw.rounded_rectangle(
        [rule_x, rule_y, rule_x + rule_w, rule_y + rule_h],
        radius=rule_h / 2,
        fill=CREAM,
    )
    draw.text((x, y), text, font=font, fill=CREAM)
    return img.convert("RGB")


def main() -> None:
    for size, name in ((192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")):
        render(size, 1).save(OUT / name, "PNG", optimize=True)
    render(512, 0.72).save(OUT / "icon-maskable-512.png", "PNG", optimize=True)
    print("wrote", ", ".join(path.name for path in sorted(OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
