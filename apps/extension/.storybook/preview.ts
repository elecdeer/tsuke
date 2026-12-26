import { definePreview } from "@storybook/react-vite";
import { initialize, mswLoader } from "msw-storybook-addon";
import { fakeBrowser } from "wxt/testing/fake-browser";

import "../src/assets/global.css";

initialize({
  onUnhandledRequest: "warn",
});

// wxt/browser はモジュールインポート時に globalThis.browser ?? globalThis.chrome を評価するため、
// ストーリーのモジュールがロードされる前に設定しておく必要がある。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).chrome = fakeBrowser;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).browser = fakeBrowser;

export default definePreview({
  addons: [],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "padded",
    viewport: {
      options: {
        chromeSidebar: {
          name: "Chrome Sidebar",
          styles: { width: "400px", height: "600px" },
        },
        chromeSidebarTall: {
          name: "Chrome Sidebar (Tall)",
          styles: { width: "400px", height: "900px" },
        },
      },
    },
  },
  initialGlobals: {
    viewport: "chromeSidebar",
  },
  loaders: [
    async () => {
      const { resetAllQueries } = await import("../src/queries.ts");
      resetAllQueries();
    },
    mswLoader,
  ],
  // 前に開いたストーリーで選んだ項目が、候補の上に残らないようにする
  beforeEach: async () => {
    const { resetRecentSelections } = await import("../src/lib/recentSelections.ts");
    resetRecentSelections();
  },
});
