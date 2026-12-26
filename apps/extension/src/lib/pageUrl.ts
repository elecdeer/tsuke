/** 台帳が受け付ける URL の長さの上限（apps/ledger/src/ledger/transactionUrl.ts） */
const MAX_LENGTH = 2000;

/** 広告やアクセス解析のためのパラメータ。なくても同じページが開く */
const TRACKING_PARAM =
  /^(utm_.*|gclid|gbraid|wbraid|dclid|fbclid|msclkid|yclid|ttclid|twclid|igshid|mc_[ce]id|_ga|_gl|p[fd]_rd_.*)$/i;

/** ログインの状態や署名など、知られると本人になりすませるおそれのあるパラメータ */
const SECRET_PARAM =
  /token|passwo?r?d|secret|signature|credential|sess(ion|id)|jwt|oauth|api_?key|^(auth|sig|sid|otp|sso)$/i;

/**
 * パラメータの名前を読める形にする。UTF-8 でないなど、戻せない書き方ならそのまま返す。
 */
const decodeName = (name: string): string => {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

/**
 * `a=1&b=2` の形の文字列から、残さないパラメータを除く。
 *
 * URLSearchParams で組み立て直すと、Shift_JIS などで書かれた値が壊れて開けなくなるので、文字列のまま選り分ける。
 */
const dropParams = (query: string): string =>
  query
    .split("&")
    .filter((pair) => {
      const name = decodeName(pair.split("=")[0] ?? "");
      return !TRACKING_PARAM.test(name) && !SECRET_PARAM.test(name);
    })
    .join("&");

/**
 * `#` より後ろの部分から、残すものを返す。
 *
 * 画面の切り替えに使っている `#/orders/1` の形だけを残す。ほかはページ内の位置か、ログインで渡されたトークンなので除く。
 */
const cleanHash = (hash: string): string => {
  if (!/^#!?\//.test(hash)) return "";
  const [route = "", ...rest] = hash.split("?");
  const query = dropParams(rest.join("?"));
  return query === "" ? route : `${route}?${query}`;
};

/**
 * 台帳が受け付ける URL（http か https）かを返す。
 */
export const isWebUrl = (value: string): boolean =>
  value.length <= MAX_LENGTH &&
  URL.canParse(value) &&
  ["http:", "https:"].includes(new URL(value).protocol);

/**
 * 開いているページの URL を、取引に残す形にする。残せない URL なら空文字を返す。
 *
 * 注文番号などページを開くのに要るパラメータは残し、追跡用のものと、ログインのトークンに見えるものだけを除く。
 */
export const urlToRecord = (pageUrl: string): string => {
  if (!URL.canParse(pageUrl)) return "";
  const url = new URL(pageUrl);
  url.username = "";
  url.password = "";
  url.pathname = url.pathname.replace(/;jsessionid=[^/;]*/gi, "");
  url.search = dropParams(url.search.slice(1));
  url.hash = cleanHash(url.hash);
  return isWebUrl(url.href) ? url.href : "";
};
