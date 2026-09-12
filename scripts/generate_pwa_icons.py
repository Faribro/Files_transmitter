#!/usr/bin/env python3
"""
scripts/generate_pwa_icons.py
=============================
Generates crisp, high-resolution, production-grade PWA icons for the
Alliance India Medical Files Dashboard.
Outputs:
- public/icons/icon-192x192.png
- public/icons/icon-512x512.png
- public/icons/icon-maskable-192x192.png
- public/icons/icon-maskable-512x512.png
- public/icons/apple-touch-icon.png
- public/favicon.svg
"""

import os
from PIL import Image, ImageDraw

ICONS_DIR = "/home/azureuser/medical-dashboard/public/icons"
os.makedirs(ICONS_DIR, exist_ok=True)

def draw_medical_icon(size, is_maskable=False):
    # Base image
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Background gradient or rounded rectangle
    margin = int(size * 0.05) if is_maskable else int(size * 0.08)
    radius = int(size * 0.22) if not is_maskable else 0

    # Colors: Dark navy background with vibrant cyan/emerald healthcare gradient
    bg_color = (15, 23, 42, 255) # Slate-900
    cyan = (6, 182, 212, 255)    # Cyan-500
    emerald = (16, 185, 129, 255) # Emerald-500
    white = (255, 255, 255, 255)

    if is_maskable:
        draw.rectangle([0, 0, size, size], fill=bg_color)
    else:
        draw.rounded_rectangle([margin, margin, size - margin, size - margin], radius=radius, fill=bg_color)

    # Glowing subtle border
    if not is_maskable:
        draw.rounded_rectangle([margin, margin, size - margin, size - margin], radius=radius, outline=(30, 41, 59, 255), width=int(size * 0.015))

    # Center Medical Cross + Pulse motif
    cx, cy = size // 2, size // 2
    cross_w = int(size * 0.16)
    cross_h = int(size * 0.44)
    r_cross = int(size * 0.05)

    # Vertical bar of medical cross
    draw.rounded_rectangle(
        [cx - cross_w // 2, cy - cross_h // 2, cx + cross_w // 2, cy + cross_h // 2],
        radius=r_cross,
        fill=cyan
    )
    # Horizontal bar of medical cross
    draw.rounded_rectangle(
        [cx - cross_h // 2, cy - cross_w // 2, cx + cross_h // 2, cy + cross_w // 2],
        radius=r_cross,
        fill=cyan
    )

    # Inner core pulse (emerald glow)
    core_size = int(size * 0.14)
    draw.ellipse(
        [cx - core_size // 2, cy - core_size // 2, cx + core_size // 2, cy + core_size // 2],
        fill=emerald
    )
    # Center white beacon
    center_pt = int(size * 0.06)
    draw.ellipse(
        [cx - center_pt // 2, cy - center_pt // 2, cx + center_pt // 2, cy + center_pt // 2],
        fill=white
    )

    return img

sizes = [
    (192, "icon-192x192.png", False),
    (512, "icon-512x512.png", False),
    (192, "icon-maskable-192x192.png", True),
    (512, "icon-maskable-512x512.png", True),
    (180, "apple-touch-icon.png", False)
]

for sz, fname, maskable in sizes:
    target = os.path.join(ICONS_DIR, fname)
    icon = draw_medical_icon(sz, maskable)
    icon.save(target, "PNG")
    print(f"✓ Generated {target} ({sz}x{sz}, maskable={maskable})")

# Also write SVG favicon to public/favicon.svg
svg_content = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="#0f172a" />
  <rect x="42" y="20" width="16" height="60" rx="6" fill="#06b6d4" />
  <rect x="20" y="42" width="60" height="16" rx="6" fill="#06b6d4" />
  <circle cx="50" cy="50" r="10" fill="#10b981" />
  <circle cx="50" cy="50" r="4" fill="#ffffff" />
</svg>'''

with open("/home/azureuser/medical-dashboard/public/favicon.svg", "w", encoding="utf-8") as f:
    f.write(svg_content)
print("✓ Generated public/favicon.svg")
