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
)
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


def test_unauthenticated_redirects(driver, base_url):
    for route in PROTECTED_ROUTES:
        driver.get(base_url + route)
        wait_for(driver, lambda current: "login.html" in current.current_url)
        query = parse_qs(urlparse(driver.current_url).query)
        check(query.get("redirect") == [route], f"{route} redirects to login with a return path")
    driver.execute_script("sessionStorage.clear();")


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

    driver.get(base_url + "login.html")
    wait_for(driver, EC.element_to_be_clickable((By.ID, "demo-bypass-btn"))).click()
    wait_for(driver, lambda current: "index.html" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__trigger")))
    check(True, "guest login establishes a session and returns to the homepage")

    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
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
    submit = driver.find_element(By.ID, "submit-btn")
    wait_for(driver, lambda _current: submit.is_enabled())
    click_in_viewport(driver, submit)
    wait_for(driver, lambda current: "product.html?id=" in current.current_url)
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".product-info__title")))
    check(
        driver.find_element(By.CSS_SELECTOR, ".product-info__title").text == "Selenium Test Notebook",
        "valid listing saves and opens its product detail",
    )
    return driver.current_url


def test_product_actions(driver, base_url, product_url):
    driver.get(base_url + "product.html?id=1")
    title = wait_for(driver, EC.visibility_of_element_located(
        (By.CSS_SELECTOR, ".product-info__title")
    ))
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
    check(
        driver.find_element(By.CSS_SELECTOR, ".product-info__title").text == "Selenium Test Notebook",
        "created listing remains available at its generated product URL",
    )


def test_messages(driver, base_url):
    driver.get(base_url + "messages.html")
    wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, ".chat__item")))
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


def test_browser_errors(driver):
    errors = driver.execute_script("return window.__siteTestErrors || [];")
    check(not errors, f"no JavaScript console or unhandled-promise errors ({len(errors)})")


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
        try:
            driver.get(base_url + "index.html")
            wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".hero")))
            check(True, "React homepage renders")
            test_unauthenticated_redirects(driver, base_url)
            test_legacy_account_migration(driver, base_url)
            test_signup_and_profile(driver, base_url)
            test_requests(driver, base_url)
            product_url = test_create_listing(driver, base_url)
            test_product_actions(driver, base_url, product_url)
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
