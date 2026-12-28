import { ColorSwatch, Group, Radio } from "@mantine/core";
import { Check } from "lucide-react";
import { flowchartNodeColors, resolveFlowchartNodeColor } from "../model/flowchart-node-colors";
import type { FlowchartNode, FlowchartNodeColor } from "../model/types";
import { t } from "../../../shared/lib/i18n";

type NodeColorFieldProps = {
  readonly node: FlowchartNode;
  readonly onChangeNodeColor: (nodeId: string, color: FlowchartNodeColor | undefined) => void;
};

const noColor = "";

/** ノードの色。「色なし」を選ぶと、テーマの色に戻る。 */
export function NodeColorField({ node, onChangeNodeColor }: NodeColorFieldProps) {
  const selected = node.color ?? noColor;
  const options = [
    { fill: "var(--app-panel-bg)", id: noColor, label: t("色なし"), stroke: "var(--app-text)" },
    ...flowchartNodeColors,
  ];

  return (
    <Radio.Group
      label={t("ノードの色")}
      value={selected}
      onChange={(value) => {
        onChangeNodeColor(node.id, resolveFlowchartNodeColor(value)?.id);
      }}
    >
      <Group gap={4} mt={4}>
        {options.map(({ fill, id, label, stroke }) => (
          <Radio.Card
            key={id}
            aria-label={label}
            p={3}
            radius="xl"
            title={label}
            value={id}
            w="auto"
            withBorder={false}
          >
            <ColorSwatch
              color={fill}
              size={22}
              style={{ border: `2px solid ${stroke}`, color: stroke }}
              withShadow={false}
            >
              {id === selected && <Check aria-hidden="true" size={14} strokeWidth={3} />}
            </ColorSwatch>
          </Radio.Card>
        ))}
      </Group>
    </Radio.Group>
  );
}
