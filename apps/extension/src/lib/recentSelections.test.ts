import { describe, expect, test } from "vite-plus/test";
import { addRecentKey, pickRecent, recentFirst } from "./recentSelections.ts";

const items = [1, 2, 3, 4, 5].map((id) => ({ id }));
const keyOf = (item: { id: number }) => item.id;
const ids = (result: { id: number }[]) => result.map(keyOf);

describe("addRecentKey", () => {
  test("選んだ項目を先頭に足す", () => {
    expect(addRecentKey([1, 2], 3)).toEqual([3, 1, 2]);
  });

  test("すでにある項目は重ねず、先頭へ移す", () => {
    expect(addRecentKey([1, 2, 3], 3)).toEqual([3, 1, 2]);
  });

  test("10 件を超えたら古いものから落とす", () => {
    expect(addRecentKey([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 11)).toEqual([
      11, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });
});

describe("pickRecent", () => {
  test("新しい順に 3 件まで取り出す", () => {
    expect(ids(pickRecent(items, [4, 2, 5, 1], keyOf))).toEqual([4, 2, 5]);
  });

  test("候補にない項目は飛ばし、その分は次に新しい項目で埋める", () => {
    expect(ids(pickRecent(items, [99, 4, "2", null, 5, 1], keyOf))).toEqual([4, 5, 1]);
  });
});

describe("recentFirst", () => {
  test("最近選んだ項目を先頭に移し、残りの並びは変えない", () => {
    expect(ids(recentFirst(items, [4, 2], keyOf))).toEqual([4, 2, 1, 3, 5]);
  });

  test("履歴がなければ元の並びのまま", () => {
    expect(ids(recentFirst(items, [], keyOf))).toEqual([1, 2, 3, 4, 5]);
  });
});
