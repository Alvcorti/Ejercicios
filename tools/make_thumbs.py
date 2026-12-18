#!/usr/bin/env python3
"""Small copies of the exercise diagrams for the pages (folder thumbs/), and thumbs/index.js, the list the pages read.

- Each diagram (.jpg/.jpeg/.png/.webp in the main folder) gets copies 480, 640 and 960 pixels wide. The page picks the one
  that fits the screen. The original stays as it is: zoom, download and print keep using it.
- A diagram without copies (just uploaded, or this script hasn't run yet) still works: the page shows the original.
- logo.png gets two light copies for the top bar (96 px) and the home crest (400 px).
- Only new or changed images are processed (the list keeps a fingerprint of each original). Copies of deleted
  diagrams are removed.

Run from the repository folder:  python3 tools/make_thumbs.py      (needs Pillow: pip install pillow)
On GitHub it runs by itself when a diagram is added or changed (.github/workflows/thumbs.yml).
"""
import hashlib, json, os, re, sys
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "thumbs")
INDEX = os.path.join(OUT, "index.js")
WIDTHS = (480, 640, 960)
QUALITY = 80
LOGO, LOGO_SIZES = "logo.png", (96, 400)
DIAGRAM = re.compile(r"\.(jpe?g|png|webp)$", re.I)


def fingerprint(path):
    with open(path, "rb") as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10]


def stem(name):
    return os.path.splitext(name)[0]


def read_index():
    try:
        text = open(INDEX, encoding="utf-8").read()
        text = text[text.index("window.FSC_THUMBS"):]
        return json.loads(text[text.index("{"): text.rindex("}") + 1])
    except (OSError, ValueError):
        return {}


def flat_rgb(im):
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        return bg
    return im.convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    old = read_index()
    index, keep, made = {}, {"index.js"}, 0
    for name in sorted(os.listdir(ROOT)):
        path = os.path.join(ROOT, name)
        if not os.path.isfile(path) or not DIAGRAM.search(name):
            continue
        v = fingerprint(path)
        if name == LOGO:
            files = [f"logo-{w}.png" for w in LOGO_SIZES]
            keep.update(files)
            if old.get(name, {}).get("v") != v or not all(os.path.exists(os.path.join(OUT, f)) for f in files):
                im = Image.open(path); im.load(); im = im.convert("RGBA")
                for w, f in zip(LOGO_SIZES, files):
                    t = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
                    t.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, f), optimize=True)
                    made += 1
            index[name] = {"v": v, "s": list(LOGO_SIZES)}
            continue
        try:
            im = Image.open(path); im.load()
        except Exception as e:                      # not an image after all: leave it alone
            print(f"skip {name}: {e}", file=sys.stderr)
            continue
        im = flat_rgb(im)
        sizes = [w for w in WIDTHS if w < im.width]
        if not sizes:                               # already small: the page shows the original
            continue
        files = [f"{stem(name)}-{w}.jpg" for w in sizes]
        keep.update(files)
        prev = old.get(name, {})
        if prev.get("v") != v or prev.get("s") != sizes or not all(os.path.exists(os.path.join(OUT, f)) for f in files):
            for w, f in zip(sizes, files):
                t = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
                t.save(os.path.join(OUT, f), "JPEG", quality=QUALITY, optimize=True, progressive=True)
                made += 1
        index[name] = {"w": im.width, "h": im.height, "v": v, "s": sizes}
    removed = 0
    for f in os.listdir(OUT):
        if f not in keep:
            os.remove(os.path.join(OUT, f)); removed += 1
    body = "{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(index[k], sort_keys=True, separators=(",", ":")) for k in sorted(index)) + "\n}"
    with open(INDEX, "w", encoding="utf-8") as fh:
        fh.write("// Made by tools/make_thumbs.py: small copies of each diagram (thumbs/). Don't edit by hand.\n")
        fh.write("// name: { w, h: size of the original, v: fingerprint of the original, s: widths of the copies }\n")
        fh.write("window.FSC_THUMBS = " + body + ";\n")
    print(f"{len(index)} images listed · {made} copies made · {removed} old copies removed")


if __name__ == "__main__":
    main()
