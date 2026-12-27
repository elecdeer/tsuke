import { isYearPeriod } from "../ledger/dates.ts";
import type { TransactionFilter } from "../ledger/transactions.ts";

/**
 * 取引の一覧の URL を、絞り込みの条件から作る。指定のない条件はクエリに入れない。
 * 期間は月なら month、年なら year のクエリにする。全期間なら期間を入れず、キーワードだけにする。
 * selected を渡すと、その取引を広い画面のサイドパネルで開いた一覧にする。
 */
export const transactionsHref = (filter: TransactionFilter, selected?: number): string => {
  const params = new URLSearchParams();
  if (filter.period !== null) {
    params.set(isYearPeriod(filter.period) ? "year" : "month", filter.period);
  }
  if (filter.keyword !== undefined) params.set("q", filter.keyword);
  if (filter.mode !== undefined) params.set("mode", filter.mode);
  if (filter.accountId !== undefined) params.set("accountId", String(filter.accountId));
  if (filter.categoryId !== undefined) params.set("categoryId", String(filter.categoryId));
  if (filter.genreId !== undefined) params.set("genreId", String(filter.genreId));
  if (filter.placeId !== undefined) params.set("placeId", String(filter.placeId));
  if (filter.chain !== undefined) params.set("chain", filter.chain);
  if (filter.advance !== undefined) params.set("advance", filter.advance);
  if (filter.entry !== undefined) params.set("entry", filter.entry);
  if (selected !== undefined) params.set("selected", String(selected));
  return params.size === 0 ? "/transactions" : `/transactions?${params}`;
};

/**
 * 期間のほかに何か絞り込んでいれば true を返す。
 */
export const isFiltered = (filter: TransactionFilter): boolean =>
  filter.keyword !== undefined ||
  filter.mode !== undefined ||
  filter.accountId !== undefined ||
  filter.categoryId !== undefined ||
  filter.genreId !== undefined ||
  filter.placeId !== undefined ||
  filter.chain !== undefined ||
  filter.advance !== undefined ||
  filter.entry !== undefined;
