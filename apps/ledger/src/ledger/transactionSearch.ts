import { eq, inArray, or, type SQL, sql } from "drizzle-orm";
import { places, transactionItems, transactions } from "../../db/schema.ts";
import type { LedgerDb } from "../db.ts";

/** 検索に使う語の数の上限。D1 は 1 回のクエリに渡せる値が 100 個までなので、これより後ろの語は使わない */
const MAX_TERMS = 6;

/** 語を金額としても探す形（1980・1,980・¥1,980・1980円） */
const AMOUNT_PATTERN = /^¥?(\d{1,3}(?:,\d{3})+|\d+)円?$/;

/**
 * 英字だけを小文字にする。SQLite の lower() が ASCII しか変えないので、それにそろえる。
 */
const lowerAscii = (text: string): string =>
  text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

/**
 * 半角の英数字と記号を全角にする。
 */
const toFullWidth = (text: string): string =>
  text.replace(/[!-~]/g, (character) => String.fromCharCode(character.charCodeAt(0) + 0xfee0));

/**
 * 検索のキーワードを空白（全角も）で区切り、重複を除いた語にする。
 */
export const searchTermsOf = (keyword: string): string[] =>
  [...new Set(keyword.split(/\s+/).filter((term) => term !== ""))].slice(0, MAX_TERMS);

/**
 * 語の表記の違い（全角・半角、大文字・小文字）を並べる。
 *
 * SQLite では記録の側の全角・半角をそろえられないので、探す語のほうをそれぞれの書き方にして、どれかを含むかで比べる。
 */
export const termVariantsOf = (term: string): string[] => {
  const halfWidth = term.normalize("NFKC");
  return [
    ...new Set([
      lowerAscii(term),
      lowerAscii(halfWidth),
      toFullWidth(halfWidth.toLowerCase()),
      toFullWidth(halfWidth.toUpperCase()),
    ]),
  ];
};

/**
 * 語が金額の形ならその額を返す。
 */
export const termAmountOf = (term: string): number | null => {
  const digits = AMOUNT_PATTERN.exec(term.normalize("NFKC"))?.[1];
  if (digits === undefined) return null;
  const amount = Number(digits.replaceAll(",", ""));
  return Number.isSafeInteger(amount) ? amount : null;
};

/** 店舗の、検索の対象にする文字列。項目をまたいで一致しないよう改行で区切る */
const placeText = sql`lower(${places.name} || char(10) || coalesce(${places.chain}, '') || char(10) || ${places.aliases})`;

/** 品目の、検索の対象にする文字列 */
const itemText = sql`lower(coalesce(${transactionItems.name}, '') || char(10) || coalesce(${transactionItems.memo}, ''))`;

/**
 * 文字列が、語の表記のどれかを含む条件。
 *
 * D1 は LIKE のパターンが 50 バイトまでで、日本語では 16 文字ほどしか渡せないので instr を使う。
 */
const containsAny = (text: SQL, variants: string[]): SQL | undefined =>
  or(...variants.map((variant) => sql`instr(${text}, ${variant}) > 0`));

/**
 * キーワードのすべての語が当たる取引の条件を返す。語ごとに別の項目に当たってもよい。
 *
 * 探すのは店舗（名前・チェーン・別名）、品目の名前とメモ、金額（取引の合計か品目の金額と同じ）。
 */
export const keywordConditions = (db: LedgerDb, keyword: string): SQL[] =>
  searchTermsOf(keyword).flatMap((term) => {
    const variants = termVariantsOf(term);
    const amount = termAmountOf(term);
    const condition = or(
      inArray(
        transactions.placeId,
        db.select({ id: places.id }).from(places).where(containsAny(placeText, variants)),
      ),
      inArray(
        transactions.id,
        db
          .select({ id: transactionItems.transactionId })
          .from(transactionItems)
          .where(
            or(
              containsAny(itemText, variants),
              amount === null ? undefined : eq(transactionItems.amount, amount),
            ),
          ),
      ),
      amount === null
        ? undefined
        : inArray(
            transactions.id,
            db
              .select({ id: transactionItems.transactionId })
              .from(transactionItems)
              .groupBy(transactionItems.transactionId)
              .having(sql`sum(${transactionItems.amount}) = ${amount}`),
          ),
    );
    return condition === undefined ? [] : [condition];
  });
