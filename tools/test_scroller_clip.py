"""Regression: horizontal chip/scroll rows (overflow-x: auto) must keep hover
lift + focus ring inside the scroll clip box. With overflow-x: auto, overflow-y
computes to auto, so anything above the content box (padding-top: 0) was
clipped — cutting off the top border of category pills on hover/focus.
Verifies padding-top gives clip room on index / requests / product pages at
1440px and 390px. Run from a capital-C path: cd /C/... && python tools/test_scroller_clip.py
"""
import json
import sys
sys.path.insert(0, "tools")
from test_site_smoke import serve_site, create_driver, wait_for, check  # noqa: E402
from test_phase11 import guest_login  # noqa: E402
from selenium.webdriver.common.by import By  # noqa: E402
from selenium.webdriver.common.action_chains import ActionChains  # noqa: E402

# selector pairs: [scroller, focusable child]
CASES = {
    "index.html": [(".category-shortcuts__list", ".category-shortcuts__item")],
    "requests.html": [(".requests-chips", ".requests-chip")],
    "product.html?id=1": [(".gallery__thumbs", ".gallery__thumb"),
                           (".recently-viewed__list", ".recently-viewed__card")],
}

PROBE = """
return (() => {
  const [sel, childSel] = arguments[0];
  const list = document.querySelector(sel);
  if (!list) return {missing: sel};
  const child = list.querySelector(childSel);
  const ls = getComputedStyle(list);
  const cs = child ? getComputedStyle(child) : null;
  const lr = list.getBoundingClientRect();
  const out = {
    scroller: sel,
    overflowY: ls.overflowY,
    paddingTop: parseFloat(ls.paddingTop),
    childFound: !!child,
  };
  if (child) {
    const cr = child.getBoundingClientRect();
    out.childTopMinusListTop = cr.top - lr.top;
    out.outline = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
    // room needed above child for focus ring: outline width + offset
    out.focusFits = out.paddingTop >= (parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset));
  }
  return out;
})();
"""

HOVER_PROBE = """
return (() => {
  const [sel, childSel] = arguments[0];
  const list = document.querySelector(sel);
  const child = list.querySelector(childSel);
  const lr = list.getBoundingClientRect();
  const cr = child.getBoundingClientRect();
  // how far the child moves up on hover (translateY) — read from computed transform
  const t = getComputedStyle(child).transform;
  let dy = 0;
  if (t && t !== 'none') {
    const m = t.match(/matrix\\(([^)]+)\\)/);
    if (m) dy = -parseFloat(m[1].split(',')[5]); // translateY negative = up
  }
  return {
    scroller: sel,
    hoverLiftPx: dy,
    childTopMinusListTop: cr.top - lr.top,
    paddingTop: parseFloat(getComputedStyle(list).paddingTop),
    hoverFits: (cr.top - lr.top) - dy >= 0 || dy === 0,
  };
})();
"""

with serve_site() as base_url:
    driver = create_driver("chrome")
    try:
        guest_login(driver, base_url)
        for route, cases in CASES.items():
            if route.startswith("product.html"):
                # recently-viewed strip only renders after visiting other products
                for pid in ("2", "3"):
                    driver.get(base_url + f"product.html?id={pid}")
                    wait_for(driver, lambda d: d.execute_script(
                        "return document.querySelector('.product-info__title') !== null;"))
            for width in (1440, 390):
                driver.get(base_url + route)
                wait_for(driver, lambda d: d.execute_script(
                    "return document.querySelector('main') && document.readyState === 'complete';"))
                driver.execute_cdp_cmd("Emulation.setDeviceMetricsOverride", {
                    "width": width, "height": 900, "deviceScaleFactor": 1, "mobile": width < 600})
                wait_for(driver, lambda d, w=width: d.execute_script("return window.innerWidth === arguments[0];", w))
                for sel, child_sel in cases:
                    wait_for(driver, lambda d, s=sel: d.execute_script(
                        "return !!document.querySelector(arguments[0]);", s))
                    res = driver.execute_script(PROBE, [sel, child_sel])
                    if "missing" in res:
                        check(False, f"{route}@{width} scroller {sel} missing")
                        continue
                    check(res["childFound"], f"{route}@{width} {sel} has child {child_sel}")
                    check(res["paddingTop"] >= 4,
                          f"{route}@{width} {sel} padding-top {res['paddingTop']}px >= 4px (clip room)")
                    check(res["focusFits"],
                          f"{route}@{width} {sel} focus ring ({res['outline']}px) fits in padding-top {res['paddingTop']}px")
                    # real hover via ActionChains, then measure lift vs clip
                    child = driver.find_element(By.CSS_SELECTOR, child_sel)
                    ActionChains(driver).move_to_element(child).perform()
                    hov = driver.execute_script(HOVER_PROBE, [sel, child_sel])
                    if hov["hoverLiftPx"] > 0:
                        check(hov["hoverFits"],
                              f"{route}@{width} {sel} hover lift {hov['hoverLiftPx']}px stays inside clip "
                              f"(child {hov['childTopMinusListTop']}px below list top, padding {hov['paddingTop']}px)")
                    # keyboard focus (mouse moved away first): child top edge must sit
                    # at/inside the list's padding box, not at the clip edge
                    ActionChains(driver).move_to_element(driver.find_element(By.TAG_NAME, "h1")).perform()
                    driver.execute_script("arguments[0].focus();", child)
                    foc = driver.execute_script("""
                      return (() => {
                        const [sel, childSel] = arguments[0];
                        const list = document.querySelector(sel);
                        const child = document.activeElement;
                        const lr = list.getBoundingClientRect();
                        const cr = child.getBoundingClientRect();
                        return {childTopMinusListTop: cr.top - lr.top,
                                paddingTop: parseFloat(getComputedStyle(list).paddingTop)};
                      })();
                    """, [sel, child_sel])
                    check(foc["childTopMinusListTop"] >= foc["paddingTop"] - 0.5,
                          f"{route}@{width} {sel} focused child top edge at padding box "
                          f"(top offset {foc['childTopMinusListTop']}px, padding-top {foc['paddingTop']}px)")
        print("All scroller clip checks passed.")
    finally:
        driver.quit()
