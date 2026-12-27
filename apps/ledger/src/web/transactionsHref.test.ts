import { describe, expect, test } from "vite-plus/test";
import { isFiltered, transactionsHref } from "./transactionsHref.ts";

describe("transactionsHref", () => {
  test("月だけなら月だけをクエリに入れる", () => {
    expect(transactionsHref({ period: "2026-10" })).toBe("/transactions?month=2026-10");
  });

  test("年なら year をクエリに入れる", () => {
    expect(transactionsHref({ period: "2026", advance: "unreceived" })).toBe(
      "/transactions?year=2026&advance=unreceived",
    );
  });

  test("指定した条件をすべてクエリに入れる", () => {
    expect(
      transactionsHref({
        period: "2026-10",
        mode: "payment",
        accountId: 1,
        categoryId: 2,
        genreId: 3,
        placeId: 4,
      }),
    ).toBe("/transactions?month=2026-10&mode=payment&accountId=1&categoryId=2&genreId=3&placeId=4");
  });

  test("立替の絞り込みをクエリに入れる", () => {
    expect(transactionsHref({ period: "2026-10", advance: "unreceived" })).toBe(
      "/transactions?month=2026-10&advance=unreceived",
    );
  });

  test("簡易登録の絞り込みをクエリに入れる", () => {
    expect(transactionsHref({ period: "2026-10", entry: "simple" })).toBe(
      "/transactions?month=2026-10&entry=simple",
    );
  });

  test("チェーンの名前はクエリに合わせて符号化する", () => {
    expect(transactionsHref({ period: "2026-10", chain: "A&B" })).toBe(
      "/transactions?month=2026-10&chain=A%26B",
    );
  });

  test("全期間なら期間を入れず、キーワードを q に入れる", () => {
    expect(transactionsHref({ period: null, keyword: "A&B 店" })).toBe(
      "/transactions?q=A%26B+%E5%BA%97",
    );
  });

  test("期間を選んでキーワードで探しているときは、両方をクエリに入れる", () => {
    expect(transactionsHref({ period: "2026", keyword: "milk" })).toBe(
      "/transactions?year=2026&q=milk",
    );
  });

  test("全期間からキーワードを外すと、クエリのない URL にする", () => {
    expect(transactionsHref({ period: null })).toBe("/transactions");
  });

  test("サイドパネルで開く取引を最後に入れる", () => {
    expect(transactionsHref({ period: "2026-10", accountId: 1 }, 12)).toBe(
      "/transactions?month=2026-10&accountId=1&selected=12",
    );
  });
});

describe("isFiltered", () => {
  test("月だけなら false を返す", () => {
    expect(isFiltered({ period: "2026-10" })).toBe(false);
  });

  test("チェーンで絞り込んでいれば true を返す", () => {
    expect(isFiltered({ period: "2026-10", chain: "ローソン" })).toBe(true);
  });

  test.each([
    { keyword: "牛乳" },
    { mode: "payment" },
    { accountId: 1 },
    { categoryId: 2 },
    { genreId: 3 },
    { placeId: 4 },
    { entry: "simple" },
  ] as const)("期間のほかに %o で絞り込んでいれば true を返す", (condition) => {
    expect(isFiltered({ period: "2026-10", ...condition })).toBe(true);
  });
});
