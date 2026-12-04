"""Build the editable ReDeal project presentation with python-pptx."""

from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE / ".pptx-libs"))

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt


OUT = ROOT / "ReDeal_Project_Presentation.pptx"
SHOT = HERE / "screenshots"
DIAGRAMS = HERE / "diagrams"
DIAGRAMS.mkdir(exist_ok=True)

W, H = 13.333, 7.5
VIOLET = "5E17EB"
VIOLET_DARK = "321078"
VIOLET_LIGHT = "8755F5"
LAVENDER = "EEE7FF"
LAVENDER_SOFT = "F8F5FF"
BG = "F7F6FA"
WHITE = "FFFFFF"
INK = "191522"
SECONDARY = "6B6675"
BORDER = "EAE7F0"
MINT = "20C997"
YELLOW = "FFC857"
SUCCESS = "16865F"
FONT = "Aptos"


def rgb(hex_value):
    return RGBColor.from_string(hex_value)


prs = Presentation()
prs.slide_width = Inches(W)
prs.slide_height = Inches(H)
prs.core_properties.title = "ReDeal — A Second-Hand Marketplace Platform"
prs.core_properties.subject = "CMSC 3 university project presentation"
prs.core_properties.author = "ReDeal Project Team"
prs.core_properties.keywords = "ReDeal, marketplace, second-hand, CMSC 3"
blank = prs.slide_layouts[6]


def shape(slide, x, y, w, h, fill, radius=True, line=None, transparency=0):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    obj = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    obj.fill.solid()
    obj.fill.fore_color.rgb = rgb(fill)
    if transparency:
        obj.fill.transparency = transparency
    if line:
        obj.line.color.rgb = rgb(line)
        obj.line.width = Pt(0.8)
    else:
        obj.line.fill.background()
    return obj


def circle(slide, x, y, size, fill, line=None):
    obj = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(size), Inches(size))
    obj.fill.solid()
    obj.fill.fore_color.rgb = rgb(fill)
    if line:
        obj.line.color.rgb = rgb(line)
    else:
        obj.line.fill.background()
    return obj


def text(slide, value, x, y, w, h, size=16, color=INK, bold=False,
         align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, font=FONT, margin=0,
         italic=False, fit=False, line_spacing=1.08):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = Inches(margin)
    tf.margin_right = Inches(margin)
    tf.margin_top = Inches(margin)
    tf.margin_bottom = Inches(margin)
    tf.vertical_anchor = valign
    for idx, line in enumerate(str(value).split("\n")):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_before = Pt(0)
        p.space_after = Pt(2)
        p.line_spacing = line_spacing
        run = p.add_run()
        run.text = line
        run.font.name = font
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.italic = italic
        run.font.color.rgb = rgb(color)
    if fit:
        tf.fit_text(font_family=font, max_size=size)
    return box


def paragraph_list(slide, items, x, y, w, h, size=14, color=INK, gap=8,
                   bullet_color=VIOLET, line_height=1.05):
    # Each bullet is a separate native text group so it remains easy to edit.
    yy = y
    for item in items:
        if isinstance(item, tuple):
            head, body = item
            circle(slide, x, yy + 0.10, 0.10, bullet_color)
            text(slide, head, x + 0.22, yy, w - 0.22, 0.24, size, INK, True)
            text(slide, body, x + 0.22, yy + 0.25, w - 0.22, 0.48, size - 1, SECONDARY,
                 line_spacing=line_height)
            yy += 0.25 + 0.46 + gap / 72
        else:
            circle(slide, x, yy + 0.10, 0.09, bullet_color)
            text(slide, item, x + 0.2, yy, w - 0.2, 0.46, size, color, line_spacing=line_height)
            yy += 0.42 + gap / 72


def bg(slide, color=BG):
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(color)


def common(slide, n, title, kicker, subtitle=None):
    bg(slide)
    text(slide, kicker.upper(), 0.58, 0.33, 4.6, 0.24, 9, VIOLET, True)
    text(slide, title, 0.58, 0.63, 12.1, 0.55, 27, INK, True)
    if subtitle:
        text(slide, subtitle, 0.60, 1.25, 11.8, 0.38, 12, SECONDARY)
    shape(slide, 0.58, 7.12, 12.18, 0.012, BORDER, False)
    text(slide, "ReDeal  ·  CMSC 3", 0.60, 7.20, 2.6, 0.16, 8, SECONDARY)
    text(slide, f"{n:02d}  /  16", 11.74, 7.19, 0.95, 0.18, 8, SECONDARY, align=PP_ALIGN.RIGHT)


def notes(slide, value):
    slide.notes_slide.notes_text_frame.text = value


def picture(slide, filename, x, y, w, h, label=None, border=True):
    path = SHOT / filename
    if border:
        shape(slide, x - 0.035, y - 0.035, w + 0.07, h + 0.07, WHITE, True, BORDER)
    img = slide.shapes.add_picture(str(path), Inches(x), Inches(y), width=Inches(w), height=Inches(h))
    if label:
        shape(slide, x + 0.10, y + h - 0.36, min(2.7, w - 0.2), 0.26, INK, True, transparency=12)
        text(slide, label, x + 0.2, y + h - 0.32, min(2.55, w - 0.4), 0.16, 8, WHITE, True)
    return img


def card(slide, x, y, w, h, title, body, accent=VIOLET, number=None):
    shape(slide, x, y, w, h, WHITE, True, BORDER)
    shape(slide, x, y, 0.055, h, accent, False)
    xx = x + 0.23
    if number:
        circle(slide, xx, y + 0.22, 0.38, LAVENDER)
        text(slide, str(number), xx, y + 0.31, 0.38, 0.16, 11, VIOLET, True, PP_ALIGN.CENTER)
        xx += 0.52
    text(slide, title, xx, y + 0.22, w - (xx - x) - 0.18, 0.34, 15, INK, True)
    text(slide, body, x + 0.23, y + 0.69, w - 0.46, h - 0.83, 11, SECONDARY, line_spacing=1.06)


def arrow(slide, x1, y1, x2, y2, color=VIOLET, width=2):
    conn = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    conn.line.color.rgb = rgb(color)
    conn.line.width = Pt(width)
    conn.line.end_arrowhead = True
    return conn


# 01 — Cover
s = prs.slides.add_slide(blank)
bg(s, VIOLET_DARK)
circle(s, 9.55, -1.5, 5.1, VIOLET)
circle(s, 10.8, 4.6, 3.4, "49209F")
circle(s, 8.7, 5.6, 1.6, "7040D2")
shape(s, 0.68, 0.55, 0.50, 0.50, WHITE)
text(s, "R", 0.68, 0.62, 0.50, 0.27, 18, VIOLET, True, PP_ALIGN.CENTER)
text(s, "ReDeal", 1.31, 0.58, 2.2, 0.36, 22, WHITE, True)
text(s, "A SECOND-HAND MARKETPLACE PLATFORM", 0.77, 1.55, 6.7, 0.28, 10, "D7C7FF", True)
text(s, "Good finds.\nA smarter second life.", 0.74, 1.98, 7.7, 1.53, 37, WHITE, True, line_spacing=0.95)
text(s, "A university project exploring a clearer way to discover,\nlist and discuss pre-owned goods.", 0.78, 3.78, 6.4, 0.72, 16, "E6DFFF", line_spacing=1.14)
shape(s, 0.79, 5.07, 6.15, 0.015, "A987F4", False)
text(s, "CMSC 3  ·  University project", 0.81, 5.32, 4.9, 0.28, 12, WHITE, True)
text(s, "Presenters:  [Team members]     University:  [University name]", 0.81, 5.77, 6.9, 0.31, 10, "D7C7FF")
shape(s, 8.37, 1.55, 4.08, 3.65, WHITE, True)
picture(s, "01-homepage-desktop.png", 8.48, 1.68, 3.86, 2.36, border=False)
text(s, "Find a listing.\nMake a better deal.", 8.75, 4.25, 3.2, 0.65, 17, INK, True, align=PP_ALIGN.CENTER)
text(s, "BUY BETTER. SELL SMARTER. REDEAL.", 0.81, 6.81, 5.5, 0.24, 9, "D7C7FF", True)
text(s, "01 / 16", 11.88, 6.81, 0.65, 0.2, 9, "D7C7FF", align=PP_ALIGN.RIGHT)
notes(s, "Introduce ReDeal as a university project: a second-hand marketplace interface built around browsing, listing and buyer–seller communication. The cover intentionally leaves team and university names as editable placeholders because those details were not included in the brief.")


# 02 — Overview
s = prs.slides.add_slide(blank)
common(s, 2, "A focused path from browsing to a deal", "Project overview",
       "ReDeal brings second-hand discovery, seller contact and listing creation into one responsive web experience.")
card(s, 0.62, 2.02, 3.86, 2.0, "Browse", "Explore a seeded catalog, search by keywords, narrow by category or condition, and sort results.", VIOLET, 1)
card(s, 4.74, 2.02, 3.86, 2.0, "Connect", "Open product details, save a listing, add it to a prototype cart, or contact the seller.", MINT, 2)
card(s, 8.86, 2.02, 3.86, 2.0, "Sell", "Create a listing with its title, price, category, condition and description.", "F0B83D", 3)
shape(s, 0.64, 4.48, 12.0, 1.45, LAVENDER_SOFT)
text(s, "THE PROJECT TODAY", 0.91, 4.76, 2.0, 0.22, 9, VIOLET, True)
text(s, "A static multi-page frontend prototype", 0.91, 5.11, 5.2, 0.33, 18, INK, True)
text(s, "Guest/demo state runs in the browser. Supabase-backed account and marketplace data can be enabled with project configuration and schema.",
     6.55, 4.87, 5.45, 0.78, 12, SECONDARY, line_spacing=1.12)
notes(s, "The site is not a production marketplace service. Its public pages and guest/demo browsing work without Supabase. Account data, listing storage and messaging can use Supabase when the project is configured. In guest/demo flows, selected state is browser-local and message replies are simulated.")


# 03 — Problem
s = prs.slides.add_slide(blank)
common(s, 3, "Second-hand shopping can feel fragmented", "The problem",
       "These are the project’s design motivations—not measured market findings.")
problems = [
    ("Discovery is scattered", "Relevant items can be hard to spot across many categories and posts."),
    ("Comparison takes effort", "Buyers need clear condition, price and item details to judge a listing."),
    ("Questions need context", "A buyer should be able to reach the seller from the product they are viewing."),
    ("Selling has friction", "Casual sellers need a simple path to describe and publish one-off items."),
]
for i, (head, body) in enumerate(problems):
    x = 0.72 + (i % 2) * 6.05
    y = 2.0 + (i // 2) * 1.75
    card(s, x, y, 5.65, 1.43, head, body, [VIOLET, "EA9B24", MINT, VIOLET_LIGHT][i], i + 1)
shape(s, 0.72, 5.75, 11.7, 0.55, INK)
text(s, "No statistics are used: this framing comes from the product brief and the problems the prototype is designed to address.",
     0.95, 5.94, 11.25, 0.18, 10, WHITE, align=PP_ALIGN.CENTER)
notes(s, "Present these as a problem hypothesis behind the project, not as independently validated research. Explain that ReDeal’s interface is intended to make listings easier to browse and compare, and to keep seller contact close to the product context. The deck does not make prevalence or market-size claims.")


# 04 — Solution
s = prs.slides.add_slide(blank)
common(s, 4, "One connected flow for buyers and sellers", "Our solution",
       "Each point of friction maps to a concrete part of the current prototype.")
rows = [
    ("Scattered discovery", "Search + category / condition filters", "Marketplace"),
    ("Hard to assess an item", "Photos + condition + description", "Product details"),
    ("Contextless questions", "Product-linked seller conversation", "Messages"),
    ("Listing setup feels heavy", "Structured create-listing form", "Create listing"),
]
for i, (problem, solution, dest) in enumerate(rows):
    y = 1.95 + i * 0.96
    shape(s, 0.75, y, 3.2, 0.68, WHITE, True, BORDER)
    text(s, problem, 0.95, y + 0.23, 2.75, 0.20, 12, INK, True)
    arrow(s, 4.12, y + 0.35, 5.12, y + 0.35)
    shape(s, 5.30, y, 4.5, 0.68, LAVENDER, True)
    text(s, solution, 5.54, y + 0.23, 4.04, 0.20, 12, VIOLET_DARK, True)
    shape(s, 10.08, y, 2.35, 0.68, VIOLET, True)
    text(s, dest, 10.20, y + 0.23, 2.12, 0.20, 11, WHITE, True, PP_ALIGN.CENTER)
text(s, "A prototype experience: checkout and real-world exchange happen outside the app today.",
     1.05, 6.19, 11.1, 0.26, 11, SECONDARY, italic=True, align=PP_ALIGN.CENTER)
notes(s, "Walk down the diagram from buyer or seller challenge to the current interface. Product detail pages include a seller message entry point; the cart is an item review prototype, not a transaction processor. The second-hand listings are treated as unique items with a quantity limit of one.")


# 05 — Personas
s = prs.slides.add_slide(blank)
common(s, 5, "Four illustrative users shape the experience", "Target users",
       "Personas are illustrative project archetypes, not research participants.")
persona_data = [
    ("University students", "Goal: find useful items nearby\nPain: limited time and budget\nReDeal: category browsing + clear prices", VIOLET),
    ("Budget-conscious young adults", "Goal: compare value\nPain: condition details are easy to miss\nReDeal: condition labels + item descriptions", MINT),
    ("Casual sellers", "Goal: post a one-off item\nPain: listing setup feels like work\nReDeal: a structured listing form", "E7A51F"),
    ("Second-hand bargain hunters", "Goal: spot a good deal\nPain: too many irrelevant results\nReDeal: keyword search + filters + sort", VIOLET_LIGHT),
]
for i, (name, desc, acc) in enumerate(persona_data):
    x = 0.7 + (i % 2) * 6.05
    y = 2.04 + (i // 2) * 1.75
    card(s, x, y, 5.66, 1.48, name, desc, acc, i + 1)
shape(s, 0.72, 5.82, 11.9, 0.45, LAVENDER_SOFT)
text(s, "Positioning note: the brand uses a campus-marketplace framing; the app does not verify student identity or enforce campus-only access.",
     0.92, 5.98, 11.5, 0.14, 9, SECONDARY, align=PP_ALIGN.CENTER)
notes(s, "Use these as empathy prompts, not evidence that these segments were interviewed. The home page says “campus marketplace,” but there is no student verification flow or access restriction in the current implementation. Avoid implying that listings are verified or restricted to a university.")


# 06 — Platform overview
s = prs.slides.add_slide(blank)
common(s, 6, "A responsive marketplace, from home to browse", "Platform overview",
       "Actual screenshots from the local ReDeal build · desktop and mobile layouts")
picture(s, "01-homepage-desktop.png", 0.65, 1.87, 7.38, 4.64, "Homepage · desktop")
picture(s, "02-marketplace-desktop.png", 8.31, 1.87, 4.34, 3.00, "Marketplace · desktop")
picture(s, "14-marketplace-mobile.png", 9.05, 5.02, 1.38, 1.68, "Marketplace · mobile")
text(s, "Top navigation · keyword search\nCategory shortcuts · listing cards\nResponsive bottom navigation", 10.65, 5.19, 2.0, 0.95, 10, SECONDARY, line_spacing=1.15)
notes(s, "These are browser screenshots of the project’s current homepage and marketplace. The homepage uses React; the Marketplace route is an HTML page controlled by vanilla JavaScript modules. At narrow widths the navigation shifts to a bottom bar and the listing grid becomes mobile-sized.")


# 07 — Product discovery
s = prs.slides.add_slide(blank)
common(s, 7, "Make the next useful listing easier to find", "Product discovery",
       "Search, filters and item context are part of the working prototype.")
picture(s, "03-search-suggestions-desktop.png", 0.64, 1.95, 6.74, 3.98, "Search · camera suggestions")
picture(s, "04-product-details-desktop.png", 7.72, 1.95, 4.96, 3.38, "Product detail · Canon AE-1")
shape(s, 7.76, 5.60, 4.86, 0.87, WHITE, True, BORDER)
text(s, "Browse by category or condition · Sort by date or price", 7.98, 5.83, 4.4, 0.35, 11, INK, True, align=PP_ALIGN.CENTER)
text(s, "Favorite listings save to the current account context; guest/demo favorites remain browser-local.",
     0.76, 6.18, 6.55, 0.25, 10, SECONDARY)
notes(s, "The marketplace search matches title, category, description and location, and provides catalog suggestions and recent searches. Category, condition and four sort options are available. The product detail screen shows one main image per listing; the current product model does not provide a multi-image gallery. Favorites are saved per user, with local browser state used in guest/demo mode.")


# 08 — Listing management
s = prs.slides.add_slide(blank)
common(s, 8, "A guided form turns an item into a listing", "Listing management",
       "Current listing fields make the basics explicit and scannable.")
picture(s, "05-create-listing-desktop.png", 0.68, 1.95, 5.48, 4.53, "Create listing · current form")
labels = [
    ("Describe", "Title, category and condition"),
    ("Price", "Set the asking price"),
    ("Add context", "Description, defects and location"),
    ("Add an image", "Provide an image URL in this version"),
]
for i, (a, b) in enumerate(labels):
    y = 2.14 + i * 0.91
    circle(s, 6.65, y + 0.04, 0.38, LAVENDER)
    text(s, str(i + 1), 6.65, y + 0.13, 0.38, 0.16, 11, VIOLET, True, PP_ALIGN.CENTER)
    text(s, a, 7.17, y, 1.45, 0.25, 13, INK, True)
    text(s, b, 8.54, y, 3.82, 0.36, 11, SECONDARY)
shape(s, 6.66, 5.96, 5.75, 0.55, LAVENDER_SOFT)
text(s, "Image file upload and multi-photo listings are future work.", 6.88, 6.15, 5.3, 0.18, 10, VIOLET_DARK, True)
notes(s, "A signed-in demo user can create a listing and see it in the marketplace/profile; in a configured Supabase project, authenticated listing records and image storage can be backed by Supabase. In guest/demo mode, listing data and image URL are browser-local. The listing form uses an image URL; there is no native image picker or multi-image listing gallery today.")


# 09 — Messages
s = prs.slides.add_slide(blank)
common(s, 9, "Seller conversations live beside the listing flow", "Messaging experience",
       "The current UI includes a full Messages page and a floating message dock.")
picture(s, "06-messages-desktop.png", 0.66, 1.94, 6.28, 4.46, "Messages · full page")
picture(s, "08-floating-conversation-window.png", 7.29, 1.94, 5.33, 3.72, "Floating conversation · browser demo")
shape(s, 7.30, 5.88, 5.28, 0.52, LAVENDER_SOFT)
text(s, "Demo replies are simulated · live delivery requires configured Supabase.", 7.49, 6.05, 4.92, 0.18, 9, VIOLET_DARK, True, align=PP_ALIGN.CENTER)
text(s, "Current dock: open the inbox, open a conversation, send a message, close the window or return to the list.",
     0.79, 6.64, 11.8, 0.22, 10, SECONDARY, align=PP_ALIGN.CENTER)
notes(s, "The screenshot shows the implemented dock window and full inbox. Conversations are linked to listing context. Demo mode stores messages locally and uses a scripted auto-reply; Supabase-backed messages and Realtime subscriptions are available only after backend configuration. The broader floating-chat specification—including persistent window state and richer minimize/expand behavior—is still planned, so do not imply those controls are already present.")


# 10 — Cart
s = prs.slides.add_slide(blank)
common(s, 10, "A cart prototype keeps unique listings distinct", "Shopping cart",
       "Each second-hand listing is a one-off item: quantity stays at one.")
picture(s, "09-shopping-cart-desktop.png", 0.66, 1.95, 7.27, 4.35, "Cart · 2 saved listings")
card(s, 8.24, 2.05, 4.10, 1.02, "Add / remove", "Manage listing IDs in the cart; duplicates are prevented.", VIOLET)
card(s, 8.24, 3.25, 4.10, 1.02, "Live summary", "Prices resolve from the current catalog; unavailable items block checkout.", MINT)
card(s, 8.24, 4.45, 4.10, 1.02, "Prototype checkout", "The button is a placeholder; no payment is collected or processed.", "E7A51F")
shape(s, 8.24, 5.78, 4.10, 0.50, INK)
text(s, "No real payment processing", 8.42, 5.95, 3.75, 0.16, 10, WHITE, True, align=PP_ALIGN.CENTER)
notes(s, "The cart is a working prototype that prevents duplicate entries, fixes quantity at one, updates the navigation badge and recalculates totals from the catalog. Missing, sold or otherwise unavailable listings are excluded and disable checkout. The checkout action presents a prototype message and never takes card details or processes payment.")


# 11 — Profile & settings
s = prs.slides.add_slide(blank)
common(s, 11, "Profile is about identity; Settings is about preferences", "Profile & settings",
       "Separate pages keep account presentation distinct from app controls.")
picture(s, "11-favorites-desktop.png", 0.66, 1.92, 6.12, 3.54, "Profile · saved favorites")
picture(s, "12-settings-content.png", 7.17, 1.92, 5.46, 1.77)
card(s, 7.17, 3.94, 5.46, 1.50, "Settings controls", "Motion and message / toast preferences work; other rows are marked planned or unavailable.", VIOLET)
shape(s, 0.73, 5.70, 5.94, 0.76, WHITE, True, BORDER)
text(s, "PROFILE", 0.96, 5.90, 1.1, 0.18, 9, VIOLET, True)
text(s, "Identity · seller details · listings · favorites", 2.03, 5.87, 4.3, 0.27, 11, INK)
text(s, "Dark mode, listing alerts and several safety controls are marked planned/unavailable.",
     1.08, 6.65, 11.2, 0.20, 10, SECONDARY, align=PP_ALIGN.CENTER)
notes(s, "The profile page contains identity information, editable profile fields, the user’s listings and saved favorites. Settings contains account context and the currently supported appearance and notification controls. Other controls are marked planned or unavailable rather than pretending they work.")


# 12 — User journey
s = prs.slides.add_slide(blank)
common(s, 12, "The buyer journey keeps the next step in reach", "User journey",
       "A short path through the implemented interface; the final transaction is outside the prototype.")
steps = [
    ("Home", "Featured items\nand categories"),
    ("Marketplace", "Browse cards\nand search"),
    ("Narrow", "Filter + sort\nresults"),
    ("Details", "Inspect item\nand seller"),
    ("Choose", "Favorite · cart\nor message"),
]
xs = [0.67, 3.12, 5.57, 8.02, 10.47]
for i, (title, body) in enumerate(steps):
    shape(s, xs[i], 2.45, 2.05, 1.50, WHITE, True, BORDER)
    circle(s, xs[i] + 0.75, 2.09, 0.54, VIOLET if i < 4 else MINT)
    text(s, str(i + 1), xs[i] + 0.75, 2.24, 0.54, 0.18, 12, WHITE, True, PP_ALIGN.CENTER)
    text(s, title, xs[i] + 0.12, 2.77, 1.82, 0.26, 14, INK, True, PP_ALIGN.CENTER)
    text(s, body, xs[i] + 0.12, 3.16, 1.82, 0.53, 10, SECONDARY, align=PP_ALIGN.CENTER, line_spacing=1.12)
    if i < len(steps) - 1:
        arrow(s, xs[i] + 2.10, 3.19, xs[i + 1] - 0.12, 3.19)
shape(s, 1.53, 4.85, 10.25, 0.86, LAVENDER_SOFT)
text(s, "The buyer may contact the seller, save the item for later, or review it in the cart prototype.",
     1.82, 5.17, 9.65, 0.22, 13, VIOLET_DARK, True, align=PP_ALIGN.CENTER)
text(s, "Checkout, payment and handover are not completed in ReDeal.", 2.2, 6.24, 8.95, 0.24, 10, SECONDARY, italic=True, align=PP_ALIGN.CENTER)
notes(s, "Use the arrows to explain the discovery flow. Product context carries into seller contact; favorites and the cart provide two other follow-up actions. The journey ends at intent to buy—there is no integrated payment, shipping or order fulfillment.")


# 13 — Technology
s = prs.slides.add_slide(blank)
common(s, 13, "A static multi-page frontend with optional backend services", "Technology stack",
       "Technologies verified in the repository and current project documentation")
shape(s, 0.75, 1.98, 5.15, 3.80, WHITE, True, BORDER)
text(s, "Browser experience", 1.04, 2.20, 4.5, 0.34, 17, INK, True)
shape(s, 1.02, 2.85, 2.07, 0.77, LAVENDER, True)
text(s, "React\nHomepage", 1.11, 3.03, 1.88, 0.40, 12, VIOLET_DARK, True, PP_ALIGN.CENTER)
shape(s, 3.47, 2.85, 2.05, 0.77, "F0ECF8", True)
text(s, "HTML · CSS\nVanilla JS pages", 3.58, 3.03, 1.84, 0.40, 12, INK, True, PP_ALIGN.CENTER)
arrow(s, 3.08, 3.22, 3.41, 3.22, SECONDARY, 1.2)
shape(s, 1.02, 4.06, 4.50, 0.62, BG, True, BORDER)
text(s, "Vite · multi-page development + build", 1.19, 4.27, 4.14, 0.20, 11, INK, True, PP_ALIGN.CENTER)
arrow(s, 3.27, 4.69, 3.27, 4.99, SECONDARY, 1.2)
shape(s, 1.02, 5.02, 4.50, 0.54, LAVENDER, True)
text(s, "Browser storage  ↔  optional Supabase Auth / DB / Storage", 1.16, 5.19, 4.22, 0.20, 9, VIOLET_DARK, True, PP_ALIGN.CENTER)
text(s, "Key limits", 6.42, 2.08, 2.0, 0.31, 17, INK, True)
paragraph_list(s, [
    ("Static frontend", "No server-side app logic in this repository."),
    ("Backend setup required", "Supabase features need project URL, key and migrations."),
    ("Prototype boundaries", "Demo messages are simulated; payments are not implemented."),
], 6.48, 2.68, 5.72, 3.1, 12, gap=12)
text(s, "Build & deploy: Vite output can be hosted as static files.", 6.51, 5.95, 5.65, 0.28, 11, VIOLET, True)
notes(s, "The repository uses React for the homepage and vanilla JavaScript ES modules for the secondary pages. Vite serves development and emits a multi-page static build. Supabase client code, SQL migrations and storage policies are present, but features that rely on the hosted project are conditional on valid configuration and schema. Git and Vercel are mentioned in project files, but this deck does not claim they are active services in this environment.")


# 14 — Competitive snapshot
s = prs.slides.add_slide(blank)
common(s, 14, "A scoped feature snapshot—not a benchmark", "Competitive analysis",
       "Public product documentation vs. the current ReDeal prototype · capabilities vary by market and account")
cols = [0.67, 3.06, 6.32, 9.58]
widths = [2.22, 3.12, 3.12, 3.12]
headers = ["Dimension", "ReDeal · current", "Facebook Marketplace", "Carousell"]
for i, (x, w, val) in enumerate(zip(cols, widths, headers)):
    shape(s, x, 1.83, w, 0.49, VIOLET if i == 1 else INK, True)
    text(s, val, x + 0.10, 1.99, w - 0.2, 0.16, 10, WHITE, True, PP_ALIGN.CENTER)
rows = [
    ("Discovery", "Substring search; category, condition, sort", "Search + filters such as location, category, price [A]", "Search + filters; Best Match ranking [B]"),
    ("Listing", "Structured fields; one URL-based image", "Create listings; marketplace scope varies [A]", "Mobile app: up to 10 photos [B]"),
    ("Messaging", "Demo/local flow; configured Supabase option", "Direct message seller; offers [A]", "Buyer–seller chat; offers [C]"),
    ("Favorites", "Per-user favorites in prototype", "Save listings [A]", "Like/save items [D]"),
    ("Experience", "Campus-marketplace visual framing; no student verification", "Community-wide marketplace [A]", "Broad multi-category recommerce [B]")
]
for r, row in enumerate(rows):
    y = 2.44 + r * 0.76
    fill = WHITE if r % 2 == 0 else LAVENDER_SOFT
    for c, value in enumerate(row):
        shape(s, cols[c], y, widths[c], 0.68, fill, True, BORDER if c == 0 else None)
        text(s, value, cols[c] + 0.11, y + 0.10, widths[c] - 0.22, 0.50,
             9 if c else 10, INK if c == 0 else SECONDARY, c == 0, valign=MSO_ANCHOR.MIDDLE, line_spacing=1.0)
text(s, "Sources: [A] Meta Marketplace overview  ·  [B] Carousell search + selling guides  ·  [C] Carousell buying guide  ·  [D] Carousell saved-search / like guidance",
     0.74, 6.40, 11.85, 0.29, 8, SECONDARY, italic=True, align=PP_ALIGN.CENTER)
notes(s, "Read this as a feature snapshot, not a scored evaluation. The ReDeal column describes the repository build. Competitor capabilities are stated conservatively from their published guidance and can differ by country, device and account. Meta describes search, filters, saving and direct seller messages; Carousell documents search/filter ranking, its listing workflow, up to ten photos, chat and offers. ReDeal’s campus presentation is brand framing; it has no student-verification gate. Sources: https://about.fb.com/news/2016/10/introducing-marketplace-buy-and-sell-with-your-local-community/ ; https://support.carousell.com/hc/en-us/articles/360053182734-Best-Match-Get-better-and-relevant-search-results-with-our-new-search-algorithm ; https://support.carousell.com/hc/en-us/articles/115006246207-How-do-I-sell-on-Carousell ; https://support.carousell.com/hc/en-us/articles/115006305247-How-do-I-buy-on-Carousell ; https://blog.carousell.com/carousell-pro-tips/selling-guide/new-users-carousell-guide-all-you-need-know/ .")


# 15 — Roadmap
s = prs.slides.add_slide(blank)
common(s, 15, "The core is built; trust and transactions remain open", "Development roadmap",
       "Roadmap status is based on implementation notes and current code—not implied release promises.")
shape(s, 0.71, 1.95, 5.86, 4.49, WHITE, True, BORDER)
shape(s, 0.71, 1.95, 5.86, 0.62, VIOLET, True)
text(s, "IN THE CURRENT PROTOTYPE", 0.96, 2.17, 5.2, 0.18, 10, WHITE, True)
current = [
    "Search suggestions, filters, sort + favorites",
    "Create listing + product detail pages",
    "Responsive layouts + motion-aware interactions",
    "Floating inbox/conversation dock + Messages page",
    "Unique-item cart + dedicated Settings page",
]
for i, item in enumerate(current):
    y = 2.84 + i * 0.59
    circle(s, 1.01, y + 0.03, 0.18, MINT)
    text(s, "✓", 1.01, y + 0.05, 0.18, 0.10, 8, WHITE, True, PP_ALIGN.CENTER)
    text(s, item, 1.32, y, 4.92, 0.35, 11, INK)
shape(s, 6.78, 1.95, 5.86, 4.49, WHITE, True, BORDER)
shape(s, 6.78, 1.95, 5.86, 0.62, INK, True)
text(s, "PLANNED / FUTURE OPPORTUNITIES", 7.04, 2.17, 5.2, 0.18, 10, WHITE, True)
future = [
    "Richer floating-chat controls + persistent window state",
    "Validated real-time messaging deployment",
    "Seller ratings with transaction-backed reviews",
    "Verified-listing / identity signals",
    "Secure checkout and payment processing",
]
for i, item in enumerate(future):
    y = 2.84 + i * 0.59
    circle(s, 7.08, y + 0.03, 0.18, VIOLET_LIGHT)
    text(s, "→", 7.08, y + 0.05, 0.18, 0.10, 8, WHITE, True, PP_ALIGN.CENTER)
    text(s, item, 7.39, y, 4.92, 0.35, 11, INK)
text(s, "Note: a dock and demo chat exist today; real-time service, verified trust signals and secure checkout are not complete.",
     0.96, 6.63, 11.45, 0.24, 9, SECONDARY, italic=True, align=PP_ALIGN.CENTER)
notes(s, "The implementation log marks the cart and dedicated settings as completed and the first responsive and animation passes as browser-verified. The simple message dock exists, while a richer persistent multiwindow specification is queued. Realtime subscriptions and database tables exist in code, but a configured, end-to-end messaging deployment still needs validation. Seller ratings and verification are not enforced today, and secure checkout is a future opportunity. The current checkout is only a demo placeholder.")


# 16 — Closing
s = prs.slides.add_slide(blank)
bg(s, VIOLET_DARK)
circle(s, 9.75, -1.1, 4.6, VIOLET)
circle(s, 10.7, 4.65, 3.5, "49209F")
text(s, "ReDeal", 0.83, 0.68, 3.0, 0.46, 24, WHITE, True)
text(s, "Every good item\ncan find a next home.", 0.82, 1.74, 8.0, 1.47, 38, WHITE, True, line_spacing=0.98)
text(s, "A clearer discovery and listing experience—\nwith a practical path for what comes next.", 0.88, 3.56, 7.0, 0.82, 16, "E6DFFF", line_spacing=1.14)
shape(s, 0.90, 5.03, 5.60, 0.75, WHITE, True)
text(s, "BUY BETTER. SELL SMARTER. REDEAL.", 1.16, 5.30, 5.05, 0.20, 13, VIOLET, True, PP_ALIGN.CENTER)
text(s, "Thank you  ·  Questions?", 0.92, 6.44, 4.4, 0.31, 15, WHITE, True)
text(s, "16 / 16", 11.87, 6.83, 0.68, 0.18, 9, "D7C7FF", align=PP_ALIGN.RIGHT)
notes(s, "Close by summarizing the value of keeping item discovery, condition context and seller contact together. Invite questions about the interface, the static frontend architecture, or how backend configuration would change the prototype. ReDeal’s next step is to add stronger trust and transaction support without overstating what exists now.")


assert len(prs.slides) == 16, f"Expected 16 slides, got {len(prs.slides)}"
prs.save(OUT)
print(f"Saved {OUT} ({len(prs.slides)} slides)")
