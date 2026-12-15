"""Build the smaller srcset variants of the SZABIST logo and home cover images.

Widths are chosen from the sizes these images are actually displayed at
(measured in Chrome at 1x, 2x and 3x screens):

* Logo: 96-112 CSS px in the nav, 274 px on cover forms, 296 px on the GPA
  and feedback pages. Variants 160, 320 and 640 px; the existing 924 px
  src/assets/logo/szabist-logo.webp stays as the largest candidate.
* Covers: 176 px in the tool cards, 280 px in the hero (146 px on screens
  <= 720 px, where the hero is scaled to 0.52). Variants 200, 360 and 440 px;
  the existing 560 px files stay as the largest candidate.

The logo is resized from the original PNG in git history, not from the
palette WebP, and quantized to 256 colours like the 924 px file. The covers
only exist as 560 px WebP, so they are resized from those (LANCZOS, q85).

Run from frontend/ after changing a source image or a display size:

    python3 -m venv /tmp/imgenv
    /tmp/imgenv/bin/pip install -r scripts/requirements-images.txt
    /tmp/imgenv/bin/python scripts/build_responsive_images.py
"""
from __future__ import annotations

import io
import subprocess
from pathlib import Path

from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
COVERS_DIR = FRONTEND / "src" / "assets" / "home" / "covers"
LOGO_DIR = FRONTEND / "src" / "assets" / "logo"

# The original 924x270 PNG was replaced by szabist-logo.webp in b6e6aa5.
LOGO_SOURCE_REV = "b6e6aa5^:frontend/src/szabist-new-logo.png"
LOGO_WIDTHS = (160, 320, 640)

COVERS = ("assignment-cover", "project-cover", "lab-cover", "gpa-result")
COVER_WIDTHS = (200, 360, 440)
COVER_QUALITY = 85


def resize(image: Image.Image, width: int) -> Image.Image:
    height = round(image.height * width / image.width)
    return image.resize((width, height), Image.LANCZOS)


def save_webp(image: Image.Image, path: Path, **options) -> None:
    buffer = io.BytesIO()
    image.save(buffer, "WEBP", method=6, **options)
    path.write_bytes(buffer.getvalue())
    print(f"{path.relative_to(FRONTEND)}: {image.width}x{image.height}, {len(buffer.getvalue()) / 1024:.1f} KB")


def load_logo_source() -> Image.Image:
    data = subprocess.run(
        ["git", "show", LOGO_SOURCE_REV],
        cwd=FRONTEND,
        check=True,
        capture_output=True,
    ).stdout
    return Image.open(io.BytesIO(data)).convert("RGBA")


def build_logo() -> None:
    source = load_logo_source()
    for width in LOGO_WIDTHS:
        small = resize(source, width)
        # A 256-colour palette keeps the flat logo sharp at a fraction of the size.
        palette = small.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        save_webp(palette.convert("RGBA"), LOGO_DIR / f"szabist-logo-{width}.webp", lossless=True)


def build_covers() -> None:
    for name in COVERS:
        source = Image.open(COVERS_DIR / f"{name}.webp").convert("RGB")
        for width in COVER_WIDTHS:
            save_webp(resize(source, width), COVERS_DIR / f"{name}-{width}.webp", quality=COVER_QUALITY)


if __name__ == "__main__":
    build_logo()
    build_covers()
