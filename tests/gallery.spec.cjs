// Run after python3 scripts/build_gallery.py --portable. Requires Playwright.
"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "..");
const pets = JSON.parse(fs.readFileSync(path.join(root, "gallery/collection.json")));
const names = ["idle", "running-right", "running-left", "waving", "jumping", "failed", "waiting", "running", "review", "look"];
const full = (1 << pets.length) - 1;
const masks = Array.from({length: full}, (_, i) => i + 1);
const steps = ["running", "review", "waiting", "waving", "failed", "running-left", "running-right", "idle", "jumping", "mix"];
// Recreate reference archives independently of the browser ZIP code.
const expected = JSON.parse(execFileSync(process.env.PYTHON || "python3", ["-c", `
import json, sys, zipfile
from scripts.build_gallery import ROOT, archive, digest
checks = {}
for version in ("id", "danceId"):
    packages = []
    for pet in json.loads((ROOT / "gallery/collection.json").read_text()):
        with zipfile.ZipFile(ROOT / "downloads" / (pet[version] + ".zip")) as z:
            packages.append({n: z.read(n) for n in z.namelist()})
    checks[version] = {}
    for mask in json.loads(sys.argv[1]):
        files = {k: v for i, pkg in enumerate(packages) if (1 << i) & mask for k, v in pkg.items()}
        checks[version][mask] = digest(archive(files))
print(json.dumps(checks))
`, JSON.stringify(masks)], {cwd: root}));

async function verifyDownload(page, locator, mask, dance = false) {
  const key = dance ? "danceId" : "id";
  const prefix = dance ? "niulai-dance-" : "niulai-";
  // Chromium limits how many downloads can be started within one second.
  await page.waitForTimeout(125);
  const included = pets.filter((p, i) => mask & (1 << i));
  const name = included.length === 1 ? included[0][key] + ".zip"
    : mask === full ? prefix + "all.zip" : prefix + "selected-" + included.length + ".zip";
  if (process.env.VERBOSE) console.log("Checking", name, mask, Date.now());
  const [download] = await Promise.all([page.waitForEvent("download"), locator.click()]).catch(async err => {
    console.error("Download failed", name, mask, await page.textContent("#batch-error"));
    throw err;
  });
  assert.equal(download.suggestedFilename(), name);
  assert.equal(await download.failure(), null);
  const sha = createHash("sha256").update(fs.readFileSync(await download.path())).digest("hex");
  assert.equal(sha, expected[key][mask], "ZIP content for selection " + mask);
  await download.delete();
}

async function assertCell(page, x, y) {
  const positions = await page.locator("#main-sprite,.choices .sprite").evaluateAll(sprites =>
    sprites.map(s => [Math.round(parseFloat(s.style.backgroundPositionX) * .07),
                      Math.round(parseFloat(s.style.backgroundPositionY) * .10)]));
  assert.equal(positions.length, pets.length + 1);
  positions.forEach(pos => assert.deepEqual(pos, [x, y]));
}

async function pounceOnce(page, target, group = false, hover = false) {
  const visible = group ? ".dancer .sprite" : "#main-sprite";
  const previous = await page.locator(visible).first().evaluate(s => s.style.backgroundPosition);
  const original = await page.getAttribute("#current", "download");
  await page.evaluate(selector => {
    const sprites = [...document.querySelectorAll(selector)];
    window.jumpCells = [];
    window.takeJump = new MutationObserver(() => {
      if (!document.querySelector(".pouncing")) return;
      const positions = sprites.map(s => [
        Math.round(parseFloat(s.style.backgroundPositionX) * .07),
        Math.round(parseFloat(s.style.backgroundPositionY) * .10)
      ]);
      window.jumpCells.push(positions);
    });
    window.takeJump.observe(sprites[0], {attributes:true, attributeFilter:["style"]});
  }, visible);
  if (hover) await target.hover();
  else await target.click();
  await page.waitForFunction(() => window.jumpCells.length && !document.querySelector(".pouncing"));
  const cells = await page.evaluate(() => {
    window.takeJump.disconnect();
    return window.jumpCells;
  });
  assert.deepEqual(cells, Array.from({length:5}, (_, x) => Array(group ? pets.length : 1).fill([x, 4])));
  assert.equal(await page.getAttribute("#current", "download"), original);
  if (!hover) assert.equal(await page.locator(visible).first().evaluate(s => s.style.backgroundPosition), previous);
}

async function verifyBatch(page, selections, dance) {
  await page.click("#batch-open");
  assert.equal(await page.textContent("#batch-version"), dance ? "舞蹈版" : "日常版");
  const checks = page.locator("#batch-list input");
  assert.equal(await page.locator("#batch-list input:checked").count(), 1);
  assert.ok(await checks.last().isChecked());
  await page.click("#batch-toggle");
  assert.equal(await page.locator("#batch-list input:checked").count(), pets.length);
  await page.click("#batch-toggle");
  assert.ok(await page.isDisabled("#batch-download"));
  for (const mask of selections) {
    for (const i of pets.keys()) await checks.nth(i).setChecked(!!(mask & (1 << i)));
    await verifyDownload(page, page.locator("#batch-download"), mask, dance);
  }
  await page.keyboard.press("Escape");
}

async function checkClients(page) {
  // Test both clipboard outcomes without changing the user's system clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {writeText: async text => { window.copiedText = text; }},
  }));
  await page.click("#clients-open");
  assert.equal(await page.inputValue("#client-pet"), "2");
  assert.equal(await page.inputValue("#client-edition"), "daily");
  const types = {codex:"zip", cli:"v1-zip", desktop:"zip", web:"v1-atlas", work:"atlas",
    deepseek:"zip", claude:"zip", doubao:"zip", agents:"v1-zip"};
  assert.equal(await page.locator("#client-list tr").count(), Object.keys(types).length);
  let checkedDownloads = 0;
  for (const [mode, index] of [["dance", 2], ["daily", 1]]) {
    await page.selectOption("#client-edition", mode);
    await page.selectOption("#client-pet", String(index));
    const pet = pets[index];
    const id = mode === "dance" ? pet.danceId : pet.id;
    assert.equal(await page.getAttribute("#current", "download"), id + ".zip");
    const doc = fs.readFileSync(path.join(root, "docs/install", id + ".md"), "utf8");
    for (const [client, type] of Object.entries(types)) {
      const row = page.locator('[data-client="' + client + '"]');
      const name = type.startsWith("v1") ? id.replace(/-v2$/, "-v1") : id;
      const zip = type.endsWith("zip");
      const filename = name + (zip ? ".zip" : ".webp");
      const target = zip ? "downloads/" + filename :
        type === "atlas" ? "pets/" + id + "/spritesheet.webp" : "gallery/v1/" + filename;
      const sha = createHash("sha256").update(fs.readFileSync(path.join(root, target))).digest("hex");
      await row.locator(".client-copy").click();
      await row.getByText("已复制", {exact: true}).waitFor();
      const text = await page.inputValue("#install-prompt");
      assert.equal(await page.evaluate(() => window.copiedText), text);
      assert.equal(await page.textContent("#client-name"), await row.locator("strong").textContent());
      assert.ok(text.includes(pet.name) && text.includes(sha) && text.includes("/main/" + target));
      assert.ok(doc.includes(text));
      const link = row.locator(".client-file");
      assert.equal(await link.getAttribute("download"), filename);
      await page.waitForTimeout(130);
      const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
      assert.equal(download.suggestedFilename(), filename);
      assert.equal(await download.failure(), null);
      assert.equal(createHash("sha256").update(fs.readFileSync(await download.path())).digest("hex"), sha);
      await download.delete();
      checkedDownloads++;
    }
  }
  await page.locator('[data-client="web"] .client-pick').click();
  await page.click("#prompt-copy");
  assert.equal(await page.evaluate(() => window.copiedText), await page.inputValue("#install-prompt"));
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error("no permission"); };
    document.execCommand = () => false;
  });
  await page.locator('[data-client="claude"] .client-copy').click();
  assert.match(await page.textContent("#prompt-status"), /Ctrl\+C/);
  assert.ok(await page.$eval("#install-prompt", el => document.activeElement === el &&
    el.selectionStart === 0 && el.selectionEnd === el.value.length));
  await page.keyboard.press("Escape");
  await page.click("#guide-open");
  await page.click("#guide-clients");
  assert.ok(await page.locator("#clients").isVisible());
  assert.ok(await page.locator("#guide").isHidden());
  assert.equal(await page.inputValue("#client-pet"), "1");
  assert.equal(await page.textContent("#prompt-status"), "");
  await page.keyboard.press("Escape");
  return checkedDownloads;
}

async function checkDance(page, selections) {
  await page.click("#dance-mode");
  assert.equal(await page.getAttribute("#dance-mode", "aria-pressed"), "true");
  assert.equal(await page.locator("#steps button").count(), steps.length);
  assert.ok(await page.locator("#actions").isHidden());
  assert.ok(await page.locator("#club").isVisible());
  await assertCell(page, 0, 7);
  for (const [i, pet] of pets.entries()) {
    await page.locator(".choose").nth(i).click();
    assert.equal(await page.textContent("#pet-name"), pet.name);
    assert.equal(await page.textContent("[data-step=waiting]"), pet.waitingName || "扭胯");
    assert.equal(await page.textContent("[data-step=jumping]"), pet.jumpName || "扑屏");
    await verifyDownload(page, page.locator("#current"), 1 << i, true);
    await verifyDownload(page, page.locator(".quick").nth(i), 1 << i, true);
  }
  await verifyDownload(page, page.locator(".all"), full, true);
  await verifyBatch(page, selections, true);
  await page.locator(".choose").nth(2).click();
  for (const name of steps) {
    await page.click("[data-step=" + name + "]");
    await assertCell(page, 0, name === "mix" ? 7 : names.indexOf(name));
  }
  await page.click("[data-step=waiting]");
  for (let i = 1; i <= 6; i++) {
    await page.click("#next-frame");
    await assertCell(page, i % 6, 6);
  }
  await page.click("#prev-frame");
  assert.ok(page.url().endsWith("#" + pets[2].danceId + "/waiting/6"));
  await page.reload();
  await assertCell(page, 5, 6);
  assert.equal(await page.textContent("#pet-line"), pets[2].lines.waiting);
  await page.click("#group");
  assert.equal(await page.locator(".dancer").count(), pets.length);
  assert.ok(await page.locator(".toy").isHidden());
  await pounceOnce(page, page.locator("#escape"), true);
  for (const rate of ["0.75", "1", "1.5"]) {
    await page.click('[data-rate="' + rate + '"]');
    assert.equal(await page.getAttribute('[data-rate="' + rate + '"]', "aria-pressed"), "true");
  }
  await page.click("[data-step=mix]");
  await page.click("#playback");
  await page.waitForFunction(() => document.querySelector("#status").textContent.includes("摇肩"));
  await page.click("#playback");
  assert.ok(page.url().endsWith("/mix"));
  await page.click("#daily");
  assert.equal(await page.locator(".dancer").count(), 0);
  assert.equal(await page.getAttribute("#group", "aria-pressed"), "false");
  assert.equal(await page.getAttribute("#current", "download"), pets[2].id + ".zip");
}

async function gallery(browser, url, singleFile = false) {
  const page = await browser.newPage({acceptDownloads: true, reducedMotion: "reduce", viewport: {width: 1430, height: 960}});
  const problems = [];
  page.setDefaultTimeout(30000);
  const selections = !singleFile && url.startsWith("file:") ? masks : [1, 3, 5, 42, 65, full - 1, full];
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", msg => { if (process.env.VERBOSE) console.log(msg.text().slice(0, 130)); });
  page.on("requestfailed", req => {
    // Chromium aborts file:// navigation when handing a ZIP to the download
    // manager. verifyDownload separately checks completion and exact bytes.
    if (/\.(zip|webp)$/.test(req.url()) && req.failure().errorText === "net::ERR_ABORTED") return;
    problems.push(req.url().slice(0, 120) + " " + req.failure().errorText);
  });
  page.on("request", req => {
    if (singleFile && req.url() !== url && !/^(data|blob):/.test(req.url())) problems.push(req.url().slice(0, 120));
  });
  try {
    if (singleFile) await page.context().setOffline(true);
    await page.goto(url);
    await page.locator("#picker").waitFor();
    assert.equal(await page.locator(".choose").count(), pets.length);
    assert.equal(await page.locator("#actions button").count(), names.length);
    assert.equal(await page.locator("#playback").getAttribute("aria-label"), "播放动画");
    await page.evaluate(async () => {
      for (const el of document.querySelectorAll(".meadow, .choices .sprite, #main-sprite")) {
        const image = new Image();
        image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
        await image.decode();
        if (el.classList.contains("sprite") && (image.width !== 1536 || image.height !== 2288)) {
          throw new Error("wrong sprite dimensions");
        }
      }
    });
    assert.equal(await page.textContent("#pet-name"), "放空版");
    assert.equal(await page.textContent("#frame-number"), "1/6");
    assert.ok((await page.textContent("#status")).includes("举拳抖耳"));
    await page.click("#prev-frame");
    await assertCell(page, 5, 0);
    await page.click("#next-frame");
    await assertCell(page, 0, 0);
    await page.evaluate(() => { location.hash = "niulai-fangkong-v2/running/6"; });
    await page.waitForFunction(() => document.querySelector("#frame-number").textContent === "6/6");
    await assertCell(page, 5, 7);
    await page.click("#next-frame");
    await assertCell(page, 0, 7);
    await page.click("#prev-frame");
    await assertCell(page, 5, 7);
    assert.ok(page.url().endsWith("#" + pets[0].id + "/running/6"));
    await page.reload();
    await assertCell(page, 5, 7);
    await page.click("#signature");
    for (const [i, pet] of pets.entries()) {
      await page.locator(".choose").nth(i).click();
      assert.equal(await page.textContent("#pet-name"), pet.name);
      assert.equal(await page.textContent("#pet-line"), pet.lines?.[pet.action] || pet.line);
      assert.equal(await page.locator(".choose").nth(i).getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(".choose[aria-pressed=true]").count(), 1);
      await verifyDownload(page, page.locator("#current"), 1 << i);
      await verifyDownload(page, page.locator(".quick").nth(i), 1 << i);
    }
    await verifyDownload(page, page.locator(".all"), full);
    await page.click(".next");
    assert.equal(await page.textContent("#pet-name"), pets[0].name);
    await page.click(".prev");
    assert.equal(await page.textContent("#pet-name"), pets.at(-1).name);
    for (const [i, name] of names.entries()) {
      await page.locator("[data-action=" + name + "]").click();
      await assertCell(page, 0, i);
      assert.equal(await page.textContent("#pet-line"), pets.at(-1).lines?.[name] || pets.at(-1).line);
      if (name !== "look") {
        await page.click("#prev-frame");
        await assertCell(page, [6, 8, 8, 4, 5, 8, 6, 6, 6][i] - 1, i);
        await page.click("#next-frame");
        await assertCell(page, 0, i);
      }
    }
    const sprite = await page.locator("#main-sprite").boundingBox();
    const eye = {x: sprite.x + sprite.width * .5, y: sprite.y + sprite.height * .32};
    for (let a = 0; a < 16; a++) {
      const angle = Math.PI * a / 8;
      await page.mouse.move(eye.x + 65 * Math.sin(angle), eye.y - 65 * Math.cos(angle));
      await assertCell(page, a % 8, 9 + Math.floor(a / 8));
    }
    await page.mouse.move(eye.x, eye.y);
    await assertCell(page, 6, 0);
    await page.evaluate(() => { location.hash = "niulai-groove-v2/waiting"; });
    await page.waitForFunction(() => document.querySelector("#pet-name").textContent === "扭扭舞");
    await assertCell(page, 0, 6);
    await page.locator(".choose").last().click();
    await page.click("#signature");
    assert.equal(await page.getAttribute("#signature", "aria-pressed"), "true");
    await pounceOnce(page, page.locator("#main-sprite"));
    await page.mouse.move(0, 0);
    await page.emulateMedia({reducedMotion: "no-preference"});
    await page.waitForSelector('#playback[aria-label="暂停动画"]');
    await pounceOnce(page, page.locator("#main-sprite"), false, true);
    await page.click("#playback");
    await page.click("[data-action=jumping]");
    await page.click("#playback");
    await page.waitForFunction(() => document.querySelector("#main-sprite").style.backgroundPositionX !== "0%");
    await page.click("#playback");
    const stopped = await page.$eval("#main-sprite", el => el.style.backgroundPosition);
    await page.waitForTimeout(370);
    assert.equal(await page.$eval("#main-sprite", el => el.style.backgroundPosition), stopped);
    for (const id of ["guide", "credits", "stage"]) {
      await page.click("#" + id + "-open");
      assert.ok(await page.locator("#" + id).isVisible());
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("#" + id).isHidden());
    }
    await verifyBatch(page, selections, false);
    await checkDance(page, selections);
    const clientDownloads = await checkClients(page);
    for (const width of [320, 375, 390, 510, 768, 791, 1000, 1024, 1440]) {
      await page.setViewportSize({width, height: 780});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "viewport " + width);
      for (const edition of ["#dance-mode", "#daily"]) {
        await page.click(edition);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), edition + " width " + width);
        const cropped = await page.locator("#steps button:visible, #actions button:visible, .extras button:visible").evaluateAll(
          buttons => buttons.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
        assert.deepEqual(cropped, [], edition + " button overflow at " + width);
      }
      await page.click("#batch-open");
      assert.ok(await page.$eval("#batch", d => d.scrollWidth <= d.clientWidth));
      await page.keyboard.press("Escape");
      await page.click("#clients-footer");
      assert.ok(await page.$eval("#clients", d => d.scrollWidth <= d.clientWidth), "clients width " + width);
      assert.deepEqual(await page.locator(".client-pick,.client-file,.client-copy").evaluateAll(
        buttons => buttons.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)), [], "client controls " + width);
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(problems, []);
    console.log(url.split("/").at(-1), "OK:", pets.length * 4 + 2, "direct downloads,", selections.length * 2,
      "ZIP selections,", clientDownloads, "client downloads and prompts, all actions, 16 directions + center, modals, nine viewport widths");
  } catch (err) {
    console.error(problems);
    throw err;
  } finally {
    await page.close();
  }
}

async function mobile(browser, url) {
  const page = await browser.newPage({isMobile: true, hasTouch: true, viewport: {width: 375, height: 812}, reducedMotion: "reduce"});
  try {
    await page.goto(url);
    await page.locator(".choose").nth(2).tap();
    await page.locator("[data-action=look]").tap();
    const rect = await page.locator("#main-sprite").boundingBox();
    await page.touchscreen.tap(rect.x + rect.width * .85, rect.y + rect.height * .32);
    await assertCell(page, 4, 9);
    await page.locator("#batch-open").tap();
    await page.locator("#batch-list label").nth(0).tap();
    await verifyDownload(page, page.locator("#batch-download"), 5);
    await page.keyboard.press("Escape");
    await page.locator("#dance-mode").tap();
    await page.locator("[data-step=waiting]").tap();
    await assertCell(page, 0, 6);
    await page.locator("#next-frame").tap();
    await assertCell(page, 1, 6);
    await pounceOnce(page, page.locator("#escape"));
    await verifyDownload(page, page.locator("#current"), 4, true);
    await page.locator("#clients-open").tap();
    await page.locator('[data-client="doubao"] .client-pick').tap();
    assert.ok((await page.inputValue("#install-prompt")).includes("DoubaoPet"));
    assert.ok((await page.inputValue("#install-prompt")).includes(pets[2].danceId));
    await page.keyboard.press("Escape");
    console.log("mobile touch OK");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "niulai-test-"));
  const portable = path.join(tmp, "niulai-gallery.html");
  try {
    fs.copyFileSync(path.join(root, "dist/niulai-gallery.html"), portable);
    const file = pathToFileURL(path.join(root, "index.html")).href;
    await gallery(browser, file);
    await gallery(browser, pathToFileURL(portable).href, true);
    await mobile(browser, file);
    if (process.env.GALLERY_TEST_URL) await gallery(browser, process.env.GALLERY_TEST_URL);
  } finally {
    await browser.close();
    if (fs.existsSync(portable)) fs.unlinkSync(portable);
    fs.rmdirSync(tmp);
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
