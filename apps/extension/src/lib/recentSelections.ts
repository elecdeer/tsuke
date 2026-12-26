/** 最近選んだ項目を覚えておく combobox の種類 */
export type RecentKind = "category" | "account" | "store";

const STORAGE_PREFIX = "tsuke:recent:";

/** 覚えておく数。アーカイブなどで候補から消えた項目があっても表示する数を満たせるよう、多めに持つ */
const STORED_LIMIT = 10;

/** 候補の上の方に出す数 */
const SHOWN_LIMIT = 3;

/** id は台帳ごとに別の項目を指すので、サーバーごとに分けて覚える */
const storageKey = (kind: RecentKind, serverUrl: string): string =>
  `${STORAGE_PREFIX}${kind}:${serverUrl}`;

/** 選んだ項目を先頭に足す。すでにあれば先頭へ移し、覚えておく数を超えた古いものは落とす */
export const addRecentKey = (keys: readonly unknown[], key: string | number): unknown[] =>
  [key, ...keys.filter((k) => k !== key)].slice(0, STORED_LIMIT);

/**
 * 最近選んだ項目を、新しい順に候補から取り出す。
 * 候補にない項目（アーカイブや削除をしたもの）は出さない。
 */
export const pickRecent = <T>(
  items: readonly T[],
  recentKeys: readonly unknown[],
  keyOf: (item: T) => string | number,
): T[] =>
  recentKeys
    .flatMap((key) => items.find((item) => keyOf(item) === key) ?? [])
    .slice(0, SHOWN_LIMIT);

/** 最近選んだ項目を先頭に移した候補を返す。残りの並びは変えない */
export const recentFirst = <T>(
  items: readonly T[],
  recentKeys: readonly unknown[],
  keyOf: (item: T) => string | number,
): T[] => {
  const recent = pickRecent(items, recentKeys, keyOf);
  return [...recent, ...items.filter((item) => !recent.includes(item))];
};

/** 最近選んだ項目のキーを新しい順に読む。読めないときは、履歴がないものとして扱う */
export const readRecentKeys = (kind: RecentKind, serverUrl: string): unknown[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(kind, serverUrl)) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** 選んだ項目を覚える。履歴は補助なので、保存できなくても選択は妨げない */
export const rememberRecentKey = (
  kind: RecentKind,
  serverUrl: string,
  key: string | number,
): void => {
  try {
    const keys = addRecentKey(readRecentKeys(kind, serverUrl), key);
    localStorage.setItem(storageKey(kind, serverUrl), JSON.stringify(keys));
  } catch {
    // 容量の超過など。次に選んだときにまた保存を試みる
  }
};

/** 履歴をすべて消す（テスト・Storybook 用） */
export const resetRecentSelections = (): void => {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
  }
};
