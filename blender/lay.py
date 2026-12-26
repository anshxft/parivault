"""Lays the glass bars on white, with a soft blue shadow under them. Usage: python lay.py <in dir> <out dir>

The site multiplies the film with the page, so white becomes the page. Browsers disagree about the colours of a video, and some show
white as a light grey, which would be a square around the bars. So the site also brightens the film by LIFT, which turns that grey into
white, and everything but white is made that much darker here.
"""
import pathlib
import sys

import numpy as np
from PIL import Image

PAGE = (255, 255, 255)
SHADE = (157, 181, 239)
LIFT = 1.1  # brightness() of .afloat in web/src/index.css


def shadow(size):
    """An ellipse that fades to nothing well before the edge of the picture."""
    y, x = np.mgrid[0:size, 0:size] / size
    away = ((x - 0.5) / 0.4) ** 2 + ((y - 0.9) / 0.062) ** 2
    return np.clip(1 - away, 0, 1) ** 1.6 * 0.5


def leave_room(picture):
    """Darkens by LIFT, less and less towards white, so that white stays white."""
    white = (picture.min(axis=2, keepdims=True) / 255) ** 6
    return picture / LIFT * (1 - white) + picture * white


def main():
    source, out = map(pathlib.Path, sys.argv[1:3])
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted(source.glob("*.png")):
        bars = np.asarray(Image.open(path).convert("RGBA")).astype(float)
        dark = shadow(bars.shape[0])[..., None]
        ground = np.array(PAGE) * (1 - dark) + np.array(SHADE) * dark
        alpha = bars[..., 3:] / 255
        Image.fromarray(np.rint(leave_room(bars[..., :3] * alpha + ground * (1 - alpha))).astype("uint8")).save(out / path.name)


main()
