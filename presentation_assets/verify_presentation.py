"""Check slide count, note parts, embedded text and final deliverables."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree
import re

root = Path(__file__).resolve().parents[1]
pptx = root / "ReDeal_Project_Presentation.pptx"
ns = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
with ZipFile(pptx) as archive:
    names = archive.namelist()
    slides = sorted((n for n in names if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),
                    key=lambda n: int(re.search(r"slide(\d+)", n).group(1)))
    notes = sorted((n for n in names if re.fullmatch(r"ppt/notesSlides/notesSlide\d+\.xml", n)),
                   key=lambda n: int(re.search(r"notesSlide(\d+)", n).group(1)))
    assert len(slides) == 16, f"Slide count: {len(slides)}"
    assert len(notes) == 16, f"Notes slide count: {len(notes)}"
    all_text = []
    for slide_path in slides:
        tree = ElementTree.fromstring(archive.read(slide_path))
        values = [x.text or "" for x in tree.findall(".//a:t", ns)]
        assert values, f"No text on {slide_path}"
        all_text.extend(values)
    note_text = []
    for note_path in notes:
        tree = ElementTree.fromstring(archive.read(note_path))
        values = [x.text or "" for x in tree.findall(".//a:t", ns)]
        note_text.append(" ".join(values))
    assert all(len(note.split()) >= 20 for note in note_text), "At least one slide note is missing/too short"
    assert "No real payment processing" in " ".join(all_text)
    assert "PLANNED / FUTURE OPPORTUNITIES" in " ".join(all_text)
    assert "university" in " ".join(all_text).lower()

required = [
    pptx,
    root / "PRESENTATION_CONTENT.md",
    root / "presentation_assets" / "screenshots",
    root / "presentation_assets" / "diagrams" / "problem-to-solution.svg",
    root / "presentation_assets" / "diagrams" / "user-journey.svg",
    root / "presentation_assets" / "diagrams" / "architecture.svg",
    root / "presentation_assets" / "rendered",
]
for path in required:
    assert path.exists(), f"Missing deliverable: {path}"

print(f"PASS: {len(slides)} slides, {len(notes)} speaker-note sections, {len(all_text)} text runs.")
print(f"PPTX: {pptx.stat().st_size:,} bytes")
print(f"Rendered slide PNGs: {len(list((root / 'presentation_assets' / 'rendered').glob('Slide*.PNG')))}")
print(f"Screenshots: {len(list((root / 'presentation_assets' / 'screenshots').glob('*.png')))}")
print(f"Diagrams: {len(list((root / 'presentation_assets' / 'diagrams').glob('*.svg')))}")
