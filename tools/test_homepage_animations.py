"""Selenium checks for the React homepage layout, interactions, and animations."""

import argparse
import functools
import os
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


ROOT = Path(__file__).resolve().parents[1]
ANIMATION_PROBE = """
(() => {
  const originalAnimate = Element.prototype.animate;
  window.__animationCalls = 0;
  window.__animatedElements = [];
  window.__animationDelays = [];
  Element.prototype.animate = function (...args) {
    window.__animationCalls += 1;
    window.__animatedElements.push(String(this.className));
    window.__animationDelays.push({
      className: String(this.className),
      delay: Number(args[1]?.delay) || 0,
      duration: Number(args[1]?.duration) || 0,
      easing: args[1]?.easing || ''
    });
    return originalAnimate.apply(this, args);
  };
})();
"""


@contextmanager
def serve_site():
    build_command = ["npm", "run", "build"]
    if os.name == "nt":
        build_command = [os.environ.get("COMSPEC", "cmd.exe"), "/d", "/c", "npm.cmd run build"]
    subprocess.run(build_command, cwd=ROOT, check=True)

    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, _format, *_args):
            pass

    class LocalHTTPServer(ThreadingHTTPServer):
        def handle_error(self, request, client_address):
            if isinstance(sys.exc_info()[1], ConnectionResetError):
                return
            super().handle_error(request, client_address)

    handler = functools.partial(QuietHandler, directory=str(ROOT / "dist"))
    server = LocalHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/index.html"
    finally:
        server.shutdown()
        thread.join()
        server.server_close()


def create_driver(browser_name):
    if browser_name == "edge":
        options = webdriver.EdgeOptions()
        options.add_argument("--new-window")
        options.add_argument("--disable-notifications")
        options.add_experimental_option("detach", True)
        return webdriver.Edge(options=options)

    options = webdriver.ChromeOptions()
    options.add_argument("--new-window")
    options.add_argument("--disable-notifications")
    options.add_experimental_option("detach", True)
    return webdriver.Chrome(options=options)


def check(condition, message):
    if not condition:
        raise AssertionError(message)
    print(f"PASS: {message}")


def wait_for_scroll_idle(driver):
    driver.execute_async_script(
        """
        const done = arguments[arguments.length - 1];
        let lastScrollY = window.scrollY;
        let stableFrames = 0;
        function checkScroll() {
          if (window.scrollY === lastScrollY) stableFrames += 1;
          else {
            lastScrollY = window.scrollY;
            stableFrames = 0;
          }
          if (stableFrames >= 4) done();
          else requestAnimationFrame(checkScroll);
        }
        checkScroll();
        """
    )


def open_homepage(driver, home_url):
    driver.get(home_url)
    WebDriverWait(driver, 15).until(
        EC.presence_of_all_elements_located((By.CSS_SELECTOR, ".product-card"))
    )
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".hero-carousel"))
    )
    driver.execute_script("history.scrollRestoration = 'manual';")
    driver.execute_script("window.localStorage.removeItem('redeal-home-tour');")
    driver.refresh()
    WebDriverWait(driver, 15).until(
        EC.presence_of_all_elements_located((By.CSS_SELECTOR, ".product-card"))
    )
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".tutorial__next"))
    )
    for step_number in (1, 2, 3):
        WebDriverWait(driver, 8).until(
            lambda current: current.execute_script(
                """
                const steps = [
                  '.hero__actions .btn--primary',
                  window.innerWidth < 768 ? '.fab' : '.hero__actions .btn--ghost',
                  '.product-card__favorite'
                ];
                const step = Number(document.querySelector('.tutorial__step').textContent.match(/\\d+/)[0]) - 1;
                const target = document.querySelector(steps[step]);
                const outline = document.querySelector('.tutorial__spotlight').getBoundingClientRect();
                if (!target) return false;
                const rect = target.getBoundingClientRect();
                return Math.abs(outline.left - (rect.left - 8)) < 1
                  && Math.abs(outline.top - (rect.top - 8)) < 1
                  && Math.abs(outline.width - (rect.width + 16)) < 1
                  && Math.abs(outline.height - (rect.height + 16)) < 1;
                """
            )
        )
        check(True, f"tutorial outline aligns with its target on step {step_number}")
        if step_number == 3:
            break
        wait_for_scroll_idle(driver)
        driver.find_element(By.CSS_SELECTOR, ".tutorial__next").click()
        WebDriverWait(driver, 8).until(
            lambda current: current.find_element(
                By.CSS_SELECTOR, ".tutorial__step"
            ).get_attribute("textContent").strip() == f"Step {step_number + 1} of 3"
        )
    wait_for_scroll_idle(driver)
    driver.find_element(By.CSS_SELECTOR, ".tutorial__next").click()
    WebDriverWait(driver, 8).until(
        EC.invisibility_of_element_located((By.CSS_SELECTOR, ".tutorial"))
    )
    check(
        driver.execute_script("return localStorage.getItem('redeal-home-tour')") == "done",
        "first-visit tutorial advances and saves completion",
    )
    driver.refresh()
    WebDriverWait(driver, 15).until(
        EC.presence_of_all_elements_located((By.CSS_SELECTOR, ".product-card"))
    )
    driver.execute_script(
        "document.documentElement.style.scrollBehavior = 'auto'; "
        "window.scrollTo({ top: 0, behavior: 'instant' });"
    )
    WebDriverWait(driver, 5).until(
        lambda current: current.execute_script("return window.scrollY") == 0
    )


def test_favorite_toggle(driver):
    favorite = driver.find_element(
        By.CSS_SELECTOR, ".product-card__favorite"
    )
    original_state = favorite.get_attribute("aria-pressed")
    favorite.click()
    WebDriverWait(driver, 5).until(
        lambda _current: favorite.get_attribute("aria-pressed") != original_state
    )
    check(True, "favorite button updates React state")
    favorite.click()
    WebDriverWait(driver, 5).until(
        lambda _current: favorite.get_attribute("aria-pressed") == original_state
    )
    check(True, "favorite state can be toggled back")


def test_account_menu(driver):
    driver.execute_script(
        """
        const user = {
          id: 'selenium-user',
          email: 'selenium@example.com',
          name: 'Selenium Tester',
          initials: 'ST',
          isDemo: true
        };
        const now = new Date();
        localStorage.setItem('redeal_users', JSON.stringify([user]));
        localStorage.setItem('redeal_user', JSON.stringify(user));
        localStorage.setItem('redeal_session', JSON.stringify({
          userId: user.id,
          token: 'selenium-session',
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 3600000).toISOString()
        }));
        """
    )
    driver.refresh()
    trigger = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__trigger"))
    )
    trigger.click()
    WebDriverWait(driver, 5).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".user-menu__dropdown"))
    )
    check(
        driver.find_element(By.CSS_SELECTOR, ".user-menu__dropdown").text.find("Selenium Tester") >= 0,
        "authenticated React header shows account details",
    )
    driver.find_element(
        By.CSS_SELECTOR, ".user-menu__item--destructive"
    ).click()
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '.header__auth a[href="login.html"]'))
    )
    check(
        driver.execute_script("return localStorage.getItem('redeal_session')") is None,
        "account menu logs out and clears the session",
    )


def test_carousel(driver):
    title = driver.find_element(
        By.CSS_SELECTOR, ".hero-carousel__slide.is-active .hero-carousel__title"
    ).text
    driver.find_element(
        By.CSS_SELECTOR, '[data-carousel-direction="1"]'
    ).click()
    WebDriverWait(driver, 5).until(
        lambda current: current.find_element(
            By.CSS_SELECTOR, ".hero-carousel__slide.is-active .hero-carousel__title"
        ).text != title
    )
    next_title = driver.find_element(
        By.CSS_SELECTOR, ".hero-carousel__slide.is-active .hero-carousel__title"
    ).text
    check(next_title != title, "carousel advances when Next is clicked")

    driver.find_element(
        By.CSS_SELECTOR, '[data-carousel-direction="-1"]'
    ).click()
    WebDriverWait(driver, 5).until(
        lambda current: current.find_element(
            By.CSS_SELECTOR, ".hero-carousel__slide.is-active .hero-carousel__title"
        ).text == title
    )
    check(True, "carousel returns to the previous slide when Previous is clicked")


def test_layout(driver, width, height, expect_mobile):
    driver.set_window_size(width, height)
    if expect_mobile:
        driver.execute_cdp_cmd(
            "Emulation.setDeviceMetricsOverride",
            {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": True},
        )
    else:
        driver.execute_cdp_cmd("Emulation.clearDeviceMetricsOverride", {})
    time.sleep(0.25)
    metrics = driver.execute_script(
        """
        const hero = document.querySelector('.hero');
        const firstProduct = document.querySelector('.recent-listings .product-card');
        const howItWorks = document.querySelector('.how-it-works');
        const activeSlide = document.querySelector('.hero-carousel__slide.is-active');
        const carouselImage = activeSlide.querySelector('img');
        const carouselImageBox = carouselImage.getBoundingClientRect();
        const carouselDetailsBox = activeSlide.querySelector('.hero-carousel__details').getBoundingClientRect();
        return {
          viewportWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          heroHeight: Math.round(hero.getBoundingClientRect().height),
          firstProductTop: firstProduct.getBoundingClientRect().top + window.scrollY,
          howItWorksTop: howItWorks.getBoundingClientRect().top + window.scrollY,
          carouselImageFit: getComputedStyle(carouselImage).objectFit,
          carouselDetailsBelowImage: carouselDetailsBox.top >= carouselImageBox.bottom - 1,
          animationName: getComputedStyle(document.querySelector('.hero__content')).animationName,
          entranceFades: [...document.querySelector('.hero__content').getAnimations()]
            .filter(animation => animation.animationName === 'homepage-content-enter')
            .some(animation => animation.effect.getKeyframes()
              .some(frame => Object.prototype.hasOwnProperty.call(frame, 'opacity')))
        };
        """
    )
    if expect_mobile:
        driver.execute_cdp_cmd("Emulation.clearDeviceMetricsOverride", {})
    check(
        metrics["scrollWidth"] <= metrics["viewportWidth"],
        f"no horizontal overflow at {metrics['viewportWidth']}px viewport",
    )
    check(
        metrics["carouselImageFit"] == "contain" and metrics["carouselDetailsBelowImage"],
        f"carousel product is fully visible above its title card at {metrics['viewportWidth']}px",
    )

    if expect_mobile:
        check(
            metrics["heroHeight"] < 600,
            f"mobile hero stays compact ({metrics['heroHeight']}px)",
        )
        check(
            metrics["firstProductTop"] < metrics["howItWorksTop"],
            "recent listings appear before How It Works on mobile",
        )
    else:
        check(
            metrics["animationName"] != "none",
            "hero entrance animation is enabled on desktop",
        )
        check(
            not metrics["entranceFades"],
            "hero stays visible throughout its entrance animation",
        )


def test_scroll_animation(driver):
    driver.set_window_size(1440, 700)
    driver.execute_script("window.scrollTo({top: 0, behavior: 'instant'});")
    time.sleep(0.25)
    animated_before_scroll = driver.execute_script(
        "return window.__animatedElements.some(name => name.includes('product-card'));"
    )
    check(not animated_before_scroll, "off-screen product cards wait before animating")

    driver.execute_script(
        "document.querySelector('.recent-listings').scrollIntoView({block: 'center'});"
    )
    WebDriverWait(driver, 8).until(
        lambda current: current.execute_script(
            "return window.__animatedElements.some(name => name.includes('product-card'));"
        )
    )
    calls = driver.execute_script(
        "return window.__animatedElements.filter(name => name.includes('product-card')).length"
    )
    check(calls > 0, f"product cards animate when scrolled into view ({calls} card(s))")
    delays = driver.execute_script(
        """
        return window.__animationDelays
          .filter(animation => animation.className.includes('product-card'))
          .map(animation => animation.delay);
        """
    )
    check(
        len(set(delays)) > 1 and max(delays) > 0,
        f"product card reveals use staggered delays ({delays})",
    )
    motion = driver.execute_script(
        """
        const styles = getComputedStyle(document.documentElement);
        return {
          duration: Number.parseFloat(styles.getPropertyValue('--motion-duration-slow')),
          easing: styles.getPropertyValue('--motion-easing-enter').trim(),
          animations: window.__animationDelays.filter(animation =>
            animation.className.includes('product-card')
          )
        };
        """
    )
    check(
        bool(motion["animations"])
        and all(
            animation["duration"] == motion["duration"]
            and animation["easing"] == motion["easing"]
            for animation in motion["animations"]
        ),
        "scroll reveals use the shared duration and easing tokens",
    )


def test_scroll_progress(driver):
    driver.set_window_size(1440, 700)
    progress = (By.CSS_SELECTOR, ".scroll-progress")
    driver.execute_script("window.scrollTo({top: 0, behavior: 'instant'});")
    wait_for = WebDriverWait(driver, 8)
    wait_for.until(lambda current: current.find_element(*progress).get_attribute("aria-valuenow") == "0")

    max_scroll = driver.execute_script(
        "return document.documentElement.scrollHeight - window.innerHeight;"
    )
    check(max_scroll > 0, "homepage has scrollable content for progress feedback")

    driver.execute_script(
        """
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({top: maxScroll / 2, behavior: 'instant'});
        """
    )
    wait_for.until(lambda current: 40 <= int(
        current.find_element(*progress).get_attribute("aria-valuenow")
    ) <= 60)
    check(True, "scroll progress reports a midpoint value")

    driver.execute_script(
        "window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'});"
    )
    wait_for.until(lambda current: current.find_element(*progress).get_attribute("aria-valuenow") == "100")
    check(True, "scroll progress reaches 100 percent at the page end")
    driver.execute_script("window.scrollTo({top: 0, behavior: 'instant'});")


def test_reduced_motion(driver):
    driver.execute_cdp_cmd(
        "Emulation.setEmulatedMedia",
        {"features": [{"name": "prefers-reduced-motion", "value": "reduce"}]},
    )
    driver.refresh()
    WebDriverWait(driver, 15).until(
        EC.presence_of_all_elements_located((By.CSS_SELECTOR, ".product-card"))
    )
    driver.execute_script(
        "document.querySelector('.recent-listings').scrollIntoView({block: 'center'});"
    )
    time.sleep(0.5)
    metrics = driver.execute_script(
        """
        return {
          animationName: getComputedStyle(document.querySelector('.hero__content')).animationName,
          animationCalls: window.__animationCalls
        };
        """
    )
    check(
        metrics["animationName"] == "none",
        "hero entrance animation is disabled for reduced motion",
    )
    check(
        metrics["animationCalls"] == 0,
        "scroll reveal animations are disabled for reduced motion",
    )
    progress = driver.find_element(By.CSS_SELECTOR, ".scroll-progress")
    driver.execute_script(
        "window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'});"
    )
    WebDriverWait(driver, 8).until(
        lambda _current: progress.get_attribute("aria-valuenow") == "100"
    )
    check(True, "scroll progress remains informative without animated transitions")

    driver.execute_cdp_cmd("Emulation.setEmulatedMedia", {"features": []})
    driver.execute_script(
        "localStorage.setItem('redeal_settings', JSON.stringify({motion: 'reduced'}));"
    )
    driver.refresh()
    WebDriverWait(driver, 15).until(
        lambda current: current.execute_script(
            "return document.documentElement.dataset.motion === 'reduced';"
        )
    )
    driver.execute_script(
        "document.querySelector('.recent-listings').scrollIntoView({block: 'center'});"
    )
    time.sleep(0.5)
    check(
        driver.execute_script("return window.__animationCalls === 0;"),
        "manual reduced-motion setting disables homepage reveal animations",
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=("chrome", "edge"), default="chrome")
    args = parser.parse_args()

    with serve_site() as home_url:
        driver = create_driver(args.browser)
        driver.execute_cdp_cmd(
            "Page.addScriptToEvaluateOnNewDocument",
            {"source": ANIMATION_PROBE},
        )
        try:
            open_homepage(driver, home_url)
            print(f"Testing {home_url} in a separate {args.browser.title()} window")
            test_layout(driver, 1440, 1000, expect_mobile=False)
            test_carousel(driver)
            test_layout(driver, 390, 844, expect_mobile=True)
            test_scroll_animation(driver)
            test_scroll_progress(driver)
            test_favorite_toggle(driver)
            test_account_menu(driver)
            test_reduced_motion(driver)
            print("All homepage animation checks passed.")
        finally:
            driver.quit()


if __name__ == "__main__":
    main()
