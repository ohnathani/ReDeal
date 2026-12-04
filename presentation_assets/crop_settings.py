"""Make a faithful crop of the actual Settings page shown in the browser capture."""
from pathlib import Path
from PIL import Image

folder = Path(__file__).parent / "screenshots"
source = Image.open(folder / "12-settings-desktop.png").convert("RGB")
# The Settings content began below the page's still-visible skeleton in the
# captured viewport. Keep the actual rendered pixels and crop to that content.
crop = source.crop((320, 590, 1092, 840))
crop.save(folder / "12-settings-content.png")
