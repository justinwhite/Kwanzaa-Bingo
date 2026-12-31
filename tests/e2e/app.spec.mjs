import { expect, test } from "@playwright/test";

test.describe("Kwanzaa Bingo Caller E2E", () => {
  test("loads cleanly with zero console/page errors and no horizontal overflow on mobile and desktop", async ({ page }) => {
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 }
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/");

      await expect(page.locator("#heroTitle")).toHaveText("HABARI GANI?");
      await expect(page.locator("#progressText")).toHaveText("0/24");

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasOverflow, `Horizontal overflow detected at ${viewport.width}x${viewport.height}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test("draws squares, undoes last call, and persists state across reload", async ({ page }) => {
    await page.goto("/");

    const drawBtn = page.locator("#drawBtn");
    const undoBtn = page.locator("#undoBtn");

    await expect(undoBtn).toBeDisabled();

    await drawBtn.click();
    await expect(page.locator("#progressText")).toHaveText("1/24");
    await expect(undoBtn).toBeEnabled();

    await drawBtn.click();
    await drawBtn.click();
    await expect(page.locator("#progressText")).toHaveText("3/24");
    await expect(page.locator("#recentStrip .recent-pill")).toHaveCount(3);

    await undoBtn.click();
    await expect(page.locator("#progressText")).toHaveText("2/24");
    await expect(page.locator("#recentStrip .recent-pill")).toHaveCount(2);

    const activeTitleBeforeReload = await page.locator("#heroTitle").textContent();
    await page.reload();
    await expect(page.locator("#progressText")).toHaveText("2/24");
    await expect(page.locator("#heroTitle")).toHaveText(activeTitleBeforeReload || "");
  });

  test("Board tab renders all 24 squares and opens the square detail modal", async ({ page }) => {
    await page.goto("/");
    await page.locator("#drawBtn").click();

    await page.locator('.nav-tab[data-tab="board"]').click();
    await expect(page.locator("#view-board")).toBeVisible();
    await expect(page.locator("#boardGrid .board-tile")).toHaveCount(24);
    await expect(page.locator("#boardGrid .board-tile.called")).toHaveCount(1);

    await page.locator("#boardGrid .board-tile").first().click();
    await expect(page.locator("#detailModal")).toBeVisible();
    await page.locator("#closeDetailBtn").click();
    await expect(page.locator("#detailModal")).not.toBeVisible();
  });

  test("Check Card verifies Bingo, logs winner into Game Night Log, and resets night", async ({ page }) => {
    await page.goto("/");

    // Draw all 24 squares so every printed card has Bingo under all patterns
    for (let i = 0; i < 24; i++) {
      await page.locator("#drawBtn").click();
    }
    await expect(page.locator("#progressText")).toHaveText("24/24");

    await page.locator('.nav-tab[data-tab="verify"]').click();
    await expect(page.locator("#view-verify")).toBeVisible();
    await expect(page.locator("#cardNumGrid .card-num-btn")).toHaveCount(25);
    await expect(page.locator("#winningCardsCount")).toHaveText("25 cards have Bingo");

    await page.locator("#cardNumGrid .card-num-btn").first().click();
    await expect(page.locator("#bingoVerdict")).toContainText("VALID BINGO on Card #1!");
    await expect(page.locator("#miniCardGrid .mini-cell")).toHaveCount(25);

    // Record winner and start Game 2
    await page.locator("#crownWinnerBtn").click();
    await expect(page.locator("#nextGameModal")).toBeVisible();
    await page.locator("#winnerNameInput").fill("Player 1");
    await page.locator("#confirmNextGameBtn").click();

    await expect(page.locator("#gameBadge")).toHaveText("Game 2");
    await expect(page.locator("#progressText")).toHaveText("0/24");
    await expect(page.locator("#historyCount")).toHaveText("(1)");

    // Inspect Game Night Log and test two-tap Reset Night
    await page.locator("#historyBtn").click();
    await expect(page.locator("#historyModal")).toBeVisible();
    await expect(page.locator("#historyList")).toContainText("Player 1");

    await page.locator("#resetSessionBtn").click();
    await expect(page.locator("#resetSessionBtn")).toHaveText("Tap Again to Confirm");
    await page.locator("#resetSessionBtn").click();

    await expect(page.locator("#historyModal")).not.toBeVisible();
    await expect(page.locator("#gameBadge")).toHaveText("Game 1");
    await expect(page.locator("#historyCount")).toHaveText("(0)");
  });

  test("omits CSPRNG badge and keeps hero card height and Draw button position stable across all 24 calls", async ({ page }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 }
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/");
      await page.evaluate(() => localStorage.clear());
      await page.reload();

      await expect(page.locator("#heroCard")).not.toContainText("CSPRNG");
      await expect(page.locator("#heroCard")).not.toContainText("True Random");

      const measure = () =>
        page.evaluate(() => {
          const card = document.getElementById("heroCard");
          const drawBtn = document.getElementById("drawBtn");
          return {
            cardHeight: card.offsetHeight,
            cardScrollHeight: card.scrollHeight,
            cardClientHeight: card.clientHeight,
            drawBtnTop: drawBtn.getBoundingClientRect().top
          };
        });

      const initial = await measure();
      expect(initial.cardScrollHeight, `Initial heroCard overflow at ${viewport.width}px`).toBeLessThanOrEqual(
        initial.cardClientHeight + 1
      );

      for (let i = 0; i < 24; i++) {
        await page.locator("#drawBtn").click();
        const current = await measure();
        expect(current.cardHeight, `heroCard height shifted on call #${i + 1} at ${viewport.width}px`).toBe(
          initial.cardHeight
        );
        expect(current.drawBtnTop, `drawBtn Y shifted on call #${i + 1} at ${viewport.width}px`).toBe(
          initial.drawBtnTop
        );
        expect(
          current.cardScrollHeight,
          `heroCard content overflowed on call #${i + 1} at ${viewport.width}px`
        ).toBeLessThanOrEqual(current.cardClientHeight + 1);
      }
    }
  });
});
