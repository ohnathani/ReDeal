from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).parent / "rendered"
files = sorted(folder.glob("Slide*.PNG"), key=lambda p: int(p.stem[5:]))
tw, th, caption = 400, 225, 26
sheet = Image.new("RGB", (tw * 4, (th + caption) * ((len(files) + 3) // 4)), "#e9e6f2")
draw = ImageDraw.Draw(sheet)
for i, path in enumerate(files):
    image = Image.open(path).convert("RGB")
    image.thumbnail((tw, th))
    x, y = (i % 4) * tw, (i // 4) * (th + caption)
    sheet.paste(image, (x, y))
    draw.text((x + 8, y + th + 3), f"Slide {path.stem[5:]}", fill="#191522")
sheet.save(folder / "contact-sheet.jpg", quality=94)
