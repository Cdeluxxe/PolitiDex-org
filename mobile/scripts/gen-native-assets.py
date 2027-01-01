#!/usr/bin/env python3
"""Generate native iOS & Android icons and splash screens from existing PolitiDex brand assets.
Reads from ../assets/ (read-only — never modifies the committed PDX logo or brand files)."""
import os
import shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(ROOT)
ASSETS = os.path.join(REPO, "assets")
BG_HEX = (10, 15, 30, 255)  # #0a0f1e

mark = Image.open(os.path.join(ASSETS, "pdx-mark-512.png")).convert("RGBA")
maskable = Image.open(os.path.join(ASSETS, "pdx-mark-maskable-512.png")).convert("RGBA")
wordmark = Image.open(os.path.join(ASSETS, "politidex-wordmark.png")).convert("RGBA")

# Copy mark for bundled offline fallback page
os.makedirs(os.path.join(ROOT, "www"), exist_ok=True)
shutil.copyfile(os.path.join(ASSETS, "pdx-mark-192.png"), os.path.join(ROOT, "www", "pdx-mark.png"))

def save_square(src, size, out_path, opaque=False):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    resized = src.resize((size, size), Image.Resampling.LANCZOS)
    if opaque:
        bg = Image.new("RGBA", (size, size), BG_HEX)
        bg.alpha_composite(resized)
        bg.convert("RGB").save(out_path, "PNG")
    else:
        resized.save(out_path, "PNG")

def save_splash(w, h, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    canvas = Image.new("RGBA", (w, h), BG_HEX)
    min_dim = min(w, h)
    icon_size = max(96, int(min_dim * 0.28))
    icon = mark.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    wm_w = max(140, int(min_dim * 0.44))
    wm_h = max(40, int(wm_w * wordmark.height / wordmark.width))
    wm = wordmark.resize((wm_w, wm_h), Image.Resampling.LANCZOS)
    gap = max(16, int(min_dim * 0.03))
    total_h = icon_size + gap + wm_h
    top = (h - total_h) // 2
    canvas.alpha_composite(icon, ((w - icon_size) // 2, top))
    canvas.alpha_composite(wm, ((w - wm_w) // 2, top + icon_size + gap))
    canvas.convert("RGB").save(out_path, "PNG")

# 1. Android icons + splashes (if android/ exists)
android_res = os.path.join(ROOT, "android", "app", "src", "main", "res")
if os.path.isdir(android_res):
    densities = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }
    for folder, (legacy_sz, fg_sz) in densities.items():
        d = os.path.join(android_res, folder)
        save_square(maskable, legacy_sz, os.path.join(d, "ic_launcher.png"), opaque=True)
        save_square(maskable, legacy_sz, os.path.join(d, "ic_launcher_round.png"), opaque=True)
        # Adaptive foreground with safe padding
        fg = Image.new("RGBA", (fg_sz, fg_sz), (0, 0, 0, 0))
        inner = int(fg_sz * 0.62)
        m = mark.resize((inner, inner), Image.Resampling.LANCZOS)
        fg.alpha_composite(m, ((fg_sz - inner) // 2, (fg_sz - inner) // 2))
        os.makedirs(d, exist_ok=True)
        fg.save(os.path.join(d, "ic_launcher_foreground.png"), "PNG")

    splashes = {
        "drawable": (480, 800),
        "drawable-port-mdpi": (320, 480),
        "drawable-port-hdpi": (480, 800),
        "drawable-port-xhdpi": (720, 1280),
        "drawable-port-xxhdpi": (960, 1600),
        "drawable-port-xxxhdpi": (1280, 1920),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
    }
    for folder, (w, h) in splashes.items():
        save_splash(w, h, os.path.join(android_res, folder, "splash.png"))

# 2. iOS AppIcon + Splash (if ios/ exists)
ios_assets = os.path.join(ROOT, "ios", "App", "App", "Assets.xcassets")
if os.path.isdir(ios_assets):
    save_square(maskable, 1024, os.path.join(ios_assets, "AppIcon.appiconset", "AppIcon-512@2x.png"), opaque=True)
    for name in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]:
        save_splash(2732, 2732, os.path.join(ios_assets, "Splash.imageset", name))

print("Generated native icons and splash screens cleanly from existing brand assets.")
