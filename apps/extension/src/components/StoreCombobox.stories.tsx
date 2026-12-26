import { http, HttpResponse } from "msw";
import { useState } from "react";
import { expect, within } from "storybook/test";
import preview from "#storybook/preview";
import { rememberRecentKey } from "../lib/recentSelections.ts";
import { MOCK_SERVER_URL, mockUrl, placesHandler } from "../test-utils/ledgerMocks.ts";
import { StoreCombobox } from "./StoreCombobox.tsx";

const ControlledWrapper = ({ serverUrl }: { serverUrl: string }) => {
  const [value, setValue] = useState<string | null>(null);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      <StoreCombobox serverUrl={serverUrl} value={value} onChange={setValue} />
      <p style={{ color: "var(--muted-foreground)", fontSize: "0.75rem" }}>
        選択中: {value ?? "なし"}
      </p>
    </div>
  );
};

const meta = preview.meta({
  title: "Components/StoreCombobox",
  component: StoreCombobox,
  args: {
    serverUrl: MOCK_SERVER_URL,
    value: null,
    onChange: () => {},
  },
  decorators: [
    () => (
      <div style={{ padding: "1rem" }}>
        <ControlledWrapper serverUrl={MOCK_SERVER_URL} />
      </div>
    ),
  ],
});

export default meta;

export const Default = meta.story({
  name: "店舗選択（履歴あり）",
  parameters: {
    msw: {
      handlers: [placesHandler],
    },
  },
});

export const Recent = meta.story({
  name: "最近選んだ店舗あり",
  parameters: {
    msw: {
      handlers: [placesHandler],
    },
  },
  beforeEach: () => {
    rememberRecentKey("store", MOCK_SERVER_URL, "カフェC");
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("combobox", { name: "店舗" }));
    // 候補は body の直下に描画される
    const options = await within(document.body).findAllByRole("option");
    await expect(options[0]).toHaveTextContent("カフェC");
  },
});

export const NoHistory = meta.story({
  name: "履歴なし",
  parameters: {
    msw: {
      handlers: [http.get(mockUrl("/api/places"), () => HttpResponse.json({ places: [] }))],
    },
  },
});

export const Error = meta.story({
  name: "取得エラー",
  parameters: {
    msw: {
      handlers: [http.get(mockUrl("/api/places"), () => new HttpResponse(null, { status: 500 }))],
    },
  },
});
