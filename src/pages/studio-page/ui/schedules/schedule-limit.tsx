import { Text } from "@mantine/core";
import { maxSchedules } from "#shared/schedules.ts";
import { t } from "@/shared/lib/i18n";

/** 予定をこれ以上足せない理由。 */
export function ScheduleLimit() {
  return (
    <Text component="output" display="block" size="sm">
      {t(
        "予定は{0}件まで作成できます。新しく作成するには、使わない予定を削除してください。",
        String(maxSchedules),
      )}
    </Text>
  );
}
