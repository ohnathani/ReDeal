"""Phase 11 integration tests: shopping cart + dedicated settings page.

Covers the Phase 11 spec's integration checks end-to-end against the built
site (dist/): nav cart badge placement and sync, add-to-cart from cards and
product detail, duplicate prevention (unique listings, qty 1), cart page
contents/summary/empty state/clear-confirm, localStorage ID persistence with
price recalculation, unavailable listings blocking checkout, settings page
separation from profile, working + honestly-marked controls, preference
persistence across reload, responsive overflow at 1440/390, and zero
console errors.

Run from the project root:  python tools/test_phase11.py
"""

import json
import time

from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC

from test_site_smoke import (
    ERROR_CAPTURE,
    check,
    create_driver,
    serve_site,
    wait_for,
)


def set_input(driver, element_id, value):
    """Set an input value via JS (headless trusted-key issues) + fire events."""
    driver.execute_script(
        "const el = document.getElementById(arguments[0]);"
        "el.value = arguments[1];"
        "el.dispatchEvent(new Event('input', {bubbles: true}));"
        "el.dispatchEvent(new Event('change', {bubbles: true}));",
        element_id,
        value,
    )


def guest_login(driver, base_url):
    driver.get(base_url + "login.html")
    wait_for(driver, EC.element_to_be_clickable((By.ID, "demo-bypass-btn"))).click()
    wait_for(driver, lambda current: "login.html" not in current.current_url)
    check(True, "guest login establishes a session")


def badge_count(driver):
    return int(driver.execute_script(
        "const b = document.querySelector('.header__cart-link [data-cart-count]');"
        "return b ? b.textContent : '0';"
    ))


def parse_peso(text):
    return int(text.replace("₱", "").replace(",", "").strip())


def test_cart_nav_and_add_from_marketplace(driver, base_url):
    driver.get(base_url + "marketplace.html")
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, "#listings-grid .product-card")))

    # Cart lives between New Listing and the profile control on desktop,
    # and remains the rightmost item of the bottom nav.
    layout = driver.execute_script(
        "const topbar = document.querySelector('.header__topbar');"
        "const actions = topbar && topbar.querySelector('.auth-actions');"
        "const link = actions && actions.querySelector(':scope > [data-cart-link]');"
        "const listing = actions && actions.querySelector('.header__new-listing');"
        "const profile = actions && actions.querySelector('.user-menu__trigger');"
        "const bottom = document.querySelector('.bottom-nav');"
        "const lastBottom = bottom && bottom.lastElementChild;"
        "const children = actions ? Array.from(actions.children) : [];"
        "return {"
        "  headerOrder: !!(listing && link && profile && "
        "children.indexOf(listing) < children.indexOf(link) && "
        "children.indexOf(link) < children.indexOf(profile)),"
        "  bottomLast: !!(lastBottom && lastBottom.hasAttribute('data-cart-link')),"
        "  badgeHidden: document.querySelector('.header__cart-link [data-cart-count]').hidden,"
        "};"
    )
    check(layout["headerOrder"], "cart link is between New Listing and the profile control")
    check(layout["bottomLast"], "cart link is the rightmost bottom-nav item")
    check(layout["badgeHidden"], "cart badge is hidden while the cart is empty")

    # Add first product from its card
    first_btn = driver.find_element(By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]")
    first_title = driver.find_element(By.CSS_SELECTOR, "#listings-grid .product-card__title").text
    first_btn.click()
    wait_for(driver, lambda current: badge_count(current) == 1)
    check(True, "add-to-cart on a marketplace card increments the nav badge to 1")
    cart_link = driver.find_element(By.CSS_SELECTOR, ".header__cart-link")
    ActionChains(driver).move_to_element(cart_link).perform()
    preview = wait_for(driver, EC.visibility_of_element_located((By.ID, "cart-hover-preview")))
    check(
        first_title in preview.text and "View cart" in preview.text,
        "hovering the cart previews its saved item and cart link",
    )
    ActionChains(driver).move_to_element(
        driver.find_element(By.CSS_SELECTOR, ".header__new-listing")
    ).perform()
    wait_for(driver, lambda current: not current.find_element(
        By.ID, "cart-hover-preview"
    ).is_displayed())
    check(True, "cart preview closes after the pointer leaves it")
    wait_for(driver, lambda current: "is-in-cart" in current.find_element(
        By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]").get_attribute("class"))
    check(True, "card button flips to In Cart state (aria-pressed synced)")

    # Duplicate add must be a no-op (second-hand listings are unique, qty 1).
    # Clicking an in-cart button opens the cart page instead of duplicating.
    driver.find_element(By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]").click()
    wait_for(driver, lambda current: "cart.html" in current.current_url)
    time.sleep(0.4)
    check(badge_count(driver) == 1, "adding the same listing twice does not duplicate (qty stays 1)")

    # Add a second, different product from another card
    driver.get(base_url + "marketplace.html")
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]")))
    buttons = driver.find_elements(By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]")
    for btn in buttons[1:]:
        if "is-in-cart" not in btn.get_attribute("class"):
            btn.click()
            break
    wait_for(driver, lambda current: badge_count(current) == 2)
    check(True, "adding a different product increments the badge to 2")
    return None


def test_add_from_product_detail(driver, base_url):
    # Pick the first catalog product that is not already in the cart
    product_id = driver.execute_script(
        "const inCart = new Set(JSON.parse(localStorage.getItem('redeal_cart') || '[]'));"
        "for (let id = 1; id <= 50; id++) { if (!inCart.has(String(id))) return String(id); }"
        "return '1';"
    )
    driver.get(base_url + f"product.html?id={product_id}")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".product-info__title")))
    before = badge_count(driver)
    driver.find_element(By.CSS_SELECTOR, '[data-action="add-to-cart"]').click()
    wait_for(driver, lambda current: badge_count(current) == before + 1)
    pressed = driver.execute_script(
        "return document.querySelector('[data-action=\"add-to-cart\"]').getAttribute('aria-pressed');"
    )
    check(pressed == "true", f"product detail Add to Cart (id={product_id}) increments badge and sets aria-pressed")


def test_badge_persists_across_pages(driver, base_url):
    count = badge_count(driver)
    for route in ("index.html", "marketplace.html", "requests.html"):
        driver.get(base_url + route)
        wait_for(driver, lambda current: current.execute_script(
            "return !!document.querySelector('.header__cart-link [data-cart-count]');"))
        check(badge_count(driver) == count, f"cart badge ({count}) consistent on {route}")
        if route == "index.html":
            cart_link = driver.find_element(By.CSS_SELECTOR, ".header__cart-link")
            ActionChains(driver).move_to_element(cart_link).perform()
            preview = wait_for(driver, EC.visibility_of_element_located(
                (By.ID, "cart-hover-preview")))
            check("View cart" in preview.text and "₱" in preview.text,
                  "homepage cart hover shows saved items and subtotal")
            ActionChains(driver).move_to_element(
                driver.find_element(By.CSS_SELECTOR, ".header__brand")
            ).perform()
            wait_for(driver, lambda current: not current.find_element(
                By.ID, "cart-hover-preview"
            ).is_displayed())


def test_cart_page_contents(driver, base_url):
    driver.get(base_url + "cart.html")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-item")))
    items = driver.find_elements(By.CSS_SELECTOR, ".cart-item")
    count = badge_count(driver)
    check(len(items) == count, f"cart page lists all {count} saved items")
    check(all("Qty 1" in item.text for item in items), "every item shows Qty 1 (unique listing)")

    prices = [parse_peso(item.find_element(By.CSS_SELECTOR, ".cart-item__price").text)
              for item in items if item.find_element(By.CSS_SELECTOR, ".cart-item__price")]
    subtotal = parse_peso(driver.find_element(By.ID, "cart-subtotal").text)
    total = parse_peso(driver.find_element(By.ID, "cart-total").text)
    check(subtotal == sum(prices) and total == sum(prices),
          f"subtotal/total recalculated from live prices (₱{sum(prices):,})")
    check(not driver.find_element(By.ID, "checkout-btn").get_attribute("disabled"),
          "checkout enabled when all items are available")

    # Persistence across reload
    driver.refresh()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-item")))
    check(len(driver.find_elements(By.CSS_SELECTOR, ".cart-item")) == count,
          "cart survives a page reload (localStorage IDs)")

    # Remove one item -> count and subtotal update
    driver.find_element(By.CSS_SELECTOR, ".cart-item [data-action='remove-cart-item']").click()
    wait_for(driver, lambda current: len(current.find_elements(By.CSS_SELECTOR, ".cart-item")) == count - 1)
    wait_for(driver, lambda current: badge_count(current) == count - 1)
    check(True, "removing an item updates the list, badge, and summary")


def test_unavailable_blocks_checkout(driver, base_url):
    # Inject a bogus product ID straight into storage, then reload the cart
    driver.execute_script(
        "const ids = JSON.parse(localStorage.getItem('redeal_cart') || '[]');"
        "ids.push('999999');"
        "localStorage.setItem('redeal_cart', JSON.stringify(ids));"
        "window.dispatchEvent(new Event('storage'));"
    )
    driver.get(base_url + "cart.html")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-item--unavailable")))
    check(True, "unknown/sold listing renders as an unavailable cart item")
    notice = driver.find_element(By.CSS_SELECTOR, ".cart-summary__notice")
    check("excluded" in notice.text, "summary notice explains unavailable items are excluded")
    checkout = driver.find_element(By.ID, "checkout-btn")
    check(checkout.get_attribute("disabled") is not None
          and checkout.get_attribute("aria-disabled") == "true",
          "checkout is disabled while an item is unavailable")
    driver.execute_script("localStorage.setItem('redeal_cart', JSON.stringify([]));")
    driver.get(base_url + "cart.html")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-empty")))
    check(True, "empty cart state renders after removing all items")


def test_clear_cart_confirm(driver, base_url):
    driver.get(base_url + "marketplace.html")
    wait_for(driver, EC.presence_of_element_located(
        (By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]")))
    driver.find_element(By.CSS_SELECTOR, "#listings-grid .product-card [data-cart-btn]").click()
    wait_for(driver, lambda current: badge_count(current) == 1)
    driver.get(base_url + "cart.html")
    wait_for(driver, EC.element_to_be_clickable((By.ID, "clear-cart-btn"))).click()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".modal__footer")))
    driver.find_element(By.XPATH,
        "//div[contains(@class,'modal__footer')]//button[normalize-space()='Clear cart']").click()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-empty")))
    check(badge_count(driver) == 0, "clear-cart (with confirmation) empties the cart and resets the badge")


def test_settings_page(driver, base_url):
    driver.get(base_url + "settings.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "settings-content")))
    for section in ("settings-account-heading", "settings-appearance-heading",
                    "settings-notifications-heading", "settings-privacy-heading",
                    "settings-general-heading"):
        check(driver.find_element(By.ID, section), f"settings section present: {section}")
    password_note = driver.find_element(By.ID, "settings-account-heading").find_element(
        By.XPATH, "following-sibling::p").text.lower()
    check("password changes are not available" in password_note or "unavailable" in password_note,
        "password change honestly marked unavailable")

    # Motion preference applies immediately and persists across reload
    driver.execute_script(
        "const el = document.getElementById('settings-motion');"
        "el.value = 'reduced';"
        "el.dispatchEvent(new Event('change', {bubbles: true}));"
    )
    wait_for(driver, lambda current: current.execute_script(
        "return document.documentElement.dataset.motion;") == "reduced")
    check(True, "motion=reduced applies to <html data-motion> immediately")
    driver.refresh()
    wait_for(driver, EC.visibility_of_element_located((By.ID, "settings-content")))
    check(driver.execute_script("return document.documentElement.dataset.motion;") == "reduced",
          "motion preference persists after reload")
    check(driver.find_element(By.ID, "settings-motion").get_attribute("value") == "reduced",
          "motion select reflects the stored value after reload")

    # Notification toggle persists
    driver.execute_script(
        "const el = document.getElementById('notif-toasts');"
        "el.checked = false;"
        "el.dispatchEvent(new Event('change', {bubbles: true}));"
    )
    stored = json.loads(driver.execute_script("return localStorage.getItem('redeal_settings');"))
    check(stored["notifications"]["toasts"] is False, "notification toggle persisted to localStorage")

    # Reset to defaults (JS click — a toast may briefly overlap the button)
    driver.execute_script("document.getElementById('reset-settings-btn').click();")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".modal__footer")))
    driver.find_element(By.XPATH,
        "//div[contains(@class,'modal__footer')]//button[normalize-space()='Reset']").click()
    wait_for(driver, lambda current: current.execute_script(
        "return document.documentElement.dataset.motion;") == "full")
    check(driver.find_element(By.ID, "notif-toasts").is_selected(),
          "reset-to-defaults restores full motion and default toggles")


def test_profile_settings_separation(driver, base_url):
    driver.get(base_url + "profile.html")
    wait_for(driver, EC.visibility_of_element_located((By.ID, "profile-content")))
    check(driver.find_element(By.ID, "edit-profile"), "profile has the Edit Profile section")
    check(not driver.find_elements(By.CSS_SELECTOR, "section#settings"),
          "profile no longer embeds a settings section")
    shortcuts = {a.text.strip(): (a.get_attribute("href") or "") for a in
                 driver.find_elements(By.CSS_SELECTOR, ".profile-shortcuts a")}
    check(shortcuts.get("Settings", "").endswith("settings.html"),
          "profile shortcuts link Settings to settings.html")

    driver.get(base_url + "index.html")
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__trigger")))
    driver.find_element(By.CSS_SELECTOR, ".user-menu__trigger").click()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__item")))
    menu = {a.text.strip(): (a.get_attribute("href") or "") for a in
            driver.find_elements(By.CSS_SELECTOR, ".user-menu__item")}
    check(menu.get("Settings", "").endswith("settings.html"), "homepage user menu Settings -> settings.html")
    check(menu.get("Cart", "").endswith("cart.html"), "homepage user menu Cart -> cart.html")


def test_homepage_cart_link_survives_rerenders(driver, base_url):
    """Regression: the cart link is React-rendered (CartNavLink), so menu toggles,
    search typing, and cart updates must never drop or duplicate it."""
    driver.get(base_url + "index.html")
    wait_for(driver, EC.presence_of_element_located((By.CSS_SELECTOR, ".header__topbar [data-cart-link]")))

    def cart_links():
        return driver.execute_script(
            "const actions = document.querySelector('.header__auth .auth-actions');"
            "const listing = actions && actions.querySelector('.header__new-listing');"
            "const cart = actions && actions.querySelector(':scope > [data-cart-link]');"
            "const profile = actions && actions.querySelector('.user-menu__trigger');"
            "const children = actions ? Array.from(actions.children) : [];"
            "return {"
            "  headerOrder: !!(listing && cart && profile && "
            "children.indexOf(listing) < children.indexOf(cart) && "
            "children.indexOf(cart) < children.indexOf(profile)),"
            "  topbarCount: document.querySelectorAll('.header__topbar [data-cart-link]').length,"
            "  bottom: !!document.querySelector('.bottom-nav > [data-cart-link]'),"
            "  bottomLast: document.querySelector('.bottom-nav').lastElementChild"
            "               && document.querySelector('.bottom-nav').lastElementChild.hasAttribute('data-cart-link'),"
            "  bottomCount: document.querySelectorAll('.bottom-nav [data-cart-link]').length"
            "};")

    links = cart_links()
    check(links["headerOrder"] and links["topbarCount"] == 1,
          "homepage cart is between New Listing and the profile control")
    check(links["bottom"] and links["bottomLast"] and links["bottomCount"] == 1,
          "homepage bottom nav has exactly one cart link as the last item")

    # Force React re-renders: open + close the user menu, type in the search box
    trigger = driver.find_element(By.CSS_SELECTOR, ".user-menu__trigger")
    trigger.click()
    wait_for(driver, EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__item")))
    trigger.click()
    search = driver.find_element(By.CSS_SELECTOR, ".header__search input")
    driver.execute_script(
        "const el = arguments[0]; el.value = 'bike';"
        "el.dispatchEvent(new Event('input', {bubbles: true}));", search)

    links = cart_links()
    check(links["headerOrder"] and links["topbarCount"] == 1 and links["bottom"] and links["bottomCount"] == 1,
          "cart link still present exactly once (topbar + bottom nav) after React re-renders")

    # Add to cart from a homepage card: badge must update live and the link must stay
    before = badge_count(driver)
    driver.execute_script(
        "document.querySelector('.product-card__cart-btn').scrollIntoView({block: 'center'});")
    card_btn = driver.find_element(By.CSS_SELECTOR, ".product-card__cart-btn")
    driver.execute_script("arguments[0].click();", card_btn)
    wait_for(driver, lambda current: badge_count(current) == before + 1)
    links = cart_links()
    check(links["headerOrder"] and links["topbarCount"] == 1 and links["bottom"] and links["bottomCount"] == 1,
          "cart link still present exactly once after cart:changed re-render")
    check(badge_count(driver) == before + 1,
          f"homepage badge updates live on add-to-cart ({before} -> {before + 1})")


def test_responsive_and_errors(driver, base_url):
    for route in ("cart.html", "settings.html", "profile.html"):
        driver.get(base_url + route)
        wait_for(driver, EC.presence_of_element_located((By.TAG_NAME, "main")))
        for width, height in ((1440, 900), (390, 844)):
            driver.execute_cdp_cmd("Emulation.setDeviceMetricsOverride", {
                "width": width, "height": height, "deviceScaleFactor": 1,
                "mobile": width < 600,
            })
            wait_for(driver, lambda current: current.execute_script(
                "return window.innerWidth === arguments[0];", width))
            metrics = driver.execute_script(
                "return {w: document.documentElement.clientWidth,"
                "s: document.documentElement.scrollWidth};")
            check(metrics["s"] <= metrics["w"],
                  f"{route} no horizontal overflow at {width}px")
        driver.execute_cdp_cmd("Emulation.clearDeviceMetricsOverride", {})

    errors = driver.execute_script("return window.__siteTestErrors || [];")
    check(not errors, f"no JS console/unhandled errors across Phase 11 flows ({len(errors)})")


def main():
    with serve_site() as base_url:
        driver = create_driver("chrome")
        driver.execute_cdp_cmd("Page.addScriptToEvaluateOnNewDocument",
                               {"source": ERROR_CAPTURE})
        try:
            guest_login(driver, base_url)
            test_cart_nav_and_add_from_marketplace(driver, base_url)
            test_add_from_product_detail(driver, base_url)
            test_badge_persists_across_pages(driver, base_url)
            test_cart_page_contents(driver, base_url)
            test_unavailable_blocks_checkout(driver, base_url)
            test_clear_cart_confirm(driver, base_url)
            test_settings_page(driver, base_url)
            test_profile_settings_separation(driver, base_url)
            test_homepage_cart_link_survives_rerenders(driver, base_url)
            test_responsive_and_errors(driver, base_url)
            print("All Phase 11 (cart + settings) integration checks passed in Chrome.")
        finally:
            driver.quit()


if __name__ == "__main__":
    main()
