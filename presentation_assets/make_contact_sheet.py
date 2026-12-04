from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).parent / "screenshots"
files = sorted(folder.glob("*.png"))
tile_w, tile_h, caption_h = 360, 250, 30
sheet = Image.new("RGB", (tile_w * 3, (tile_h + caption_h) * ((len(files) + 2) // 3)), "#e9e6f2")
draw = ImageDraw.Draw(sheet)
for i, path in enumerate(files):
    image = Image.open(path).convert("RGB")
    image.thumbnail((tile_w, tile_h))
    x, y = (i % 3) * tile_w, (i // 3) * (tile_h + caption_h)
    sheet.paste(image, (x, y))
    draw.text((x + 8, y + tile_h + 4), path.name, fill="#191522")
sheet.save(folder / "contact-sheet.jpg", quality=90)
