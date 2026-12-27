import type { DatabaseSync } from "node:sqlite";
import { describe, expect, test } from "vite-plus/test";
import { createTestLedgerDb, insert } from "../../db/testing.ts";
import { listTransactions } from "./transactions.ts";
import { searchTermsOf, termAmountOf, termVariantsOf } from "./transactionSearch.ts";

/**
 * 店舗と品目を付けて支出を入れ、その ID を返す。
 */
const insertPayment = (
  sqlite: DatabaseSync,
  params: {
    date?: string;
    placeId?: number;
    items?: { name?: string; memo?: string; amount?: number }[];
  },
): number => {
  const id = insert(
    sqlite,
    "INSERT INTO transactions (date, mode, place_id, source) VALUES (?, 'payment', ?, 'manual')",
    params.date ?? "2026-10-01",
    params.placeId ?? null,
  );
  for (const item of params.items ?? [{}]) {
    insert(
      sqlite,
      "INSERT INTO transaction_items (transaction_id, name, memo, amount) VALUES (?, ?, ?, ?)",
      id,
      item.name ?? null,
      item.memo ?? null,
      item.amount ?? 100,
    );
  }
  return id;
};

describe("searchTermsOf", () => {
  test("半角と全角の空白で区切り、重複を除く", () => {
    expect(searchTermsOf(" 牛乳　スーパー 牛乳 ")).toEqual(["牛乳", "スーパー"]);
  });

  test("語が多すぎるときは、後ろの語を使わない", () => {
    expect(searchTermsOf("a b c d e f g h")).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
});

describe("termVariantsOf", () => {
  test("全角・半角と大文字・小文字の書き方を並べる", () => {
    expect(termVariantsOf("Ab")).toEqual(["ab", "ａｂ", "ＡＢ"]);
  });

  test("半角カナは全角の書き方も並べる", () => {
    expect(termVariantsOf("ｽｰﾊﾟｰ")).toEqual(["ｽｰﾊﾟｰ", "スーパー"]);
  });
});

describe("termAmountOf", () => {
  test.each([
    ["1980", 1980],
    ["1,980", 1980],
    ["¥1,980", 1980],
    ["￥１９８０", 1980],
    ["1980円", 1980],
  ])("%s を金額として読む", (term, amount) => {
    expect(termAmountOf(term)).toBe(amount);
  });

  test.each(["牛乳", "1,98", "2本", "-50", "99999999999999999999"])(
    "%s は金額として読まない",
    (term) => {
      expect(termAmountOf(term)).toBeNull();
    },
  );
});

describe("キーワードでの一覧", () => {
  /**
   * 全期間からキーワードで探し、当たった取引の ID を返す。
   */
  const search = async (
    db: Parameters<typeof listTransactions>[0],
    keyword: string,
  ): Promise<number[]> =>
    (await listTransactions(db, { period: null, keyword })).map((transaction) => transaction.id);

  test("店舗の名前・チェーン・別名のどれかに当たる取引を返す", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const placeId = insert(
      sqlite,
      "INSERT INTO places (name, chain, aliases) VALUES ('新宿店', 'ローソン', '[\"LAWSON SHINJUKU\"]')",
    );
    const id = insertPayment(sqlite, { placeId });
    insertPayment(sqlite, {});

    expect(await search(db, "新宿")).toEqual([id]);
    expect(await search(db, "ローソン")).toEqual([id]);
    expect(await search(db, "lawson")).toEqual([id]);
  });

  test("品目の名前とメモに当たる取引を、ほかの品目も付けて期間をまたいで返す", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const old = insertPayment(sqlite, {
      date: "2024-01-05",
      items: [{ name: "牛乳" }, { name: "卵" }],
    });
    const recent = insertPayment(sqlite, { date: "2026-10-01", items: [{ memo: "牛乳 2 本" }] });

    const listed = await listTransactions(db, { period: null, keyword: "牛乳" });

    expect(listed.map((transaction) => transaction.id)).toEqual([recent, old]);
    expect(listed[1]?.items).toHaveLength(2);
  });

  test("複数の語は、別々の項目でもすべて当たる取引だけを返す", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const placeId = insert(sqlite, "INSERT INTO places (name) VALUES ('スーパー')");
    const both = insertPayment(sqlite, { placeId, items: [{ name: "牛乳" }] });
    insertPayment(sqlite, { placeId, items: [{ name: "卵" }] });
    insertPayment(sqlite, { items: [{ name: "牛乳" }] });

    expect(await search(db, "スーパー 牛乳")).toEqual([both]);
  });

  test("全角・半角と大文字・小文字の違いを無視する", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const full = insertPayment(sqlite, { items: [{ name: "ＵＳＢケーブル" }] });
    const half = insertPayment(sqlite, { items: [{ name: "USBケーブル" }] });

    expect(await search(db, "usb")).toEqual([half, full]);
    expect(await search(db, "ｕｓｂ")).toEqual([half, full]);
  });

  test("金額は、取引の合計か品目の金額と同じときに当たる", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const byTotal = insertPayment(sqlite, { items: [{ amount: 1500 }, { amount: 480 }] });
    const byItem = insertPayment(sqlite, { items: [{ amount: 1980 }, { amount: 20 }] });
    insertPayment(sqlite, { items: [{ amount: 19800 }] });

    expect(await search(db, "1,980円")).toEqual([byItem, byTotal]);
  });

  test("% や _ は、その文字そのものとして探す", async () => {
    const { db, sqlite } = createTestLedgerDb();
    const id = insertPayment(sqlite, { items: [{ name: "20%引き" }] });
    insertPayment(sqlite, { items: [{ name: "20個" }] });

    expect(await search(db, "20%")).toEqual([id]);
    expect(await search(db, "_")).toEqual([]);
  });

  test("期間やほかの条件と組み合わせて絞り込む", async () => {
    const { db, sqlite } = createTestLedgerDb();
    insertPayment(sqlite, { date: "2026-09-30", items: [{ name: "牛乳" }] });
    const id = insertPayment(sqlite, { date: "2026-10-01", items: [{ name: "牛乳" }] });

    const inMonth = await listTransactions(db, { period: "2026-10", keyword: "牛乳" });
    const income = await listTransactions(db, { period: null, keyword: "牛乳", mode: "income" });

    expect(inMonth.map((transaction) => transaction.id)).toEqual([id]);
    expect(income).toEqual([]);
  });

  test("上限の件数は品目の数ではなく取引の数で数え、新しいものから返す", async () => {
    const { db, sqlite } = createTestLedgerDb();
    insertPayment(sqlite, { date: "2026-10-01", items: [{ name: "牛乳" }] });
    const second = insertPayment(sqlite, {
      date: "2026-10-02",
      items: [{ name: "牛乳" }, { name: "卵" }],
    });
    const third = insertPayment(sqlite, {
      date: "2026-10-03",
      items: [{ name: "牛乳" }, { name: "パン" }],
    });

    const listed = await listTransactions(db, { period: null, keyword: "牛乳" }, { limit: 2 });

    expect(listed.map((transaction) => transaction.id)).toEqual([third, second]);
    expect(listed[0]?.items).toHaveLength(2);
  });
});
