import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./smoke",
  workers: 1,
  use: {
    baseURL: process.env.SITE_URL || "http://127.0.0.1:4173/ShallWeMove/",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    },
  },
  projects: [
    {
      name: "Desktop Chromium",
      use: { viewport: { width: 1280, height: 800 } },
    },
    ...(process.env.TEST_WEBKIT
      ? [
          {
            name: "Mobile WebKit",
            use: { ...devices["iPhone 13"], launchOptions: {} },
          },
        ]
      : []),
    { name: "Mobile Chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.SITE_URL
    ? undefined
    : {
        command: "node smoke/serve.mjs",
        url: "http://127.0.0.1:4173/ShallWeMove/",
      },
});
