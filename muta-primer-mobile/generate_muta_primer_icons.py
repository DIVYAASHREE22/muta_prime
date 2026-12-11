import os
import math
from PIL import Image, ImageDraw, ImageFont

ASSETS_DIR = r"C:\Users\saidivyaa6\OneDrive\Desktop\MutaPrimer\muta-primer-mobile\assets"
DIST_DIR = r"C:\Users\saidivyaa6\OneDrive\Desktop\MutaPrimer\muta-primer-mobile\dist"

os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(DIST_DIR, exist_ok=True)

def create_muta_primer_icon(size=1024):
    """
    Creates a high-resolution, modern bioinformatics icon:
    - Deep space navy background with soft radial gradient
    - Stylized glowing DNA double helix with color-coded Watson-Crick base-pairing rungs
    - Golden PCR primer annealing indicator
    - Professional scientific rounded app icon
    """
    img = Image.new('RGBA', (size, size), (13, 27, 42, 255)) # #0D1B2A
    draw = ImageDraw.Draw(img)

    # 1. Subtle radial backdrop glow
    cx, cy = size // 2, size // 2
    for r in range(size // 2, 0, -8):
        alpha = int(25 * (1 - r / (size // 2)))
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(22, 43, 68, alpha))

    # 2. Draw stylized DNA Double Helix
    # Helix curve parameters
    num_rungs = 12
    helix_height = size * 0.72
    start_y = (size - helix_height) / 2
    step_y = helix_height / num_rungs
    amplitude = size * 0.24

    # Colors modeled after Resistome / MutaPrimer
    rose_red = (229, 115, 115, 255)    # G=C
    amber_orange = (255, 183, 77, 255) # A=T
    butter_yellow = (255, 241, 118, 255)
    teal_cyan = (0, 212, 180, 255)
    cobalt_blue = (61, 142, 240, 255)

    strand1_pts = []
    strand2_pts = []

    for i in range(num_rungs + 1):
        y = start_y + i * step_y
        angle = (i / num_rungs) * (2.8 * math.pi)
        x1 = cx + amplitude * math.sin(angle)
        x2 = cx - amplitude * math.sin(angle)

        strand1_pts.append((x1, y))
        strand2_pts.append((x2, y))

        # Rungs (hydrogen bonds)
        if i < num_rungs:
            mid_y = y + step_y / 2
            mid_angle = ((i + 0.5) / num_rungs) * (2.8 * math.pi)
            rx1 = cx + amplitude * math.sin(mid_angle)
            rx2 = cx - amplitude * math.sin(mid_angle)

            # Alternate base colors
            rung_color = rose_red if i % 2 == 0 else amber_orange
            # Draw rung
            draw.line([(rx1, mid_y), (rx2, mid_y)], fill=rung_color, width=max(4, int(size * 0.014)))

            # Node beads
            r_node = int(size * 0.02)
            draw.ellipse([rx1 - r_node, mid_y - r_node, rx1 + r_node, mid_y + r_node], fill=teal_cyan)
            draw.ellipse([rx2 - r_node, mid_y - r_node, rx2 + r_node, mid_y + r_node], fill=cobalt_blue)

    # Draw continuous backbone strands
    for i in range(len(strand1_pts) - 1):
        draw.line([strand1_pts[i], strand1_pts[i + 1]], fill=teal_cyan, width=max(6, int(size * 0.022)))
        draw.line([strand2_pts[i], strand2_pts[i + 1]], fill=cobalt_blue, width=max(6, int(size * 0.022)))

    # 3. PCR Primer Annealing Overlay Arrow on Strand 1
    # Draw glowing golden primer bar highlighting targeted locus
    p_start_idx = 4
    p_end_idx = 8
    primer_pts = strand1_pts[p_start_idx:p_end_idx + 1]
    for i in range(len(primer_pts) - 1):
        # Outer glow
        draw.line([primer_pts[i], primer_pts[i + 1]], fill=(255, 215, 0, 180), width=max(12, int(size * 0.042)))
        # Inner core
        draw.line([primer_pts[i], primer_pts[i + 1]], fill=(255, 255, 220, 255), width=max(6, int(size * 0.02)))

    # 4. Outer rounded border frame
    border_w = max(4, int(size * 0.015))
    draw.rounded_rectangle([border_w, border_w, size - border_w, size - border_w], radius=int(size * 0.22), outline=(42, 74, 112, 255), width=border_w)

    return img

def create_og_banner(icon_img, width=1200, height=630):
    """
    Creates a 1200x630 Open Graph preview image for WhatsApp / Twitter / LinkedIn sharing.
    """
    bg = Image.new('RGBA', (width, height), (13, 27, 42, 255))
    draw = ImageDraw.Draw(bg)

    # Decorative background grid lines
    for x in range(0, width, 50):
        draw.line([(x, 0), (x, height)], fill=(22, 43, 68, 60), width=1)
    for y in range(0, height, 50):
        draw.line([(0, y), (width, y)], fill=(22, 43, 68, 60), width=1)

    # Resize icon and paste on left
    icon_size = 400
    resized_icon = icon_img.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    bg.paste(resized_icon, (80, (height - icon_size) // 2), resized_icon)

    # Right side: Professional Typography
    tx = 530
    ty = 130

    # Draw Title badge
    draw.rounded_rectangle([tx, ty, tx + 175, ty + 36], radius=8, fill=(0, 212, 180, 40), outline=(0, 212, 180, 140), width=1)
    draw.text((tx + 14, ty + 9), "BIOINFORMATICS", fill=(0, 212, 180, 255))

    # Main Title
    draw.text((tx, ty + 50), "Muta-Primer", fill=(232, 240, 250, 255))

    # Tagline
    draw.text((tx, ty + 155), "Mutation-Aware PCR Primer Design Engine", fill=(139, 168, 200, 255))
    draw.text((tx, ty + 195), "Thermodynamic delta-G | Dimers | Dot-Bracket 2D Structure", fill=(74, 96, 128, 255))

    # 3 Feature Pills
    pills = [
        ("Nearest-Neighbor dG", (229, 115, 115, 255)),
        ("Dimer Heatmap Matrix", (255, 183, 77, 255)),
        ("Global Population 94%", (0, 212, 180, 255)),
    ]
    px = tx
    py = ty + 260
    for label, col in pills:
        draw.rounded_rectangle([px, py, px + 170, py + 34], radius=6, fill=(17, 34, 54, 255), outline=(30, 52, 80, 255), width=1)
        draw.text((px + 12, py + 8), label, fill=col)
        px += 185

    return bg

if __name__ == '__main__':
    print("Generating Muta-Primer branding and logo assets...")
    master_icon = create_muta_primer_icon(1024)

    # Save master icon.png
    icon_path = os.path.join(ASSETS_DIR, "icon.png")
    master_icon.save(icon_path, format="PNG")
    print(f"  -> Saved {icon_path}")

    # Save favicon.png (64x64)
    fav = master_icon.resize((64, 64), Image.Resampling.LANCZOS)
    fav_path = os.path.join(ASSETS_DIR, "favicon.png")
    fav.save(fav_path, format="PNG")
    print(f"  -> Saved {fav_path}")

    # Save in dist/ as well
    dist_fav = os.path.join(DIST_DIR, "favicon.ico")
    fav.save(dist_fav, format="ICO")
    dist_fav_png = os.path.join(DIST_DIR, "favicon.png")
    fav.save(dist_fav_png, format="PNG")
    print(f"  -> Saved {dist_fav} and {dist_fav_png}")

    # Save android adaptive icons
    fg = master_icon.resize((512, 512), Image.Resampling.LANCZOS)
    fg.save(os.path.join(ASSETS_DIR, "android-icon-foreground.png"), format="PNG")
    fg.save(os.path.join(ASSETS_DIR, "splash-icon.png"), format="PNG")

    # Generate 1200x630 Open Graph social preview for WhatsApp
    og_img = create_og_banner(master_icon)
    og_path_dist = os.path.join(DIST_DIR, "og-image.png")
    og_img.save(og_path_dist, format="PNG")
    og_path_assets = os.path.join(ASSETS_DIR, "og-image.png")
    og_img.save(og_path_assets, format="PNG")
    print(f"  -> Saved Open Graph banner {og_path_dist}")

    print("All branding assets generated successfully!")
