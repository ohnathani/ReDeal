"""Capture selected ReDeal UI states for the project presentation."""

from pathlib import Path
import time

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.edge.service import Service
from selenium.webdriver.support.ui import WebDriverWait


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "presentation_assets" / "screenshots"
BASE = "http://127.0.0.1:5173/"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
DRIVER = Path(r"C:\Users\Dev\.cache\selenium\msedgedriver\win64\158.0.4370.45\msedgedriver.exe")


def ready(driver):
    WebDriverWait(driver, 20).until(lambda d: d.execute_script("return document.readyState") == "complete")
    WebDriverWait(driver, 20).until(lambda d: d.execute_script("return !document.querySelector('[aria-busy=true]')"))
    time.sleep(1)


def shot(driver, filename):
    driver.save_screenshot(str(OUT / filename))
    print(filename, driver.current_url, driver.title)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    options = webdriver.EdgeOptions()
    options.binary_location = str(EDGE)
    options.add_argument("--headless=new")
    options.add_argument("--disable-gpu")
    options.add_argument("--hide-scrollbars")
    options.add_argument("--force-device-scale-factor=1")
    options.add_argument("--window-size=1440,1000")
    options.add_argument(f"--user-data-dir={OUT / 'edge-profile'}")
    driver = webdriver.Edge(service=Service(str(DRIVER)), options=options)
    driver.set_window_size(1440, 1000)
    driver.get(BASE)
    driver.execute_script("localStorage.setItem('redeal_user', JSON.stringify({id:'presentation-demo',name:'ReDeal Presenter',initials:'RP',email:'presenter@redeal.test',username:'redeal-presenter',bio:'Demo account for presentation screenshots.',createdAt:'2026-01-01T00:00:00.000Z',isDemo:true})); localStorage.setItem('redeal_favorites_presentation-demo', JSON.stringify(['3','7','13'])); localStorage.setItem('redeal_cart', JSON.stringify(['3','7']));")
    driver.get(BASE + "index.html")
    ready(driver)
    skip_tour = driver.find_elements(By.XPATH, "//button[contains(., 'Skip tour')]")
    if skip_tour:
        skip_tour[0].click()
        time.sleep(0.6)
    shot(driver, "01-homepage-desktop.png")

    driver.get(BASE + "marketplace.html")
    ready(driver)
    shot(driver, "02-marketplace-desktop.png")
    search = driver.find_element(By.ID, "search-input")
    search.send_keys("camera")
    time.sleep(0.5)
    shot(driver, "03-search-suggestions-desktop.png")

    driver.get(BASE + "product.html?id=3")
    ready(driver)
    shot(driver, "04-product-details-desktop.png")

    driver.get(BASE + "create-listing.html")
    ready(driver)
    shot(driver, "05-create-listing-desktop.png")

    driver.get(BASE + "messages.html")
    ready(driver)
    shot(driver, "06-messages-desktop.png")

    driver.get(BASE + "marketplace.html")
    ready(driver)
    toggle = driver.find_element(By.CSS_SELECTOR, "[data-message-action='toggle']")
    toggle.click()
    time.sleep(1)
    shot(driver, "07-floating-messages-inbox.png")
    conversations = driver.find_elements(By.CSS_SELECTOR, "[data-message-action='open-conversation']")
    if conversations:
        conversations[0].click()
        time.sleep(0.7)
        shot(driver, "08-floating-conversation-window.png")

    driver.get(BASE + "cart.html")
    ready(driver)
    shot(driver, "09-shopping-cart-desktop.png")

    driver.get(BASE + "profile.html")
    ready(driver)
    shot(driver, "10-profile-desktop.png")
    favorites = driver.find_elements(By.CSS_SELECTOR, "#favorites-grid")
    if favorites:
        driver.execute_script("document.querySelector('#favorites-grid').scrollIntoView({block:'center'})")
        time.sleep(0.5)
        shot(driver, "11-favorites-desktop.png")

    driver.get(BASE + "settings.html")
    ready(driver)
    WebDriverWait(driver, 20).until(lambda d: d.find_element(By.ID, "settings-loading").get_attribute("hidden") is not None)
    driver.execute_script("document.querySelector('#settings-content').scrollIntoView({block:'start'})")
    time.sleep(0.5)
    shot(driver, "12-settings-desktop.png")

    driver.set_window_size(390, 844)
    driver.get(BASE + "index.html")
    ready(driver)
    skip_tour = driver.find_elements(By.XPATH, "//button[contains(., 'Skip tour')]")
    if skip_tour:
        skip_tour[0].click()
        time.sleep(0.6)
    shot(driver, "13-homepage-mobile.png")
    driver.get(BASE + "marketplace.html")
    ready(driver)
    shot(driver, "14-marketplace-mobile.png")
    driver.get(BASE + "product.html?id=3")
    ready(driver)
    shot(driver, "15-product-details-mobile.png")
    driver.quit()


if __name__ == "__main__":
    main()
