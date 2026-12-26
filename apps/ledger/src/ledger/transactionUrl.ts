import * as v from "valibot";

/** 通販の注文ページなど、長い URL も入る長さにする */
const MAX_LENGTH = 2000;

/** URL として受け付けられないときに画面と MCP で返す文言 */
export const TRANSACTION_URL_ERROR = `URL は http:// か https:// で始まる ${MAX_LENGTH} 文字以内の形で入れてください`;

/**
 * 取引に残せる URL かを返す。
 *
 * 画面でリンクとして開くので、`javascript:` などのスクリプトが動く URL を受け付けないよう http と https に限る。
 */
export const isTransactionUrl = (value: string): boolean => {
  if (value.length > MAX_LENGTH || !URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === "http:" || protocol === "https:";
};

/**
 * 取引に残す URL の入力。前後の空白を取り除き、空文字は null にする。
 */
export const TransactionUrlSchema = v.nullable(
  v.pipe(
    v.string(),
    v.trim(),
    v.check((value) => value === "" || isTransactionUrl(value), TRANSACTION_URL_ERROR),
    v.transform((value) => (value === "" ? null : value)),
  ),
);
