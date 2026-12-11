import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SRC_LOGO = r"C:\Users\saidivyaa6\.gemini\antigravity\brain\c2484e03-0004-4f9a-95ae-790925a96639\.user_uploaded\media_1792315108797_d6428092.png"
ASSETS_DIR = r"C:\Users\saidivyaa6\OneDrive\Desktop\MutaPrimer\muta-primer-mobile\assets"
DIST_DIR = r"C:\Users\saidivyaa6\OneDrive\Desktop\MutaPrimer\muta-primer-mobile\dist"

os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(DIST_DIR, exist_ok=True)

def generate_assets():
    # 1. Load source image
    src_img = Image.open(SRC_LOGO).convert('RGBA')

    # 2. Get trimmed bounding box
    gray = src_img.convert('L')
    inv = gray.point(lambda p: 255 if p < 250 else 0)
    bbox = inv.getbbox()
    cropped = src_img.crop(bbox) # 366 x 338

    # Add a small padding to cropped
    pad = 12
    cw, ch = cropped.size
    padded_w = cw + pad * 2
    padded_h = ch + pad * 2
    padded = Image.new('RGBA', (padded_w, padded_h), (255, 255, 255, 255))
    padded.paste(cropped, (pad, pad))

    # 3. Create Square Master Icon (1024x1024)
    # Professional white card with subtle rounded rectangle and soft drop shadow
    size = 1024
    master_icon = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    draw_master = ImageDraw.Draw(master_icon)

    # Scale the logo to occupy ~74% of the canvas
    target_content_size = int(size * 0.74)
    scale = target_content_size / max(padded_w, padded_h)
    new_w = int(padded_w * scale)
    new_h = int(padded_h * scale)
    scaled_logo = padded.resize((new_w, new_h), Image.Resampling.LANCZOS)

    # Paste centered
    paste_x = (size - new_w) // 2
    paste_y = (size - new_h) // 2
    master_icon.paste(scaled_logo, (paste_x, paste_y), scaled_logo)

    # Save icon.png
    icon_path = os.path.join(ASSETS_DIR, "icon.png")
    master_icon.save(icon_path, format="PNG")
    print(f"Saved: {icon_path}")

    # 4. Create Favicons (64x64, 32x32, 16x16)
    fav64 = master_icon.resize((64, 64), Image.Resampling.LANCZOS)
    fav_path = os.path.join(ASSETS_DIR, "favicon.png")
    fav64.save(fav_path, format="PNG")
    print(f"Saved: {fav_path}")

    # Dist favicons
    dist_fav_ico = os.path.join(DIST_DIR, "favicon.ico")
    fav64.save(dist_fav_ico, format="ICO")
    dist_fav_png = os.path.join(DIST_DIR, "favicon.png")
    fav64.save(dist_fav_png, format="PNG")
    print(f"Saved: {dist_fav_ico} & {dist_fav_png}")

    # 5. Android Foreground & Splash
    fg = master_icon.resize((512, 512), Image.Resampling.LANCZOS)
    fg.save(os.path.join(ASSETS_DIR, "android-icon-foreground.png"), format="PNG")
    fg.save(os.path.join(ASSETS_DIR, "splash-icon.png"), format="PNG")

    # 6. Create 1200x630 Open Graph Banner for WhatsApp & Social Media
    og_w, og_h = 1200, 630
    og = Image.new('RGBA', (og_w, og_h), (13, 27, 42, 255)) # Deep navy
    draw_og = ImageDraw.Draw(og)

    # Decorative background grid lines
    for x in range(0, og_w, 40):
        draw_og.line([(x, 0), (x, og_h)], fill=(22, 43, 68, 50), width=1)
    for y in range(0, og_h, 40):
        draw_og.line([(0, y), (og_w, y)], fill=(22, 43, 68, 50), width=1)

    # Left: White Card container for the Logo
    card_size = 440
    card_x = 75
    card_y = (og_h - card_size) // 2

    # Card drop shadow
    shadow = Image.new('RGBA', (card_size + 20, card_size + 20), (0, 0, 0, 80))
    # Draw White card
    draw_og.rounded_rectangle([card_x, card_y, card_x + card_size, card_y + card_size], radius=28, fill=(255, 255, 255, 255), outline=(42, 74, 112, 255), width=2)

    # Paste logo inside card
    logo_in_card_size = int(card_size * 0.82)
    scale_c = logo_in_card_size / max(padded_w, padded_h)
    lw = int(padded_w * scale_c)
    lh = int(padded_h * scale_c)
    logo_in_card = padded.resize((lw, lh), Image.Resampling.LANCZOS)
    og.paste(logo_in_card, (card_x + (card_size - lw) // 2, card_y + (card_size - lh) // 2), logo_in_card)

    # Right: Professional Typography & Metadata
    tx = 570
    ty = 135

    # Badge: "BIOINFORMATICS PCR ASSAY"
    draw_og.rounded_rectangle([tx, ty, tx + 240, ty + 36], radius=8, fill=(0, 212, 180, 35), outline=(0, 212, 180, 180), width=1)
    draw_og.text((tx + 14, ty + 9), "BIOINFORMATICS SUITE", fill=(0, 212, 180, 255))

    # Main Brand Name
    draw_og.text((tx, ty + 55), "Muta-Primer", fill=(232, 240, 250, 255))

    # Tagline
    draw_og.text((tx, ty + 155), "Mutation-Aware PCR Primer Design Engine", fill=(139, 168, 200, 255))
    draw_og.text((tx, ty + 195), "Thermodynamics | Dimer Matrices | 2D Secondary Folding", fill=(74, 96, 128, 255))

    # Features Row
    pills = [
        ("Nearest-Neighbor dG", (229, 115, 115, 255)),
        ("Dimer Heatmap Matrix", (255, 183, 77, 255)),
        ("Global Population 94%", (0, 212, 180, 255)),
    ]
    px = tx
    py = ty + 250
    for label, col in pills:
        draw_og.rounded_rectangle([px, py, px + 175, py + 34], radius=6, fill=(17, 34, 54, 255), outline=(30, 52, 80, 255), width=1)
        draw_og.text((px + 10, py + 8), label, fill=col)
        px += 188

    # Live URL footer
    draw_og.text((tx, ty + 310), "muta-primer-mobile.vercel.app", fill=(61, 142, 240, 255))

    # Save og-image
    og_dist = os.path.join(DIST_DIR, "og-image.png")
    og.save(og_dist, format="PNG")
    og_assets = os.path.join(ASSETS_DIR, "og-image.png")
    og.save(og_assets, format="PNG")
    print(f"Saved: {og_dist} & {og_assets}")

if __name__ == '__main__':
    generate_assets()
