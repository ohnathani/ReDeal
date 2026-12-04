"""Selenium smoke tests for the built ReDeal site and its main user flows."""

import argparse
import functools
import os
import subprocess
import threading
import time
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.select import Select
from selenium.webdriver.support.ui import WebDriverWait


ROOT = Path(__file__).resolve().parents[1]
ROUTES = (
    "index.html",
    "marketplace.html",
    "product.html?id=1",
    "create-listing.html",
    "login.html",
    "signup.html",
    "profile.html",
    "settings.html",
    "cart.html",
    "messages.html",
    "requests.html",
    "legal.html",
)
MESSAGE_DOCK_ROUTES = {
    "index.html",
    "marketplace.html",
    "product.html",
    "create-listing.html",
    "profile.html",
    "settings.html",
    "cart.html",
    "requests.html",
}
MESSAGE_DOCK_EXCLUDED_ROUTES = {
    "login.html",
    "signup.html",
    "legal.html",
    "messages.html",
}
AUTHENTICATED_HEADER_ROUTES = {
    "marketplace.html",
    "product.html",
    "create-listing.html",
    "profile.html",
    "settings.html",
    "cart.html",
    "requests.html",
    "messages.html",
}
PROTECTED_ROUTES = (
    "create-listing.html",
    "profile.html",
    "settings.html",
    "messages.html",
    "requests.html",
)
ERROR_CAPTURE = """
window.__siteTestErrors = window.name ? JSON.parse(window.name) : [];
const recordSiteTestError = message => {
  window.__siteTestErrors.push(`${location.pathname}: ${message}`);
  window.name = JSON.stringify(window.__siteTestErrors);
};
const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
  recordSiteTestError(args.map(String).join(' '));
  originalConsoleError(...args);
};
window.addEventListener('unhandledrejection', event => {
  recordSiteTestError(String(event.reason));
});
"""


@contextmanager
def serve_site():
    command = ["npm", "run", "build"]
    if os.name == "nt":
        command = [os.environ.get("COMSPEC", "cmd.exe"), "/d", "/c", "npm.cmd run build"]
    subprocess.run(command, cwd=ROOT, check=True)

    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, _format, *_args):
            pass

    server = ThreadingHTTPServer(
        ("127.0.0.1", 0),
        functools.partial(QuietHandler, directory=str(ROOT / "dist")),
    )
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()
        thread.join()
        server.server_close()


def create_driver(browser):
    if browser == "edge":
        options = webdriver.EdgeOptions()
        options.add_argument("--disable-notifications")
        return webdriver.Edge(options=options)

    options = webdriver.ChromeOptions()
    options.add_argument("--disable-notifications")
    return webdriver.Chrome(options=options)


def check(condition, message):
    if not condition:
        raise AssertionError(message)
    print(f"PASS: {message}")


def wait_for(driver, condition, timeout=12):
    return WebDriverWait(driver, timeout).until(condition)


def click_in_viewport(driver, element):
    driver.execute_script(
        "arguments[0].scrollIntoView({block: 'center', behavior: 'instant'});",
        element,
    )
    wait_for(driver, lambda current: current.execute_script(
        "const rect = arguments[0].getBoundingClientRect(); "
        "return rect.top >= 0 && rect.bottom <= window.innerHeight;",
        element,
    ))
    element.click()


def assert_no_horizontal_overflow(driver, route_label):
    metrics = driver.execute_script(
        "return {width: document.documentElement.clientWidth, "
        "scrollWidth: document.documentElement.scrollWidth};"
    )
    check(
        metrics["scrollWidth"] <= metrics["width"],
        f"{route_label} has no horizontal overflow at {metrics['width']}px",
    )


def test_build_outputs():
    missing = [route.split("?")[0] for route in ROUTES
               if not (ROOT / "dist" / route.split("?")[0]).is_file()]
    check(not missing, "production build emits all HTML routes")
    check((ROOT / "dist" / "assets").is_dir(), "production build copies static assets")
    client_bundles = list((ROOT / "dist" / "assets").glob("*.js"))
    secret_values = []
    for env_file in (ROOT / ".env", ROOT / ".env.local"):
        if not env_file.is_file():
            continue
        for line in env_file.read_text(encoding="utf-8").splitlines():
            name, separator, value = line.partition("=")
            value = value.strip().strip("\"'")
            if separator and name.strip().startswith("VITE_") and value.startswith("sb_secret_"):
                secret_values.append(value)
    bundle_contents = [path.read_text(encoding="utf-8") for path in client_bundles]
    contains_secret_key = any(
        secret_value in bundle
        for secret_value in secret_values
        for bundle in bundle_contents
    )
    check(
        bool(client_bundles) and not contains_secret_key,
        "production client bundles do not include configured Supabase secret values",
    )
    check((ROOT / "dist" / "js" / "theme-bootstrap.js").is_file(),
          "production build includes the early theme bootstrap")
    missing_theme_bootstrap = [
        route for route in ROUTES
        if 'src="js/theme-bootstrap.js"' not in (ROOT / "dist" / route.split("?")[0]).read_text(encoding="utf-8")
    ]
    check(not missing_theme_bootstrap, "all routes load the theme before their styles")
    missing_message_launchers = [
        route for route in MESSAGE_DOCK_ROUTES
        if 'id="message-dock-toggle"' not in (ROOT / "dist" / route).read_text(encoding="utf-8")
    ]
    check(
        not missing_message_launchers,
        "message launcher is present in page HTML before scripts initialize",
    )
    missing_header_actions = [
        route for route in AUTHENTICATED_HEADER_ROUTES
        if any(
            marker not in (ROOT / "dist" / route).read_text(encoding="utf-8")
            for marker in (
                'header__new-listing"',
                'data-cart-link',
                'data-user-menu-trigger',
            )
        )
    ]
    check(
        not missing_header_actions,
        "authenticated header actions are present before page scripts initialize",
    )
    home_html = (ROOT / "dist" / "index.html").read_text(encoding="utf-8")
    check(
        all(marker in home_html for marker in (
            'class="home-skeleton__header-actions"',
            'header__new-listing',
            'data-cart-link',
            'href="profile.html"',
        )),
        "homepage startup header keeps its actions visible",
    )
    skeleton_routes = (
        "index.html",
        "marketplace.html",
        "product.html",
        "cart.html",
        "messages.html",
        "requests.html",
        "profile.html",
        "settings.html",
    )
    missing_skeletons = [
        route for route in skeleton_routes
        if "skeleton" not in (ROOT / "dist" / route).read_text(encoding="utf-8")
    ]
    check(not missing_skeletons, "data-heavy routes include initial skeleton placeholders")
    component_styles = list((ROOT / "dist" / "assets").glob("components-*.css"))
    skeleton_styles = "".join(path.read_text(encoding="utf-8") for path in component_styles)
    check(
        "skeleton-shimmer" in skeleton_styles
        and "prefers-reduced-motion:reduce" in skeleton_styles.replace(" ", ""),
        "skeleton shimmer styling respects reduced-motion preferences",
    )


def test_unauthenticated_redirects(driver, base_url):
    for route in PROTECTED_ROUTES:
        driver.get(base_url + route)
        wait_for(driver, lambda current: "login.html" in current.current_url)
        query = parse_qs(urlparse(driver.current_url).query)
        check(query.get("redirect") == [route], f"{route} redirects to login with a return path")
    for route, selector in (("login.html", "#login-form"), ("signup.html", "#signup-form")):
        driver.get(base_url + route)
        wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, selector)))
        check(
            not driver.find_elements(By.CSS_SELECTOR, '.header__nav-link[href="messages.html"] svg'),
            f"top navigation Messages link has no icon on {route}",
        )
        check(
            not driver.find_elements(By.ID, "message-dock-toggle"),
            f"messages dock is excluded on {route}",
        )
    driver.get(base_url + "legal.html")
    wait_for(driver, EC.presence_of_element_located((By.TAG_NAME, "main")))
    check(
        not driver.find_elements(By.ID, "message-dock-toggle"),
        "messages dock is excluded on legal.html",
    )
    driver.execute_script("sessionStorage.clear();")


def test_page_reveal_animations(driver, base_url):
    driver.execute_cdp_cmd(
        "Page.addScriptToEvaluateOnNewDocument",
        {"source": """
          window.__pageRevealAnimations = [];
          window.__pageRevealKeyframes = [];
          const nativeAnimate = Element.prototype.animate;
          Element.prototype.animate = function (...args) {
            if (this.closest('main')) {
              window.__pageRevealAnimations.push(this);
              window.__pageRevealKeyframes.push(args[0]);
            }
            return nativeAnimate.apply(this, args);
          };
        """},
    )
    for route in ("marketplace.html", "signup.html", "legal.html"):
        driver.get(base_url + route)
        wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, "main > *")))
        wait_for(driver, lambda current: current.execute_script(
            "return window.__pageRevealAnimations.some(element => element.matches('main > *'));"
        ))
        check(True, f"page content entrance animation runs on {route}")
        no_opacity_fades = driver.execute_script(
            "return window.__pageRevealKeyframes.every(keyframes => "
            "Array.isArray(keyframes) && keyframes.every(frame => !('opacity' in frame)));"
        )
        check(no_opacity_fades, f"page content stays visible during entrance on {route}")


def test_legacy_account_migration(driver, base_url):
    driver.get(base_url + "login.html")
    driver.execute_script(
        "localStorage.clear(); sessionStorage.clear();"
        "localStorage.setItem('redeal_users', JSON.stringify(["
        "{id: 'legacy-user', email: 'legacy@example.com', name: 'Legacy User', password: 'old-password'}"
        "]));"
        "localStorage.setItem('redeal_session', JSON.stringify({userId: 'legacy-user'}));"
        "localStorage.setItem('redeal_user', JSON.stringify({id: 'legacy-user', name: 'Legacy User'}));"
    )
    driver.get(base_url + "index.html")
    wait_for(driver, lambda current: current.execute_script(
        "return localStorage.getItem('redeal_legacy_profiles') !== null;"
    ))
    result = driver.execute_script(
        "const profiles = JSON.parse(localStorage.getItem('redeal_legacy_profiles') || '[]');"
        "return {"
        "  profiles, usersRemoved: localStorage.getItem('redeal_users') === null,"
        "  sessionRemoved: localStorage.getItem('redeal_session') === null,"
        "  signedOut: localStorage.getItem('redeal_user') === null,"
        "  hasNotice: !!document.querySelector('.toast')"
        "};"
    )
    check(
        len(result["profiles"]) == 1
        and result["profiles"][0]["email"] == "legacy@example.com"
        and "password" not in result["profiles"][0],
        "legacy profile details are preserved without the old password",
    )
    check(result["usersRemoved"] and result["sessionRemoved"] and result["signedOut"],
          "old local credentials and session are removed")
    check(result["hasNotice"], "legacy-account migration is announced to the user")


def test_signup_and_profile(driver, base_url):
    driver.get(base_url + "signup.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "signup-form")))
    check(True, "signup page renders while Supabase credentials remain optional")

    for anchor, section_id in (
        ("terms-of-service", "terms-of-service"),
        ("privacy-policy", "privacy-policy"),
    ):
        driver.find_element(By.CSS_SELECTOR, f'a[href="legal.html#{anchor}"]').click()
        wait_for(driver, lambda current: "legal.html" in current.current_url and
                 current.find_elements(By.ID, section_id))
        check(True, f"signup {anchor.replace('-', ' ')} link opens the matching policy")
        driver.get(base_url + "signup.html")
        wait_for(driver, EC.visibility_of_element_located((By.ID, "signup-form")))

    consent_alignment = driver.execute_script(
        "const checkbox = document.querySelector('#terms');"
        "const copy = document.querySelector('.form-check__label-copy');"
        "const links = [...document.querySelectorAll('.form-check__links .form-link')];"
        "return {"
        "  offset: Math.abs(checkbox.getBoundingClientRect().top - copy.getBoundingClientRect().top),"
        "  linksMeetTarget: links.every(link => link.getBoundingClientRect().height >= 44)"
        "};"
    )
    check(consent_alignment["offset"] <= 4,
          "signup consent checkbox aligns with the first line of consent text")
    check(consent_alignment["linksMeetTarget"],
          "signup policy links retain 44px touch targets")

    driver.get(base_url + "login.html")
    wait_for(driver, EC.element_to_be_clickable((By.ID, "demo-bypass-btn"))).click()
    wait_for(driver, lambda current: "index.html" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__trigger")))
    check(True, "guest login establishes a session and returns to the homepage")

    driver.get(base_url + "marketplace.html")
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, ".header__topbar [data-cart-link]")))
    driver.execute_script(
        "const user = JSON.parse(localStorage.getItem('redeal_user'));"
        "const authActions = document.querySelector('.header__auth .auth-actions');"
        "window.dispatchEvent(new CustomEvent('auth:restore', {detail: {user}}));"
        "window.__authActionsPreserved = authActions === document.querySelector('.header__auth .auth-actions');"
    )
    wait_for(driver, lambda current: current.execute_script(
        "return document.querySelectorAll('.header__topbar [data-cart-link]').length === 1 "
        "&& window.__authActionsPreserved;"
    ))
    check(True, "header stays intact when the restored auth state is unchanged")

    driver.get(base_url + "index.html")
    listing_button = wait_for(driver, EC.element_to_be_clickable((By.CSS_SELECTOR, ".fab")))
    check(
        listing_button.get_attribute("href").endswith("/create-listing.html")
        and listing_button.get_attribute("aria-label") == "List an item",
        "listing button leads to the listing form",
    )
    listing_motion = driver.execute_script(
        "const animation = getComputedStyle(document.querySelector('.fab')).animationName;"
        "return animation === 'none';"
    )
    check(listing_motion, "listing button stays visible without replaying an entrance animation")
    listing_button.click()
    wait_for(driver, lambda current: "create-listing.html" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.ID, "create-listing-form")))
    check(True, "listing button opens the item form")

    driver.get(base_url + "index.html")
    toggle = wait_for(driver, EC.element_to_be_clickable((By.ID, "message-dock-toggle")))
    wait_for(driver, lambda current: current.execute_script(
        "const button = document.querySelector('.fab');"
        "return button && button.getAnimations().every(animation => animation.playState === 'finished');"
    ))
    placement = driver.execute_script(
        "const plus = document.querySelector('.fab').getBoundingClientRect();"
        "const chat = document.querySelector('#message-dock-toggle').getBoundingClientRect();"
        "const plusStyle = getComputedStyle(document.querySelector('.fab'));"
        "const chatStyle = getComputedStyle(document.querySelector('#message-dock-toggle'));"
        "return {"
        "  below: chat.top > plus.top,"
        "  aligned: Math.abs(chat.right - plus.right) < 2,"
        "  sameSize: Math.abs(chat.width - plus.width) < 1 && Math.abs(chat.height - plus.height) < 1,"
        "  sameColor: chatStyle.backgroundColor === plusStyle.backgroundColor && chatStyle.color === plusStyle.color"
        "};"
    )
    check(placement["below"] and placement["aligned"] and placement["sameSize"] and placement["sameColor"],
          "messages launcher matches the listing button size, color, and alignment")
    check(toggle.find_elements(By.CSS_SELECTOR, "svg"),
          "floating messages button displays its icon")
    icon = toggle.find_element(By.CSS_SELECTOR, "svg")
    icon_markup = driver.execute_script(
        "return {namespace: arguments[0].namespaceURI, viewBox: arguments[0].getAttribute('viewBox'), "
        "pathNamespace: arguments[0].firstElementChild.namespaceURI};",
        icon,
    )
    check(
        icon_markup == {
            "namespace": "http://www.w3.org/2000/svg",
            "viewBox": "0 0 24 24",
            "pathNamespace": "http://www.w3.org/2000/svg",
        },
        "floating messages icon uses valid SVG markup",
    )
    icon_color = driver.execute_script(
        "return getComputedStyle(arguments[0]).stroke;", icon)
    check(icon_color == "rgb(255, 255, 255)",
          "floating messages icon is white")
    ActionChains(driver).move_to_element(toggle).perform()
    wait_for(driver, lambda current: current.execute_script(
        "return getComputedStyle(document.querySelector('#message-dock-toggle'), '::after').opacity === '1';"
    ))
    tooltip = driver.execute_script(
        "return getComputedStyle(document.querySelector('#message-dock-toggle'), '::after').content;"
    )
    check("Messages" in tooltip, "hovering the messages button shows its left-side tooltip")
    toggle.click()
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, ".message-dock__conversation")))
    panel_motion = driver.execute_script(
        "const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;"
        "const animation = getComputedStyle(document.querySelector('.message-dock__panel')).animationName;"
        "return reduced ? animation === 'none' : animation === 'message-dock-panel-enter';"
    )
    check(panel_motion, "messages popup animates unless reduced motion is requested")
    conversations = driver.find_elements(By.CSS_SELECTOR, ".message-dock__conversation")
    conversations[0].click()
    chat_input = wait_for(driver, EC.visibility_of_element_located(
        (By.CSS_SELECTOR, ".message-dock__input")))
    window_motion = driver.execute_script(
        "return getComputedStyle(document.querySelector('.message-dock__window')).animationName === 'none';"
    )
    check(window_motion, "mini-chat opens without a bounce animation")
    chat_input.send_keys("Dock message smoke test")
    driver.find_element(By.CSS_SELECTOR, ".message-dock__send").click()
    wait_for(driver, EC.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".message-dock__bubble--me:last-child p"),
        "Dock message smoke test",
    ))
    driver.find_element(By.CSS_SELECTOR, ".message-dock__inbox-button").click()
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, ".message-dock__conversation")))
    driver.find_elements(By.CSS_SELECTOR, ".message-dock__conversation")[1].click()
    wait_for(driver, lambda current: len(
        current.find_elements(By.CSS_SELECTOR, ".message-dock__window")
    ) == 2)
    check(driver.execute_script(
        "return [...document.querySelectorAll('.message-dock__window')].every(window => "
        "getComputedStyle(window).animationName === 'none');"
    ), "opening another chat does not bounce existing chat windows")
    desktop_chat_gap = driver.execute_script(
        "const chat = document.querySelector('.message-dock__window.is-active').getBoundingClientRect();"
        "const controls = [document.querySelector('.fab'), document.querySelector('#message-dock-toggle')];"
        "return Math.min(...controls.map(control => control.getBoundingClientRect().left - chat.right));"
    )
    check(desktop_chat_gap >= 15, "desktop chat tabs leave space beside the listing and messages buttons")
    check(True, "messages dock opens and sends from separate conversation mini-chats")
    wait_for(driver, lambda current: current.execute_script(
        "const chat = document.querySelector('.message-dock__window.is-active');"
        "return chat && chat.getAnimations().every(animation => animation.playState === 'finished');"
    ))
    driver.execute_cdp_cmd(
        "Emulation.setDeviceMetricsOverride",
        {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True},
    )
    mobile_layout = driver.execute_script(
        "const navBox = document.querySelector('.bottom-nav').getBoundingClientRect();"
        "const dock = document.querySelector('#message-dock-root');"
        "const listingBox = document.querySelector('.fab').getBoundingClientRect();"
        "const messagesLink = document.querySelector('.bottom-nav a[href=\"messages.html\"]');"
        "const messagesBox = messagesLink?.getBoundingClientRect();"
        "return {"
        "  fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,"
        "  dockHidden: getComputedStyle(dock).display === 'none',"
        "  messagesLinkVisible: !!messagesBox && messagesBox.top >= navBox.top && messagesBox.bottom <= navBox.bottom,"
        "  listingButtonVisible: listingBox.width > 0 && listingBox.bottom > 0"
        "};"
    )
    check(mobile_layout["fits"] and mobile_layout["dockHidden"] and mobile_layout["messagesLinkVisible"]
          and mobile_layout["listingButtonVisible"],
          f"mobile hides the popup dock and keeps navigation available without overflow: {mobile_layout}")
    driver.execute_cdp_cmd(
        "Emulation.setDeviceMetricsOverride",
        {"width": 844, "height": 390, "deviceScaleFactor": 1, "mobile": True},
    )
    driver.execute_cdp_cmd(
        "Emulation.setTouchEmulationEnabled",
        {"enabled": True, "maxTouchPoints": 1},
    )
    landscape_dock_hidden = driver.execute_script(
        "return matchMedia('(hover: none) and (pointer: coarse)').matches "
        "&& getComputedStyle(document.querySelector('#message-dock-root')).display === 'none';"
    )
    check(landscape_dock_hidden, "mobile landscape also hides the floating messages dock")
    driver.execute_cdp_cmd(
        "Emulation.setTouchEmulationEnabled",
        {"enabled": False},
    )
    driver.execute_cdp_cmd(
        "Emulation.setDeviceMetricsOverride",
        {"width": 1425, "height": 900, "deviceScaleFactor": 1, "mobile": False},
    )

    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
    check(
        driver.find_element(By.ID, "profile-loading").get_attribute("hidden") is not None,
        "profile skeleton clears when profile content is ready",
    )
    profile_section = driver.find_element(By.ID, "my-listings-section")
    driver.execute_script(
        "arguments[0].scrollIntoView({block: 'center', behavior: 'instant'});",
        profile_section,
    )
    wait_for(driver, lambda current: current.execute_script(
        "return (window.__pageRevealAnimations || []).some(element => "
        "element.id === 'my-listings-section');"
    ))
    check(True, "profile sections animate when revealed from their initial hidden state")
    bio = driver.find_element(By.ID, "settings-bio")
    bio.send_keys("Selenium profile smoke test")
    save = driver.find_element(By.ID, "save-profile-btn")
    wait_for(driver, lambda _current: save.is_enabled())
    click_in_viewport(driver, save)
    wait_for(driver, lambda current: current.find_element(
        By.ID, "settings-profile-success"
    ).text == "Profile updated")
    check(True, "profile changes save for the guest session and show confirmation")


def test_requests(driver, base_url):
    driver.get(base_url + "requests.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "requests-list")))
    wait_for(driver, lambda current: current.find_element(
        By.ID, "requests-list"
    ).get_attribute("aria-busy") == "false")
    check(
        not driver.find_elements(By.CSS_SELECTOR, "#requests-list .skeleton"),
        "request skeletons clear after requests load",
    )
    initial_count = len(driver.find_elements(By.CSS_SELECTOR, ".request-card"))
    check(initial_count >= 1, "requests page renders its seed requests")

    driver.find_element(By.ID, "toggle-form-btn").click()
    driver.find_element(By.ID, "request-title").send_keys("Selenium desk lamp")
    Select(driver.find_element(By.ID, "request-category")).select_by_visible_text("Electronics")
    driver.find_element(By.ID, "request-budget").send_keys("450")
    driver.find_element(By.ID, "request-description").send_keys(
        "A working desk lamp for my study area."
    )
    submit = driver.find_element(By.ID, "request-submit")
    wait_for(driver, lambda _current: submit.is_enabled())
    submit.click()
    wait_for(driver, EC.visibility_of_element_located(
        (By.XPATH, "//*[contains(@class,'request-card__title') and normalize-space()='Selenium desk lamp']")
    ))
    check(
        len(driver.find_elements(By.CSS_SELECTOR, ".request-card")) == initial_count + 1,
        "valid request submits and appears in the list",
    )

    driver.find_element(By.CSS_SELECTOR, '[data-category="Electronics"]').click()
    wait_for(driver, EC.visibility_of_element_located(
        (By.XPATH, "//*[contains(@class,'request-card__title') and normalize-space()='Selenium desk lamp']")
    ))
    check(
        all("Electronics" in card.text for card in driver.find_elements(By.CSS_SELECTOR, ".request-card")),
        "request category filter shows matching cards",
    )
    driver.refresh()
    wait_for(driver, EC.visibility_of_element_located(
        (By.XPATH, "//*[contains(@class,'request-card__title') and normalize-space()='Selenium desk lamp']")
    ))
    check(True, "posted request persists after reload")


def test_create_listing(driver, base_url):
    driver.get(base_url + "create-listing.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "create-listing-form")))
    driver.find_element(By.ID, "title").send_keys("Selenium Test Notebook")
    driver.find_element(By.ID, "price").send_keys("250")
    Select(driver.find_element(By.ID, "category")).select_by_visible_text("Books")
    driver.find_element(By.CSS_SELECTOR, 'input[name="condition"]').click()
    driver.find_element(By.ID, "description").send_keys(
        "A lightly used notebook created for a listing flow test."
    )
    driver.find_element(By.ID, "location").send_keys("Test Campus")
    driver.find_element(By.ID, "listing-image").send_keys(
        str(ROOT / "assets" / "images" / "products" / "vintage-denim-jacket.jpg")
    )
    wait_for(driver, lambda current: (
        current.find_element(By.ID, "image-preview-image").get_attribute("src")
        or current.find_element(By.ID, "image-error").text
    ))
    preview_src = driver.find_element(By.ID, "image-preview-image").get_attribute("src") or ""
    image_error = driver.find_element(By.ID, "image-error").text
    check(
        preview_src.startswith("data:image/webp;base64,"),
        f"item photo is optimized for preview: {image_error}",
    )
    submit = driver.find_element(By.ID, "submit-btn")
    wait_for(driver, lambda _current: submit.is_enabled())
    click_in_viewport(driver, submit)
    wait_for(driver, lambda current: "product.html?id=" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".product-info__title")))
    check(
        driver.find_element(By.CSS_SELECTOR, ".product-info__title").text == "Selenium Test Notebook",
        "valid listing saves and opens its product detail",
    )
    saved_image = driver.execute_script(
        """
        const products = JSON.parse(localStorage.getItem('redeal_created_products') || '[]');
        return products.find(product => product.title === 'Selenium Test Notebook')?.image || '';
        """
    )
    check(
        saved_image.startswith("data:image/webp;base64,"),
        "uploaded item photo is optimized and persists with the guest listing",
    )
    return driver.current_url


def test_product_actions(driver, base_url, product_url):
    driver.get(base_url + "product.html?id=1")
    title = wait_for(driver, EC.visibility_of_element_located(
        (By.CSS_SELECTOR, ".product-info__title")
    ))
    check(
        driver.find_element(By.ID, "product-detail-container").get_attribute("aria-busy") == "false"
        and not driver.find_elements(By.CSS_SELECTOR, "#product-detail-container .skeleton"),
        "product skeleton clears after listing details load",
    )
    check(bool(title.text), "product detail loads a valid catalog product")

    favorite = driver.find_element(By.CSS_SELECTOR, '[data-action="toggle-favorite"]')
    original = favorite.get_attribute("aria-pressed")
    click_in_viewport(driver, favorite)
    wait_for(driver, lambda _current: favorite.get_attribute("aria-pressed") != original)
    check(True, "product favorite action toggles")

    click_in_viewport(driver, driver.find_element(By.CSS_SELECTOR, '[data-action="make-offer"]'))
    offer = wait_for(driver, EC.visibility_of_element_located((By.ID, "offer-input")))
    offer.send_keys("1200")
    submit = driver.find_element(By.CSS_SELECTOR, ".modal__footer .btn--primary")
    wait_for(driver, lambda _current: submit.is_enabled())
    submit.click()
    wait_for(driver, EC.visibility_of_element_located(
        (By.XPATH, "//*[contains(@class,'modal') and contains(.,'Offer Sent')]")
    ))
    driver.find_element(By.CSS_SELECTOR, ".modal__footer .btn--primary").click()
    check(True, "valid offer completes with a confirmation")

    driver.get(product_url)
    wait_for(driver, lambda current: current.find_element(
        By.CSS_SELECTOR, ".product-info__title").text == "Selenium Test Notebook")
    check(
        True,
        "created listing remains available at its generated product URL",
    )

def test_message_seller(driver, base_url):
    driver.get(base_url + "product.html?id=1")
    wait_for(driver, EC.visibility_of_element_located(
        (By.CSS_SELECTOR, ".product-info__title")
    ))
    driver.execute_script(
        "sessionStorage.setItem('redeal_active_conversation', 'c_2');"
    )
    message_button = driver.find_element(By.CSS_SELECTOR, '[data-action="message-seller"]')
    click_in_viewport(driver, message_button)
    wait_for(driver, lambda current: "messages.html" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".chat--thread-open")))
    check(
        driver.find_element(By.ID, "thread-name").text == "Arjay Cedigo"
        and driver.find_element(By.ID, "thread-product-title").text == "Vintage Denim Jacket"
        and "id=1" in driver.find_element(By.ID, "thread-product").get_attribute("href"),
        "Message Seller opens the seller's product-specific conversation",
    )
    check(
        driver.execute_script(
            "return sessionStorage.getItem('redeal_active_conversation') === 'c_1';"
        ),
        "product conversation takes priority over the previously opened chat",
    )
    driver.get(base_url + "messages.html?request=req_seed_1")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".chat--thread-open")))
    check(
        driver.find_element(By.ID, "thread-name").text == "Maria S."
        and driver.find_element(By.ID, "thread-product-title").text == "Calculus textbook (Stewart)"
        and driver.find_element(By.ID, "thread-product").get_attribute("href").endswith("requests.html"),
        "request conversations keep their request context in the thread",
    )

def test_manage_own_listing(driver, base_url, product_url):
    listing_id = parse_qs(urlparse(product_url).query)["id"][0]
    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
    listing = wait_for(driver, EC.visibility_of_element_located(
        (By.CSS_SELECTOR, ".profile-listing")
    ))
    edit_link = listing.find_element(By.CSS_SELECTOR, '[data-action="edit-listing"]')
    check(
        f"edit={listing_id}" in edit_link.get_attribute("href"),
        "profile shows edit and remove controls for the user's listing",
    )
    click_in_viewport(driver, edit_link)
    wait_for(driver, lambda current: (
        "create-listing.html" in current.current_url
        and f"edit={listing_id}" in current.current_url
    ))
    title_input = wait_for(driver, EC.visibility_of_element_located((By.ID, "title")))
    check(
        title_input.get_attribute("value") == "Selenium Test Notebook",
        "edit form loads the owned listing's existing values",
    )
    title_input.clear()
    title_input.send_keys("Selenium Updated Notebook")
    save_button = driver.find_element(By.ID, "submit-btn")
    wait_for(driver, lambda _current: save_button.is_enabled())
    click_in_viewport(driver, save_button)
    wait_for(driver, lambda current: (
        "product.html" in current.current_url
        and f"id={listing_id}" in current.current_url
    ))
    wait_for(driver, EC.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".product-info__title"), "Selenium Updated Notebook"
    ))
    check(True, "listing edits save and appear on the product page")

    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
    remove_button = wait_for(driver, EC.element_to_be_clickable((
        By.CSS_SELECTOR,
        f'[data-action="remove-listing"][data-listing-id="{listing_id}"]',
    )))
    click_in_viewport(driver, remove_button)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".modal-overlay")))
    driver.find_element(
        By.XPATH,
        "//div[contains(@class,'modal__footer')]//button[normalize-space()='Remove Listing']",
    ).click()
    wait_for(driver, lambda current: not current.find_elements(
        By.CSS_SELECTOR,
        f'[data-action="remove-listing"][data-listing-id="{listing_id}"]',
    ))
    check(
        driver.execute_script(
            "return !JSON.parse(localStorage.getItem('redeal_created_products') || '[]')"
            ".some(product => String(product.id) === arguments[0]);",
            listing_id,
        ),
        "removing a listing deletes it from the user's saved listings",
    )

    driver.get(base_url + "create-listing.html?edit=1")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".modal-overlay")))
    driver.find_element(
        By.XPATH,
        "//div[contains(@class,'modal__footer')]//button[normalize-space()='OK']",
    ).click()
    wait_for(driver, lambda current: (
        "profile.html" in current.current_url
        and "my-listings-section" in current.current_url
    ))
    check(True, "edit route rejects listings that do not belong to the current user")


def test_messages(driver, base_url):
    driver.get(base_url + "messages.html")
    wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, ".chat__item")))
    wait_for(driver, lambda current: current.find_element(
        By.ID, "conversation-list"
    ).get_attribute("aria-busy") == "false")
    check(
        driver.find_element(By.ID, "conversation-list").get_attribute("aria-busy") == "false"
        and not driver.find_elements(By.CSS_SELECTOR, "#conversation-list .skeleton"),
        "conversation skeletons clear after messages load",
    )
    initial = len(driver.find_elements(By.CSS_SELECTOR, ".chat__item"))
    check(initial > 0, "messages page renders seeded conversations")

    driver.find_element(By.CSS_SELECTOR, ".chat__item").click()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".chat--thread-open")))
    input_box = driver.find_element(By.ID, "message-input")
    input_box.send_keys("Is this still available?")
    send = driver.find_element(By.ID, "send-btn")
    wait_for(driver, lambda _current: send.is_enabled())
    send.click()
    wait_for(driver, EC.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".bubble--me:last-child .bubble__text"),
        "Is this still available?",
    ))
    wait_for(driver, EC.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".bubble--them:last-child .bubble__text"),
        "Yes, it is still available!",
    ), timeout=8)
    check(True, "message composer sends and receives the simulated reply")


def test_marketplace(driver, base_url):
    driver.get(base_url + "marketplace.html")
    wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, "#listings-grid .product-card")))
    wait_for(driver, lambda current: current.find_element(
        By.ID, "listings-grid"
    ).get_attribute("aria-busy") == "false")
    check(
        driver.find_element(By.ID, "listings-grid").get_attribute("aria-busy") == "false"
        and not driver.find_elements(By.CSS_SELECTOR, "#listings-grid .skeleton"),
        "listing skeletons clear after marketplace data loads",
    )
    Select(driver.find_element(By.ID, "category-filter")).select_by_value("electronics")
    wait_for(driver, lambda current: all(
        card.text.split("•", 1)[0].strip().lower() == "electronics"
        for card in current.find_elements(By.CSS_SELECTOR, ".product-card__meta")
    ))
    check(True, "marketplace category filter narrows results")

    search = driver.find_element(By.ID, "search-input")
    search.send_keys("no-match-selenium-query")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "empty-state")))
    check(True, "marketplace search shows its empty state for unmatched results")
    search.clear()
    search.send_keys(Keys.ENTER)
    Select(driver.find_element(By.ID, "category-filter")).select_by_value("all")
    wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, "#listings-grid .product-card")))
    Select(driver.find_element(By.ID, "sort-filter")).select_by_value("oldest")
    check(
        driver.find_element(By.ID, "sort-filter").get_attribute("value") == "oldest",
        "marketplace sorting control accepts a different sort order",
    )


def test_login_validation(driver, base_url):
    driver.execute_script("localStorage.clear(); sessionStorage.clear();")
    driver.get(base_url + "login.html")
    email = wait_for(driver, EC.visibility_of_element_located((By.ID, "email")))
    submit = driver.find_element(By.ID, "submit-btn")
    check(
        driver.find_element(By.ID, "remember-me").is_selected(),
        "login persistence is enabled by default",
    )
    email.send_keys("tester@example.invalid")
    check(
        not driver.find_element(By.ID, "password-error").is_displayed(),
        "entering email does not show a password error before the password field is touched",
    )
    check(not submit.is_enabled(), "login remains disabled until both fields are complete")
    driver.find_element(By.ID, "password").send_keys("not-a-real-password")
    check(submit.is_enabled(), "login enables after valid email and password are entered")


def test_login(driver, base_url):
    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
    click_in_viewport(driver, driver.find_element(By.ID, "logout-btn"))
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".modal__footer")))
    driver.find_element(
        By.XPATH, "//div[contains(@class,'modal__footer')]//button[normalize-space()='Log Out']"
    ).click()
    wait_for(driver, lambda current: "index.html" in current.current_url)
    driver.get(base_url + "login.html")
    wait_for(driver, EC.element_to_be_clickable((By.ID, "demo-bypass-btn"))).click()
    wait_for(driver, lambda current: "index.html" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__trigger")))
    check(True, "logout clears the session and guest login starts a new session")


def test_responsive_routes(driver, base_url):
    for route in ROUTES:
        driver.get(base_url + route)
        if route in PROTECTED_ROUTES:
            wait_for(driver, lambda current: route in current.current_url)
        else:
            wait_for(driver, EC.presence_of_element_located((By.TAG_NAME, "main")))
        route_label = route.split("?")[0]
        current_route = urlparse(driver.current_url).path.rsplit("/", 1)[-1]
        if current_route == "cart.html":
            wait_for(driver, lambda current: current.find_element(
                By.ID, "cart-container"
            ).get_attribute("aria-busy") == "false")
        if current_route == "settings.html":
            wait_for(driver, EC.visibility_of_element_located((By.ID, "settings-content")))
            check(
                driver.find_element(By.ID, "settings-loading").get_attribute("hidden") is not None,
                "settings skeleton clears when account settings are ready",
            )
            Select(driver.find_element(By.ID, "settings-theme")).select_by_value("dark")
            wait_for(driver, lambda current: current.execute_script(
                "return document.documentElement.dataset.theme === 'dark';"
            ))
            check(driver.execute_script(
                "return getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim() === '#14111B';"
            ), "dark theme applies the dark design tokens")
            driver.get(base_url + "marketplace.html")
            wait_for(driver, EC.presence_of_all_elements_located((By.CSS_SELECTOR, ".product-card")))
            check(
                driver.execute_script("return document.documentElement.dataset.theme") == "dark",
                "dark theme persists across page navigation",
            )
            driver.get(base_url + "settings.html")
            wait_for(driver, EC.visibility_of_element_located((By.ID, "settings-content")))
            theme_select = Select(driver.find_element(By.ID, "settings-theme"))
            theme_select.select_by_value("system")
            driver.execute_cdp_cmd(
                "Emulation.setEmulatedMedia",
                {"features": [{"name": "prefers-color-scheme", "value": "dark"}]},
            )
            wait_for(driver, lambda current: current.execute_script(
                "return document.documentElement.dataset.theme === 'dark';"
            ))
            check(True, "system theme follows a dark device preference")
            driver.execute_cdp_cmd(
                "Emulation.setEmulatedMedia",
                {"features": [{"name": "prefers-color-scheme", "value": "light"}]},
            )
            wait_for(driver, lambda current: current.execute_script(
                "return document.documentElement.dataset.theme === 'light';"
            ))
            check(True, "system theme follows a light device preference")
            driver.execute_cdp_cmd("Emulation.setEmulatedMedia", {"features": []})
            theme_select.select_by_value("light")
            wait_for(driver, lambda current: current.execute_script(
                "return document.documentElement.dataset.theme === 'light';"
            ))
        if current_route in MESSAGE_DOCK_ROUTES:
            wait_for(driver, EC.presence_of_element_located(
                (By.ID, "message-dock-toggle")))
            check(True, f"messages dock appears on {current_route}")
        elif current_route in MESSAGE_DOCK_EXCLUDED_ROUTES:
            check(
                not driver.find_elements(By.ID, "message-dock-toggle"),
                f"messages dock is excluded on {current_route}",
            )
        else:
            raise AssertionError(f"Unexpected page while testing the messages dock: {current_route}")
        if current_route != "legal.html":
            message_link = driver.find_elements(
                By.CSS_SELECTOR, '.header__nav-link[href="messages.html"]')
            check(message_link and not message_link[0].find_elements(By.CSS_SELECTOR, "svg"),
                  f"top navigation Messages link has no icon on {current_route}")
        for width, height in ((1440, 900), (390, 844)):
            driver.execute_cdp_cmd(
                "Emulation.setDeviceMetricsOverride",
                {
                    "width": width,
                    "height": height,
                    "deviceScaleFactor": 1,
                    "mobile": width < 600,
                },
            )
            wait_for(driver, lambda current: current.execute_script(
                "return window.innerWidth === arguments[0];",
                width,
            ))
            assert_no_horizontal_overflow(driver, route_label)
        driver.execute_cdp_cmd("Emulation.clearDeviceMetricsOverride", {})
        if current_route == "product.html":
            for width in (390, 320):
                driver.execute_cdp_cmd(
                    "Emulation.setDeviceMetricsOverride",
                    {
                        "width": width,
                        "height": 844,
                        "deviceScaleFactor": 1,
                        "mobile": True,
                    },
                )
                action_bar_layout = driver.execute_script(
                    "const actionBar = document.querySelector('.action-bar');"
                    "const bar = actionBar.getBoundingClientRect();"
                    "const nav = document.querySelector('.bottom-nav').getBoundingClientRect();"
                    "const actions = [...document.querySelectorAll('.action-bar__item')];"
                    "return {"
                    "  outsideAnimatedMain: !actionBar.closest('main'),"
                    "  aboveNavigation: bar.bottom <= nav.top + 1,"
                    "  actionsFit: actions.every(action => {"
                    "    const rect = action.getBoundingClientRect();"
                    "    return rect.left >= 0 && rect.right <= document.documentElement.clientWidth + 1"
                    "      && action.scrollWidth <= action.clientWidth + 1;"
                    "  })"
                    "};"
                )
                check(
                    action_bar_layout["outsideAnimatedMain"]
                    and action_bar_layout["aboveNavigation"]
                    and action_bar_layout["actionsFit"],
                    f"product action bar fits above mobile navigation at {width}px: {action_bar_layout}",
                )
                assert_no_horizontal_overflow(driver, f"{route_label} at {width}px")
            driver.execute_cdp_cmd("Emulation.clearDeviceMetricsOverride", {})


def test_browser_errors(driver):
    errors = driver.execute_script("return window.__siteTestErrors || [];")
    check(not errors, f"no JavaScript console or unhandled-promise errors: {errors}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=("chrome", "edge"), default="chrome")
    args = parser.parse_args()

    with serve_site() as base_url:
        test_build_outputs()
        driver = create_driver(args.browser)
        driver.execute_cdp_cmd(
            "Page.addScriptToEvaluateOnNewDocument",
            {"source": ERROR_CAPTURE},
        )
        driver.execute_cdp_cmd(
            "Page.addScriptToEvaluateOnNewDocument",
            {"source": """
              window.__floatingButtonsMountedTogether = false;
              const observer = new MutationObserver(() => {
                if (!document.querySelector('.fab')) return;
                window.__floatingButtonsMountedTogether = Boolean(
                  document.querySelector('#message-dock-toggle')
                );
                observer.disconnect();
              });
              observer.observe(document, { childList: true, subtree: true });
            """},
        )
        try:
            driver.get(base_url + "index.html")
            wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".hero")))
            check(True, "React homepage renders")
            check(
                driver.execute_script("return window.__floatingButtonsMountedTogether;"),
                "listing and messages buttons mount before the same paint",
            )
            check(
                not driver.find_elements(By.CSS_SELECTOR, "#root .home-skeleton"),
                "homepage startup skeleton clears after React mounts",
            )
            test_login_validation(driver, base_url)
            test_unauthenticated_redirects(driver, base_url)
            test_page_reveal_animations(driver, base_url)
            test_legacy_account_migration(driver, base_url)
            test_signup_and_profile(driver, base_url)
            test_requests(driver, base_url)
            product_url = test_create_listing(driver, base_url)
            test_product_actions(driver, base_url, product_url)
            test_message_seller(driver, base_url)
            test_manage_own_listing(driver, base_url, product_url)
            test_messages(driver, base_url)
            test_marketplace(driver, base_url)
            test_login(driver, base_url)
            test_responsive_routes(driver, base_url)
            test_browser_errors(driver)
            print(f"All multi-page smoke checks passed in {args.browser.title()}.")
        finally:
            driver.quit()


if __name__ == "__main__":
    main()
