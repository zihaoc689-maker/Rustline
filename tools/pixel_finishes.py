"""Finish generated pixel sprites without changing their cells or anchors."""

from PIL import Image, ImageChops, ImageFilter


SOLID = [0] * 240 + [255] * 16
DARK = [255] * 54 + [0] * 202
MIDTONE = [0] * 69 + [255] * 103 + [0] * 84
HIGHLIGHT = [min(255, value + 21) for value in range(256)] * 3
SHADE = [round(value * .84) for value in range(256)] * 3
FINE_ALPHA = [round(value * .6) for value in range(256)]
CROSS = ImageFilter.Kernel((3, 3), (0, 1, 0, 1, 1, 1, 0, 1, 0), scale=1)


def finish_sprite(sprite, *, outline="full"):
    """Add stepped relief and an optional full or fine contour."""
    bounds = sprite.getbbox()
    if bounds is None:
        return sprite
    x0, y0, x1, y1 = bounds
    bounds = (max(0, x0 - 2), max(0, y0 - 2),
              min(sprite.width, x1 + 2), min(sprite.height, y1 + 2))
    tile = sprite.crop(bounds)
    alpha = tile.getchannel("A")
    color = tile.convert("RGB")
    value = color.convert("L")
    dark = value.point(DARK)
    material = ImageChops.multiply(alpha.point(SOLID), value.point(MIDTONE))
    sunward = ImageChops.lighter(ImageChops.offset(dark, 1, 0), ImageChops.offset(dark, 0, 1))
    lee = ImageChops.darker(ImageChops.offset(dark, -1, 0), ImageChops.offset(dark, 0, -1))
    lit = ImageChops.multiply(material, sunward)
    shade = ImageChops.subtract(ImageChops.multiply(material, lee), lit)
    finished = Image.composite(color.point(HIGHLIGHT), color, lit)
    finished = Image.composite(color.point(SHADE), finished, shade)
    finished.putalpha(alpha)
    if outline:
        if outline == "fine":
            # Padding lets the four-neighbor contour reach the tile edge.
            rim = Image.new("L", (alpha.width + 2, alpha.height + 2))
            rim.paste(alpha, (1, 1))
            outer = rim.filter(CROSS).crop((1, 1, alpha.width + 1, alpha.height + 1))
            edge = ImageChops.subtract(outer, alpha).point(FINE_ALPHA)
        else:
            edge = ImageChops.subtract(alpha.filter(ImageFilter.MaxFilter(3)), alpha)
        contour = Image.new("RGBA", tile.size, "#10161b")
        contour.putalpha(edge)
        contour.alpha_composite(finished)
        finished = contour
    result = sprite.copy()
    result.paste(finished, bounds[:2])
    return result
