#!/usr/bin/env python3
"""Regenerate logo sizes, favicons, the site share image, and incorporation banners.

Source files (kept):
  assets/img/instant-professionals-ip-logo-20261228.png
  assets/img/social-share-2026.png

Outputs:
  assets/img/logo-64.png / .webp
  assets/img/logo-192.png / .webp
  favicon.ico and assets/img/favicon/*
  assets/img/og-image-1200x630.jpg / .webp
  assets/img/banners/<slug>-1600x500.jpg / .webp
  assets/img/banners/<slug>-1200x630.jpg / .webp

Run from the repository root:
  python3 tools/generate_brand_images.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "assets" / "img"
FAVICON_DIR = IMG / "favicon"
LOGO_SRC = IMG / "instant-professionals-ip-logo-20261228.png"
SHARE_SRC = IMG / "social-share-2026.png"
BANNER_DIR = IMG / "banners"

NAVY = (7, 29, 61, 255)
NAVY_DEEP = (6, 26, 55, 255)
GREEN = (23, 107, 53, 255)
GREEN_LINE = (0, 166, 81, 255)
ORANGE = (242, 125, 38, 255)
WHITE = (255, 255, 255, 255)
MUTED = (214, 226, 236, 255)

# Median brand colours sampled from the 2026-12-28 IP monogram.
BRAND_NAVY = (7, 27, 63)
BRAND_GREEN = (23, 107, 53)
BRAND_ORANGE = (254, 127, 1)
BRANDS = (BRAND_NAVY, BRAND_GREEN, BRAND_ORANGE)

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

CTA = "Get started — +91 82097 85294"

BANNERS = [
    {
        "slug": "private-limited-company",
        "kicker": "COMPANIES ACT, 2013",
        "headline": "Private Limited Company Registration",
        "subline": "SPICe+ and AGILE-PRO-S incorporation support",
    },
    {
        "slug": "llp",
        "kicker": "LLP ACT, 2008",
        "headline": "LLP Registration",
        "subline": "FiLLiP incorporation and LLP agreement support",
    },
    {
        "slug": "opc",
        "kicker": "COMPANIES ACT, 2013",
        "headline": "One Person Company Registration",
        "subline": "SPICe+ OPC incorporation, including NRI promoters",
    },
]


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def _dist2(pixel: tuple[int, int, int], brand: tuple[int, int, int]) -> int:
    return (pixel[0] - brand[0]) ** 2 + (pixel[1] - brand[1]) ** 2 + (pixel[2] - brand[2]) ** 2


def knock_out_white(image: Image.Image) -> Image.Image:
    """Turn the white canvas into transparency and keep anti-aliased brand edges."""
    rgb = image.convert("RGB")
    width, height = rgb.size
    source = rgb.load()
    out = Image.new("RGBA", (width, height))
    dest = out.load()

    for y in range(height):
        for x in range(width):
            pixel = source[x, y]
            red, green, blue = pixel
            if min(pixel) >= 250 and max(pixel) - min(pixel) <= 8:
                dest[x, y] = (0, 0, 0, 0)
                continue

            brand = min(BRANDS, key=lambda colour: _dist2(pixel, colour))
            alphas = []
            for channel, foreground in enumerate(brand):
                if foreground >= 250:
                    continue
                alphas.append((255 - pixel[channel]) / (255 - foreground))
            if not alphas:
                dest[x, y] = (red, green, blue, 255)
                continue

            alpha = max(0.0, min(1.0, sum(alphas) / len(alphas)))
            if alpha < 0.04:
                dest[x, y] = (0, 0, 0, 0)
            elif alpha > 0.97:
                dest[x, y] = (red, green, blue, 255)
            else:
                dest[x, y] = (brand[0], brand[1], brand[2], int(round(alpha * 255)))
    return out


def cropped_mark(image: Image.Image, pad_ratio: float = 0.04) -> Image.Image:
    bbox = image.getbbox()
    if not bbox:
        raise SystemExit("Logo source has no visible mark after background removal")
    cropped = image.crop(bbox)
    pad = max(2, round(max(cropped.size) * pad_ratio))
    canvas = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
    canvas.alpha_composite(cropped, (pad, pad))
    return canvas


def fit_square(image: Image.Image, size: int, pad_ratio: float = 0.08, background: tuple[int, int, int, int] | None = None) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), background if background else (0, 0, 0, 0))
    inner = max(1, int(round(size * (1 - 2 * pad_ratio))))
    scale = min(inner / image.width, inner / image.height)
    new_w = max(1, round(image.width * scale))
    new_h = max(1, round(image.height * scale))
    resized = image.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas.alpha_composite(resized, ((size - new_w) // 2, (size - new_h) // 2))
    return canvas


def prepared_mark() -> Image.Image:
    with Image.open(LOGO_SRC) as source:
        return cropped_mark(knock_out_white(source))


def save_png_webp(image: Image.Image, stem: Path) -> None:
    image.save(stem.with_suffix(".png"), "PNG", optimize=True)
    image.save(stem.with_suffix(".webp"), "WEBP", quality=90, method=6, lossless=False)


def save_logo(mark: Image.Image, size: int) -> None:
    # Keep the public filenames, but store a 2x/3x source so 50–68px header
    # slots stay sharp on high-density screens.
    pixel_size = 192 if size == 64 else size
    save_png_webp(fit_square(mark, pixel_size, pad_ratio=0.06), IMG / f"logo-{size}")


def save_favicons(mark: Image.Image) -> None:
    FAVICON_DIR.mkdir(parents=True, exist_ok=True)
    icon_sizes = {
        FAVICON_DIR / "favicon-16x16.png": (16, 0.06, None),
        FAVICON_DIR / "favicon-32x32.png": (32, 0.06, None),
        FAVICON_DIR / "favicon-48x48.png": (48, 0.06, None),
        FAVICON_DIR / "favicon-192x192.png": (192, 0.08, None),
        IMG / "favicon.png": (192, 0.08, None),
        FAVICON_DIR / "apple-touch-icon.png": (180, 0.14, WHITE),
        IMG / "apple-touch-icon.png": (180, 0.14, WHITE),
        FAVICON_DIR / "android-chrome-192x192.png": (192, 0.16, WHITE),
        FAVICON_DIR / "android-chrome-512x512.png": (512, 0.16, WHITE),
        IMG / "LOGO.png": (64, 0.06, None),
        IMG / "instant-professionals-logo-2026.png": (64, 0.06, None),
    }
    for path, (size, pad, background) in icon_sizes.items():
        icon = fit_square(mark, size, pad_ratio=pad, background=background)
        if background:
            icon = icon.convert("RGB")
        icon.save(path, "PNG", optimize=True)

    ico_images = [fit_square(mark, size, pad_ratio=0.06) for size in (16, 32, 48)]
    for path in (ROOT / "favicon.ico", FAVICON_DIR / "favicon.ico"):
        ico_images[-1].save(path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])

    lifecycle = fit_square(mark, 192, pad_ratio=0.16, background=WHITE).convert("RGB")
    lifecycle.save(FAVICON_DIR / "ip-lifecycle-192.webp", "WEBP", quality=90, method=6)


def save_under(image: Image.Image, path: Path, kind: str, limit: int | None = None) -> None:
    if kind == "webp":
        image.save(path, "WEBP", quality=82, method=6)
        return
    quality = 85
    while quality >= 50:
        image.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
        if limit is None or path.stat().st_size <= limit:
            return
        quality -= 5
    raise SystemExit(f"{path.name} is still above {limit} bytes")


def save_share_image() -> None:
    with Image.open(SHARE_SRC) as source:
        image = source.convert("RGB")
        target = (1200, 630)
        scale = max(target[0] / image.width, target[1] / image.height)
        resized = image.resize(
            (round(image.width * scale), round(image.height * scale)),
            Image.Resampling.LANCZOS,
        )
        left = (resized.width - target[0]) // 2
        top = (resized.height - target[1]) // 2
        cropped = resized.crop((left, top, left + target[0], top + target[1]))
    save_under(cropped, IMG / "og-image-1200x630.jpg", "jpeg", limit=200_000)
    cropped.save(IMG / "og-image-1200x630.webp", "WEBP", quality=80, method=6)


def text_width(draw: ImageDraw.ImageDraw, text: str, face: ImageFont.FreeTypeFont) -> int:
    return int(draw.textlength(text, font=face))


def fit_font(draw: ImageDraw.ImageDraw, text: str, max_width: int, start: int, bold: bool) -> ImageFont.FreeTypeFont:
    size = start
    path = FONT_BOLD if bold else FONT
    while size > 18:
        face = font(path, size)
        if text_width(draw, text, face) <= max_width:
            return face
        size -= 2
    return font(path, 18)


def draw_banner(spec: dict, size: tuple[int, int], mark: Image.Image) -> Image.Image:
    width, height = size
    canvas = Image.new("RGBA", size, NAVY)
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((0, 0, 14, height), fill=GREEN)
    draw.rectangle((0, height - 8, width, height), fill=ORANGE)

    badge = int(height * 0.62)
    logo = fit_square(mark, badge, pad_ratio=0.12, background=WHITE)
    radius = max(18, badge // 8)
    mask = Image.new("L", (badge, badge), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, badge - 1, badge - 1), radius=radius, fill=255)
    badge_img = Image.new("RGBA", (badge, badge), (0, 0, 0, 0))
    badge_img.paste(logo, (0, 0), mask)
    logo_x = 48
    logo_y = (height - badge) // 2 - 6
    canvas.alpha_composite(badge_img, (logo_x, logo_y))

    text_x = logo_x + badge + 42
    max_text = width - text_x - 48
    kicker_font = font(FONT_BOLD, 18 if width >= 1500 else 16)
    headline_font = fit_font(draw, spec["headline"], max_text, 54 if width >= 1500 else 46, True)
    sub_font = fit_font(draw, spec["subline"], max_text, 26 if width >= 1500 else 24, False)
    cta_font = font(FONT_BOLD, 22 if width >= 1500 else 20)

    kicker_h = 22
    headline_h = headline_font.size + 8
    sub_h = sub_font.size + 8
    cta_h = 52
    block = kicker_h + headline_h + sub_h + 18 + cta_h
    y = max(36, (height - block) // 2)

    draw.text((text_x, y), spec["kicker"], font=kicker_font, fill=GREEN_LINE)
    y += kicker_h + 6
    draw.text((text_x, y), spec["headline"], font=headline_font, fill=WHITE)
    y += headline_h
    draw.text((text_x, y), spec["subline"], font=sub_font, fill=MUTED)
    y += sub_h + 16

    cta_w = text_width(draw, CTA, cta_font) + 36
    draw.rounded_rectangle((text_x, y, text_x + cta_w, y + cta_h), radius=8, fill=GREEN)
    draw.text((text_x + 18, y + 12), CTA, font=cta_font, fill=WHITE)
    return canvas.convert("RGB")


def save_banners(mark: Image.Image) -> None:
    BANNER_DIR.mkdir(parents=True, exist_ok=True)
    for spec in BANNERS:
        for size, suffix in (((1600, 500), "1600x500"), ((1200, 630), "1200x630")):
            image = draw_banner(spec, size, mark)
            stem = BANNER_DIR / f"{spec['slug']}-{suffix}"
            save_under(image, stem.with_suffix(".jpg"), "jpeg", limit=220_000)
            image.save(stem.with_suffix(".webp"), "WEBP", quality=82, method=6)


def main() -> None:
    mark = prepared_mark()
    master = IMG / "instant-professionals-ip-logo-transparent.png"
    mark.save(master, "PNG", optimize=True)
    save_logo(mark, 64)
    save_logo(mark, 192)
    save_favicons(mark)
    save_share_image()
    save_banners(mark)
    outputs = (
        [master]
        + sorted(IMG.glob("logo-*.*"))
        + sorted(IMG.glob("og-image-1200x630.*"))
        + sorted(BANNER_DIR.glob("*"))
        + sorted(FAVICON_DIR.glob("*"))
        + [ROOT / "favicon.ico", IMG / "favicon.png", IMG / "apple-touch-icon.png"]
    )
    for path in outputs:
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
