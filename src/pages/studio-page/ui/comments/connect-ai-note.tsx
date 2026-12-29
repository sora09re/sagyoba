import { Button } from "@mantine/core";
import { use } from "react";
import { t } from "../../../../shared/lib/i18n";
import { ConnectAiContext } from "../pane-chrome/connect-ai-context";

/** 返事をする AI がいないことを、コメントを書く所で知らせる。 */
export function ConnectAiNote() {
  const openGuide = use(ConnectAiContext);
  return (
    openGuide !== undefined && (
      <div className="comment-connect-ai">
        <span>{t("接続中の AI はありません。AI を接続すると、コメントに返信が届きます。")}</span>
        <Button size="compact-sm" variant="light" onClick={openGuide}>
          {t("接続方法を見る")}
        </Button>
      </div>
    )
  );
}
