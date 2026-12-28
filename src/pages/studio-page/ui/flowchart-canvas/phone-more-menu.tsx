import { Menu, UnstyledButton } from "@mantine/core";
import { Ellipsis, FolderOutput, Group, SlidersHorizontal } from "lucide-react";
import { use } from "react";
import { t } from "../../../../shared/lib/i18n";
import { EditElementContext } from "../../../../shared/ui/comment-ports";
import { GroupMenuItems } from "./node-group-move-controls";
import type { useCanvasGroups } from "./use-canvas-groups";

/** スマホの帯に並べきれない、形などの編集とグループの操作。 */
export function PhoneMoreMenu({ groups }: { readonly groups: ReturnType<typeof useCanvasGroups> }) {
  const { groupSelectedNodes, nodeGroupMove } = groups;
  const edit = use(EditElementContext);
  return (
    <Menu position="top" shadow="md" width={240} withinPortal>
      <Menu.Target>
        <UnstyledButton className="phone-bar-action">
          <Ellipsis size={20} />
          {t("ほかの操作")}
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className="phone-bar-menu">
        {edit !== undefined && (
          <Menu.Item leftSection={<SlidersHorizontal size={16} />} onClick={edit}>
            {t("形などを編集")}
          </Menu.Item>
        )}
        <Menu.Item leftSection={<Group size={16} />} onClick={() => void groupSelectedNodes()}>
          {t("グループにする")}
        </Menu.Item>
        {nodeGroupMove?.canRemoveFromGroup === true && (
          <Menu.Item
            leftSection={<FolderOutput size={16} />}
            onClick={nodeGroupMove.removeFromGroup}
          >
            {t("グループから外す")}
          </Menu.Item>
        )}
        {nodeGroupMove !== undefined && nodeGroupMove.groupItems.length > 0 && (
          <GroupMenuItems move={nodeGroupMove} />
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
