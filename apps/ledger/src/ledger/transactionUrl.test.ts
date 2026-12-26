import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";
import { isTransactionUrl, TransactionUrlSchema } from "./transactionUrl.ts";

describe("isTransactionUrl", () => {
  test.each([
    "https://shop.example.com/order?id=1",
    "http://localhost:3000/",
    "HTTPS://example.com",
  ])("%s は受け付ける", (url) => {
    expect(isTransactionUrl(url)).toBe(true);
  });

  test.each([
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/hosts",
    "chrome-extension://abc/index.html",
    "example.com/order",
    "//example.com/order",
    `https://example.com/${"a".repeat(2000)}`,
  ])("%s は受け付けない", (url) => {
    expect(isTransactionUrl(url)).toBe(false);
  });
});

describe("TransactionUrlSchema", () => {
  test("前後の空白を取り除き、空なら null にする", () => {
    expect(v.parse(TransactionUrlSchema, " https://example.com/1 ")).toBe("https://example.com/1");
    expect(v.parse(TransactionUrlSchema, "  ")).toBeNull();
    expect(v.parse(TransactionUrlSchema, null)).toBeNull();
  });

  test("http と https のほかは検証で落とす", () => {
    expect(v.safeParse(TransactionUrlSchema, "javascript:alert(1)").success).toBe(false);
  });
});
