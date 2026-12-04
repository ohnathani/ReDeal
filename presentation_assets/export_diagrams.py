"""Export standalone SVG companions to the editable diagrams in the deck."""
from pathlib import Path

folder = Path(__file__).parent / "diagrams"
folder.mkdir(exist_ok=True)

STYLE = """
<style>
text{font-family:Aptos,Arial,sans-serif;fill:#191522}
.small{font-size:17px;fill:#6B6675}.head{font-size:22px;font-weight:700}
.box{fill:#fff;stroke:#EAE7F0;stroke-width:2}.violet{fill:#EEE7FF}
.dark{fill:#321078}.white{fill:#fff;font-size:19px;font-weight:700}
.accent{fill:#5E17EB}.line{stroke:#5E17EB;stroke-width:3;fill:none;marker-end:url(#arrow)}
</style>
<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#5E17EB"/></marker></defs>
"""

problem = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="540" viewBox="0 0 1200 540">{STYLE}
<rect width="1200" height="540" rx="26" fill="#F7F6FA"/>
<text x="42" y="52" class="head">Problem → solution map</text>
<g class="small"><text x="45" y="108">DESIGN MOTIVATION</text><text x="450" y="108">CURRENT INTERFACE RESPONSE</text><text x="995" y="108">AREA</text></g>
<g><rect class="box" x="38" y="132" width="335" height="74" rx="16"/><text x="58" y="176" class="head">Scattered discovery</text>
<path class="line" d="M387 169H435"/><rect class="violet" x="451" y="132" width="482" height="74" rx="16"/><text x="474" y="176" class="head">Search + category / condition filters</text><rect class="accent" x="966" y="132" width="194" height="74" rx="16"/><text class="white" x="1063" y="176" text-anchor="middle">Marketplace</text></g>
<g><rect class="box" x="38" y="228" width="335" height="74" rx="16"/><text x="58" y="272" class="head">Hard to assess an item</text>
<path class="line" d="M387 265H435"/><rect class="violet" x="451" y="228" width="482" height="74" rx="16"/><text x="474" y="272" class="head">Photos + condition + description</text><rect class="accent" x="966" y="228" width="194" height="74" rx="16"/><text class="white" x="1063" y="272" text-anchor="middle">Product detail</text></g>
<g><rect class="box" x="38" y="324" width="335" height="74" rx="16"/><text x="58" y="368" class="head">Questions need context</text>
<path class="line" d="M387 361H435"/><rect class="violet" x="451" y="324" width="482" height="74" rx="16"/><text x="474" y="368" class="head">Product-linked conversation</text><rect class="accent" x="966" y="324" width="194" height="74" rx="16"/><text class="white" x="1063" y="368" text-anchor="middle">Messages</text></g>
<g><rect class="box" x="38" y="420" width="335" height="74" rx="16"/><text x="58" y="464" class="head">Listing setup takes effort</text>
<path class="line" d="M387 457H435"/><rect class="violet" x="451" y="420" width="482" height="74" rx="16"/><text x="474" y="464" class="head">Structured create-listing form</text><rect class="accent" x="966" y="420" width="194" height="74" rx="16"/><text class="white" x="1063" y="464" text-anchor="middle">Create listing</text></g>
</svg>'''

journey = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="430" viewBox="0 0 1500 430">{STYLE}
<rect width="1500" height="430" rx="26" fill="#F7F6FA"/><text x="42" y="60" class="head">Buyer journey · current prototype</text>
<g><rect class="box" x="38" y="156" width="230" height="150" rx="18"/><circle cx="153" cy="142" r="27" class="accent"/><text x="153" y="149" class="white" text-anchor="middle">1</text><text x="153" y="220" class="head" text-anchor="middle">Home</text><text x="153" y="257" class="small" text-anchor="middle">Items + categories</text></g>
<path class="line" d="M277 230H319"/>
<g><rect class="box" x="333" y="156" width="230" height="150" rx="18"/><circle cx="448" cy="142" r="27" class="accent"/><text x="448" y="149" class="white" text-anchor="middle">2</text><text x="448" y="220" class="head" text-anchor="middle">Marketplace</text><text x="448" y="257" class="small" text-anchor="middle">Browse + search</text></g>
<path class="line" d="M572 230H614"/>
<g><rect class="box" x="628" y="156" width="230" height="150" rx="18"/><circle cx="743" cy="142" r="27" class="accent"/><text x="743" y="149" class="white" text-anchor="middle">3</text><text x="743" y="220" class="head" text-anchor="middle">Narrow</text><text x="743" y="257" class="small" text-anchor="middle">Filter + sort</text></g>
<path class="line" d="M867 230H909"/>
<g><rect class="box" x="923" y="156" width="230" height="150" rx="18"/><circle cx="1038" cy="142" r="27" class="accent"/><text x="1038" y="149" class="white" text-anchor="middle">4</text><text x="1038" y="220" class="head" text-anchor="middle">Details</text><text x="1038" y="257" class="small" text-anchor="middle">Item + seller</text></g>
<path class="line" d="M1162 230H1204"/>
<g><rect class="violet" x="1218" y="156" width="244" height="150" rx="18"/><circle cx="1340" cy="142" r="27" fill="#20C997"/><text x="1340" y="149" class="white" text-anchor="middle">5</text><text x="1340" y="220" class="head" text-anchor="middle">Choose</text><text x="1340" y="257" class="small" text-anchor="middle">Favorite · cart · message</text></g>
</svg>'''

architecture = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600">{STYLE}
<rect width="1200" height="600" rx="26" fill="#F7F6FA"/><text x="42" y="60" class="head">ReDeal · verified frontend architecture</text>
<rect class="box" x="60" y="125" width="510" height="154" rx="20"/><text x="86" y="164" class="head">Browser experience</text><rect class="violet" x="90" y="190" width="195" height="64" rx="12"/><text x="188" y="217" class="head" text-anchor="middle">React</text><text x="188" y="240" class="small" text-anchor="middle">Homepage</text><rect x="325" y="190" width="210" height="64" rx="12" fill="#F0ECF8"/><text x="430" y="217" class="head" text-anchor="middle">HTML + CSS</text><text x="430" y="240" class="small" text-anchor="middle">Vanilla JS pages</text>
<path class="line" d="M315 284V327"/><rect class="box" x="60" y="342" width="510" height="92" rx="18"/><text x="315" y="383" class="head" text-anchor="middle">Vite · multi-page build</text><text x="315" y="411" class="small" text-anchor="middle">Static site output</text>
<path class="line" d="M315 440V478"/><rect class="violet" x="60" y="492" width="510" height="70" rx="18"/><text x="315" y="520" class="head" text-anchor="middle">Browser storage ↔ optional Supabase</text><text x="315" y="545" class="small" text-anchor="middle">Auth · database · storage · Realtime</text>
<rect class="box" x="652" y="125" width="488" height="437" rx="20"/><text x="682" y="169" class="head">Prototype boundaries</text><text x="686" y="225" class="small">• Static frontend; no app server in repo</text><text x="686" y="276" class="small">• Supabase needs project setup + migrations</text><text x="686" y="327" class="small">• Guest/demo data is browser-local</text><text x="686" y="378" class="small">• Demo replies are simulated</text><text x="686" y="429" class="small">• No payment processing</text><text x="686" y="505" class="head" fill="#5E17EB">Editable slide diagram</text></svg>'''

for name, data in (("problem-to-solution.svg", problem), ("user-journey.svg", journey), ("architecture.svg", architecture)):
    (folder / name).write_text(data, encoding="utf-8")
    print(folder / name)
