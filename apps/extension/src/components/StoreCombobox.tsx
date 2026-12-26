import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { PlusIcon, XIcon } from "lucide-react";
import { Suspense, useId, useState } from "react";
import { Button } from "@tsuke/ui/components/button";
import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxField,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@tsuke/ui/components/combobox";
import { Input } from "@tsuke/ui/components/input";
import { ErrorBoundary } from "@/lib/ErrorBoundary";
import { useSuspenseQuery } from "@/lib/query";
import { placeOptions, type PlaceOption } from "@/lib/placeOptions";
import { recentFirst } from "@/lib/recentSelections";
import { useRecentKeys } from "@/lib/useRecentKeys";
import { placesQuery } from "../queries";
import { FormField } from "@tsuke/ui/patterns/FormField";
import { FieldError, FieldLoading } from "@/components/FieldStatus";

interface Props {
  serverUrl: string;
  /** 選んだ店舗の名前。一覧にない名前（自動入力で読み取った新しい店舗など）も持てる */
  value: string | null;
  onChange: (value: string | null) => void;
  /** ラベルを見た目から隠す。行の中に並べるときに使う */
  hideLabel?: boolean;
}

const LABEL = "店舗";

/**
 * 店舗選択の combobox コンポーネント。
 * 最近選んだ店舗を先頭に、残りを最後に使った日の新しい順に表示し、一覧から選ぶか、
 * 一覧にない名前を打ち込んで追加する。
 *
 * 台帳の店舗の欄（apps/ledger/src/web/components/TransactionFields.tsx の PlaceInput）にそろえ、
 * 欄そのものに打ち込み、候補は欄の下に罫線で区切って並べる。押すと検索の欄を別に開く形は、
 * 打ち始めるまでに 2 回押す必要があり、影の付いた箱がほかの欄（下線だけ）から浮くので使わない。
 */
export const StoreCombobox = ({ serverUrl, value, onChange, hideLabel = false }: Props) => {
  const id = useId();
  if (!serverUrl) return null;

  return (
    <FormField label={LABEL} htmlFor={id} hideLabel={hideLabel}>
      <ErrorBoundary fallback={<FieldError message="店舗の取得に失敗しました" />}>
        <Suspense fallback={<FieldLoading label="店舗を読み込み中" />}>
          <StoreComboboxContent id={id} serverUrl={serverUrl} value={value} onChange={onChange} />
        </Suspense>
      </ErrorBoundary>
    </FormField>
  );
};

const StoreComboboxContent = ({
  id,
  serverUrl,
  value,
  onChange,
}: { id: string; serverUrl: string } & Pick<Props, "value" | "onChange">) => {
  const { data } = useSuspenseQuery(placesQuery, serverUrl);
  // 欄に出す文字。打ち込んだだけでは店舗を変えず、候補を選んだときに変える
  const [query, setQuery] = useState(value ?? "");
  // 自動入力で店舗が変わったら、欄の文字もその名前にする
  const [shownValue, setShownValue] = useState(value);
  if (shownValue !== value) {
    setShownValue(value);
    setQuery(value ?? "");
  }
  const { recentKeys, reload, remember } = useRecentKeys("store", serverUrl);
  const placeNames = data.places.map((place) => place.name);
  // 打ち込んでいる間は Enter で先頭の候補に決まるので、履歴で並びを変えずに台帳の順のまま絞り込む
  const isSearching = query.trim() !== "" && query !== value;
  const anchor = useComboboxAnchor();
  const { contains } = ComboboxPrimitive.useFilter();

  const selected: PlaceOption | null = value === null ? null : { name: value, isNew: false };

  return (
    <Combobox
      items={placeOptions(
        isSearching ? placeNames : recentFirst(placeNames, recentKeys, (name) => name),
        query,
      )}
      value={selected}
      onValueChange={(next: PlaceOption | null) => {
        if (next) remember(next.name);
        onChange(next?.name ?? null);
      }}
      inputValue={query}
      onInputValueChange={setQuery}
      onOpenChange={(open) => {
        if (open) reload();
        // 選ばずに閉じたら、打ちかけの文字を捨てて選んでいる店舗に戻す。選んで閉じたときは、
        // 上で新しい店舗の名前に合わせ直す
        if (!open) setQuery(value ?? "");
      }}
      isItemEqualToValue={(a: PlaceOption | null, b: PlaceOption | null) => a?.name === b?.name}
      itemToStringLabel={(option: PlaceOption | null) => option?.name ?? ""}
      // 欄はフォームの中にあるので、候補が選ばれていないと Enter でフォームを送ってしまう。
      // 打ち込んだら先頭の候補を選んだ状態にして、Enter でその候補に決まるようにする
      autoHighlight
      // 追加の候補は入力した名前そのものなので、絞り込みに関わらず常に出す
      filter={(option: PlaceOption, q: string) => option.isNew || contains(option.name, q)}
    >
      <ComboboxField ref={anchor}>
        <ComboboxPrimitive.Input id={id} placeholder="なし" render={<Input />} />
        {value !== null && (
          <ComboboxClear
            render={<Button type="button" variant="ghost" size="icon-sm" aria-label="クリア" />}
          >
            <XIcon />
          </ComboboxClear>
        )}
      </ComboboxField>
      <ComboboxContent
        // 欄の右のボタンまで含めた幅で、欄のすぐ下に出す
        anchor={anchor}
        // 箱ではなく欄の続きに見せる
        variant="inline"
      >
        <ComboboxEmpty>過去の店舗はありません</ComboboxEmpty>
        <ComboboxList>
          {(option: PlaceOption) => (
            <ComboboxItem key={`${option.isNew}:${option.name}`} value={option}>
              {option.isNew ? (
                <>
                  <PlusIcon aria-hidden="true" />「{option.name}」を追加
                </>
              ) : (
                option.name
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
