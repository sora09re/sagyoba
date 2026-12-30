import { t } from "../../../../shared/lib/i18n";
import { vi } from "vite-plus/test";

export type SavedDownload = { readonly blob: Blob; readonly filename: string };

export function toFirstDownload(saved: readonly SavedDownload[]): SavedDownload {
  const [download] = saved;
  if (download === undefined) throw new Error(t("保存した画像がありません。"));
  return download;
}

/** 保存した画像を、ダウンロードの代わりに受け取る。テストで使う。 */
export function captureDownloads(): SavedDownload[] {
  const saved: SavedDownload[] = [];
  const blobs = new Map<string, Blob>();
  const createObjectUrl = URL.createObjectURL.bind(URL);
  vi.spyOn(URL, "createObjectURL").mockImplementation((object) => {
    const url = createObjectUrl(object);
    if (object instanceof Blob) blobs.set(url, object);
    return url;
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const blob = blobs.get(this.href);
    if (blob !== undefined) saved.push({ blob, filename: this.download });
  });
  return saved;
}
