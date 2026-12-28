import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5174";

export default defineConfig({
  testDir: "./tests",
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
  use: { baseURL },
  webServer: {
    command: "npm start -- --port 5174 --strictPort",
    url: baseURL,
  },
});
