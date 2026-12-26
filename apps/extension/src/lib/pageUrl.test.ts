import { describe, expect, test } from "vite-plus/test";
import { isWebUrl, urlToRecord } from "./pageUrl.ts";

describe("urlToRecord", () => {
  test.each([
    ["注文番号は残す", "https://shop.example.com/order?orderID=1-2&page=2", null],
    ["パラメータのない URL はそのまま", "https://shop.example.com/order/1", null],
    ["UTF-8 でない値も壊さない", "https://shop.example.com/s?q=%83%65%83%58%83%67&n=a%20b", null],
    ["名前に auth や sid を含むだけなら残す", "https://example.com/?author=1&side=2", null],
    [
      "追跡用のパラメータを除く",
      "https://shop.example.com/order?utm_source=mail&id=1&gclid=x&pf_rd_p=y",
      "https://shop.example.com/order?id=1",
    ],
    [
      "トークンに見えるパラメータを除く",
      "https://shop.example.com/order?id=1&access_token=x&sessionId=y&sig=z&PHPSESSID=w",
      "https://shop.example.com/order?id=1",
    ],
    [
      "名前がエンコードされていても除く",
      "https://shop.example.com/order?id=1&%74oken=x",
      "https://shop.example.com/order?id=1",
    ],
    [
      "除いて空になれば ? も残さない",
      "https://shop.example.com/order?utm_source=mail",
      "https://shop.example.com/order",
    ],
    [
      "ユーザー名とパスワードを除く",
      "https://user:pass@shop.example.com/order",
      "https://shop.example.com/order",
    ],
    [
      "パスに付いたセッション ID を除く",
      "https://shop.example.com/order;jsessionid=ABC?id=1",
      "https://shop.example.com/order?id=1",
    ],
    [
      "ページ内の位置やトークンの # を除く",
      "https://shop.example.com/order#access_token=x",
      "https://shop.example.com/order",
    ],
    [
      "画面の切り替えの # は残し、その中のトークンを除く",
      "https://shop.example.com/#/orders/1?token=x&tab=a",
      "https://shop.example.com/#/orders/1?tab=a",
    ],
  ])("%s", (_name, pageUrl, expected) => {
    expect(urlToRecord(pageUrl)).toBe(expected ?? pageUrl);
  });

  test.each([
    "file:///tmp/a.html",
    "chrome://settings",
    "",
    `https://a.example/${"a".repeat(2000)}`,
  ])("残せない URL なら空にする: %s", (pageUrl) => {
    expect(urlToRecord(pageUrl)).toBe("");
  });
});

describe("isWebUrl", () => {
  test("http と https だけを受け付ける", () => {
    expect(isWebUrl("https://example.com")).toBe(true);
    expect(isWebUrl("http://example.com")).toBe(true);
    expect(isWebUrl("javascript:alert(1)")).toBe(false);
    expect(isWebUrl("example.com")).toBe(false);
  });
});
