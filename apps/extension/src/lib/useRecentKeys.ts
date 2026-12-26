import { useState } from "react";
import { readRecentKeys, rememberRecentKey, type RecentKind } from "./recentSelections";

/**
 * combobox の候補の上の方に出す、最近選んだ項目のキー。
 *
 * 同じ種類の欄が画面に複数並ぶ（品目ごとのカテゴリなど）ので、ほかの欄で選んだものも出るように、
 * 候補を開くたびに `reload` で読み直す。選んだ直後に読み直すと閉じる途中で並びが変わるので、
 * `remember` は保存だけをする。
 */
export const useRecentKeys = (kind: RecentKind, serverUrl: string) => {
  const [recentKeys, setRecentKeys] = useState<readonly unknown[]>([]);
  return {
    recentKeys,
    reload: () => setRecentKeys(readRecentKeys(kind, serverUrl)),
    remember: (key: string | number) => rememberRecentKey(kind, serverUrl, key),
  };
};
