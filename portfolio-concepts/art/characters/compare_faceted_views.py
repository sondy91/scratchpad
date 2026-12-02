"""Compare actual Blender renders with the reference using one fixed pixel scale.

Run after render_faceted_review.py with Python and Pillow:
python3 art/characters/compare_faceted_views.py /tmp/faceted-review
"""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
REFERENCE = ROOT / "faceted-reference-head.webp"
VIEWS = [
    ("front", "Front", 235, (10, 417)),
    ("left", "Left", 610, (438, 823)),
    ("back", "Back", 1030, (835, 1232)),
    ("right", "Right", 1478, (1255, 1671)),
]
BACKGROUND = (209, 207, 211)


def typeface(size):
    try:
        return ImageFont.truetype("DejaVuSans.ttf", size)
    except OSError:
        return ImageFont.load_default(size=size)


def reference_view(source, center, limits, size):
    """Use the same 0.00136 units/pixel and 0.91 ortho scale as the model."""
    source = source.copy()
    mask = Image.new("L", source.size)
    ImageDraw.Draw(mask).rectangle((limits[0], 0, limits[1], source.height), fill=255)
    source.putalpha(mask)

    scale = size / 0.91 * 0.00136
    # Idle raises Hips by 0.001, putting the chin at world z=1.308.
    chin = size / 2 - (1.308 - 1.570) * size / 0.91
    return source.transform(
        (size, size),
        Image.Transform.AFFINE,
        (1 / scale, 0, center - size / 2 / scale, 0, 1 / scale, 602 - chin / scale),
        Image.Resampling.BICUBIC,
    )


def composite(image, size):
    image = image.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    background = Image.new("RGBA", image.size, BACKGROUND + (255,))
    background.alpha_composite(image)
    return background.convert("RGB")


def board(render_directory, views, destination, grid=False):
    size = 480
    margin = 108
    row_height = 495
    sheet = Image.new("RGB", (margin + len(views) * size + 12, 1057), "#e9e6ec")
    pen = ImageDraw.Draw(sheet)
    font = typeface(21)
    for row, label in enumerate(("Reference", "Blender")):
        pen.text(
            (margin / 2, 44 + row * row_height + size / 2),
            label,
            font=typeface(17),
            fill="#292735",
            anchor="mm",
        )

    with Image.open(REFERENCE) as reference:
        source = reference.convert("RGBA")
        for column, (name, label, center, limits) in enumerate(views):
            x = margin + size * column
            pen.text((x + size / 2, 25), label, font=font, fill="#292735", anchor="mm")
            target = composite(reference_view(source, center, limits, size), size)
            with Image.open(render_directory / f"{name}.png") as raw:
                model = composite(raw, size)
            for row, tile in enumerate((target, model)):
                if grid:
                    guide = ImageDraw.Draw(tile, "RGBA")
                    for pixel_y in (140, 245, 390, 446, 602):
                        y = round(
                            size / 2
                            - (1.308 + (602 - pixel_y) * 0.00136 - 1.570) * size / 0.91
                        )
                        for start in range(0, size, 14):
                            guide.line(
                                (start, y, start + 7, y),
                                fill=(65, 56, 110, 105),
                                width=1,
                            )
                sheet.paste(tile, (x, 49 + row * row_height))
    sheet.save(destination, quality=93)


def progress_board(before, after, destination):
    """Keep reference, previous model and revised model at the same projection."""
    size, margin, row_height = 480, 108, 495
    sheet = Image.new("RGB", (margin + size * 3 + 12, 1057), "#e9e6ec")
    pen = ImageDraw.Draw(sheet)
    for column, label in enumerate(
        ("Reference", "Previous Blender", "Updated Blender")
    ):
        pen.text(
            (margin + size * (column + 0.5), 25),
            label,
            font=typeface(21),
            fill="#292735",
            anchor="mm",
        )
    with Image.open(REFERENCE) as source:
        for row, (name, label, center, limits) in enumerate(VIEWS[:2]):
            y = 49 + row * row_height
            pen.text(
                (margin / 2, y + size / 2),
                label if row == 0 else "Left (90°)",
                font=typeface(16),
                fill="#292735",
                anchor="mm",
            )
            target = reference_view(source.convert("RGBA"), center, limits, size)
            sheet.paste(composite(target, size), (margin, y))
            for column, directory in enumerate((before, after), start=1):
                with Image.open(directory / f"{name}.png") as render:
                    sheet.paste(composite(render, size), (margin + size * column, y))
    sheet.save(destination, quality=93)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("renders", type=Path)
    parser.add_argument(
        "--before", type=Path, help="Earlier renders from the same studio"
    )
    args = parser.parse_args()
    board(args.renders, VIEWS, ROOT / "faceted-traced-turnaround.webp")
    board(args.renders, VIEWS[:2], ROOT / "faceted-landmark-grid.webp", grid=True)
    board(args.renders, VIEWS[:2], ROOT / "faceted-feature-views.webp")
    if args.before:
        progress_board(
            args.before, args.renders, ROOT / "faceted-polish-comparison.webp"
        )


if __name__ == "__main__":
    main()
