"""
make_thumbs.py — Generate two output sizes for every photo in photos/.

Outputs:
  photos_thumb/{name}.jpg    — 400 px wide max, JPEG quality 75  (map popups / list cards)
  photos_display/{name}.jpg  — 1600 px wide max, JPEG quality 80 (lightbox / detail view)

Aspect ratio is always preserved; images are never scaled UP.
Run from the chicleana project root:
  python make_thumbs.py
"""
from PIL import Image
import os

SRC      = os.path.join(os.path.dirname(__file__), 'photos')
DST_THUMB   = os.path.join(os.path.dirname(__file__), 'photos_thumb')
DST_DISPLAY = os.path.join(os.path.dirname(__file__), 'photos_display')

os.makedirs(DST_THUMB,   exist_ok=True)
os.makedirs(DST_DISPLAY, exist_ok=True)

# Discover all JPEG files automatically
photos = sorted(
    f for f in os.listdir(SRC)
    if f.lower().endswith('.jpg')
)

if not photos:
    print(f'No .jpg files found in {SRC} — nothing to do.')
else:
    print(f'Processing {len(photos)} photo(s)...\n')
    for fname in photos:
        src_path = os.path.join(SRC, fname)
        try:
            orig_kb = os.path.getsize(src_path) // 1024

            with Image.open(src_path) as img:
                orig_w, orig_h = img.size

                # --- thumbnail (400 px wide max) ---
                scale_t = min(1.0, 400 / orig_w)
                t_w = round(orig_w * scale_t)
                t_h = round(orig_h * scale_t)
                thumb = img.resize((t_w, t_h), Image.LANCZOS)
                thumb_path = os.path.join(DST_THUMB, fname)
                thumb.save(thumb_path, 'JPEG', quality=75, optimize=True)
                thumb_kb = os.path.getsize(thumb_path) // 1024

                # --- display (1600 px wide max) ---
                scale_d = min(1.0, 1600 / orig_w)
                d_w = round(orig_w * scale_d)
                d_h = round(orig_h * scale_d)
                display = img.resize((d_w, d_h), Image.LANCZOS)
                display_path = os.path.join(DST_DISPLAY, fname)
                display.save(display_path, 'JPEG', quality=80, optimize=True)
                display_kb = os.path.getsize(display_path) // 1024

            print(f'  {fname}:  {orig_kb} KB  ->  thumb {thumb_kb} KB  /  display {display_kb} KB')
        except Exception as exc:
            print(f'  {fname}: ERROR — {exc}')

    print('\nDone.')
