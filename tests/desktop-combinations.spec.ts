import { expect, test, type Page } from "@playwright/test";

// The same image is indexed under both emoji, regardless of filename order.
const pair = {
  alt: "coffee-wolf",
  leftEmojiCodepoint: "2615",
  rightEmojiCodepoint: "1f43a",
  gStaticUrl: "https://images.example.test/coffee-wolf.png",
  isLatest: true,
  gBoardOrder: 1,
};
const self = {
  ...pair,
  alt: "wolf-wolf",
  leftEmojiCodepoint: "1f43a",
  gStaticUrl: "/favicon-16x16.png",
  gBoardOrder: 2,
};
const metadata = {
  knownSupportedEmoji: ["1f43a", "2615"],
  data: {
    "1f43a": {
      alt: "wolf",
      emojiCodepoint: "1f43a",
      combinations: {
        "1f43a": [self],
        "2615": [{ ...pair, alt: "old", isLatest: false }, pair],
      },
    },
    "2615": {
      alt: "coffee",
      emojiCodepoint: "2615",
      combinations: { "1f43a": [pair] },
    },
  },
};

async function openKitchen(page: Page, clipboard = true) {
  const png = await (await page.request.get("/favicon-32x32.png")).body();
  await page.route("https://**/*", (route) => route.abort());
  await page.route(pair.gStaticUrl, (route) =>
    route.fulfill({
      body: png,
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.route("**/metadata.json", (route) =>
    route.fulfill({ json: metadata }),
  );
  // Keep clipboard writes inside the test page.
  await page.addInitScript((enabled) => {
    let items: ClipboardItem[] = [];
    const mockClipboard = {
      async write(value: ClipboardItem[]) {
        items = value;
      },
      async read() {
        return items;
      },
    };
    Object.defineProperty(navigator, "clipboard", {
      value: enabled ? mockClipboard : undefined,
    });
  }, clipboard);
  await page.goto("/");
  return png;
}

async function copiedBytes(page: Page) {
  return page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    if (!item) return 0;
    return (await item.getType("image/png")).size;
  });
}

test("preview the latest combination, copy it and download its PNG", async ({
  page,
}) => {
  const png = await openKitchen(page);
  await page.getByAltText("wolf", { exact: true }).first().click();
  const tiles = page.getByRole("button", { name: /^Preview / });
  await expect(tiles).toHaveCount(2);
  await expect(tiles.first()).toHaveAccessibleName("Preview coffee-wolf");
  const thumbnail = await tiles.first().boundingBox();
  await tiles.first().click();

  const preview = page.getByAltText("coffee-wolf");
  await expect(preview).toHaveAttribute("src", pair.gStaticUrl);
  expect((await preview.boundingBox())!.width).toBeGreaterThan(thumbnail!.width);
  await expect(page.getByRole("button", { name: "coffee" })).toBeVisible();
  expect(await copiedBytes(page)).toBe(0);

  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect.poll(() => copiedBytes(page)).toBe(png.length);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("coffee-wolf.png");
  const bytes: number[] = [];
  for await (const chunk of await download.createReadStream()) {
    bytes.push(...chunk);
  }
  expect(bytes).toEqual([...png]);

  await page.getByRole("button", { name: "Back to combinations" }).click();
  await expect(tiles.first()).toBeFocused();
});

test("use the keyboard to preview a self-pair and return to it", async ({
  page,
}) => {
  await openKitchen(page);
  await page.getByAltText("wolf", { exact: true }).first().click();
  const tile = page.getByRole("button", { name: "Preview wolf-wolf" });
  for (const key of ["Enter", "Space"]) {
    await tile.press(key);
    await expect(
      page.getByRole("button", { name: "Back to combinations" }),
    ).toBeFocused();
    await expect(page.getByAltText("wolf-wolf")).toHaveAttribute(
      "src",
      self.gStaticUrl,
    );
    await page.keyboard.press("Escape");
    await expect(tile).toBeFocused();
  }
});

test("sidebar selection still offers download without a clipboard", async ({
  page,
}) => {
  await openKitchen(page, false);
  await page.getByAltText("wolf", { exact: true }).first().click();
  await page.getByAltText("coffee", { exact: true }).last().click();
  await expect(page.getByRole("button", { name: "Download" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy" })).toHaveCount(0);
});

test("mobile Browse still copies a combination directly", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const png = await openKitchen(page);
  await page.getByRole("button", { name: "Browse" }).click();
  await page.getByAltText("coffee-wolf").click();
  await expect.poll(() => copiedBytes(page)).toBe(png.length);
  await expect(
    page.getByRole("button", { name: "Back to combinations" }),
  ).toHaveCount(0);
});
