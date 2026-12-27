import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import { t } from "../../../../shared/lib/i18n";
import {
  addClassDiagramClass,
  addClassDiagramNamespace,
  addClassDiagramRelation,
  layoutClassDiagram,
  toClassNodeSize,
  type ClassDiagram,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import {
  findNodeAt,
  roundPosition,
  toElementCenter,
  toEventPoint,
  usePaneDoubleClick,
  waitForFrame,
} from "../common/canvas-pointer";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
} from "./class-canvas-types";
import { addNoteNearClass, attachNote, hasNote } from "./class-note-placement";
import { fitCanvas } from "../common/canvas-fit";

type Instance = ReactFlowInstance<ClassCanvasNode, ClassCanvasEdge>;

/** クラス・関係・付箋・枠の追加、関係をつなぐ操作、自動整列。 */
export function useClassCanvasCommands(
  props: ClassDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
  onEditText: (id: string) => void,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(onEdit, instance);
  const toFlowPosition = (point: TextDiagramPosition) => instance?.screenToFlowPosition(point);
  const selectCreated = (next: ClassDiagram | undefined, kind: CreatedKind) => {
    const created = findCreatedId(props.diagram, next, kind);
    if (created !== undefined) props.onSelect({ id: created, type: kind });
    return created;
  };
  const addClassAt = (point: TextDiagramPosition | undefined) => {
    void onEdit((current) => addClassAtPoint(current, point)).then((next) => {
      selectCreated(next, "class");
    });
  };
  const connectClasses = (fromClassId: string, toClassId: string) => {
    if (fromClassId === toClassId) return;
    if (hasNote(props.diagram, [fromClassId, toClassId])) {
      void onEdit((current) => attachNote(current, fromClassId, toClassId));
      return;
    }
    void onEdit((current) =>
      addClassDiagramRelation(current, { fromClassId, toClassId, type: "association" }),
    ).then((next) => {
      selectCreated(next, "relation");
    });
  };

  return {
    addClassAtCenter: () => {
      addClassAt(toFlowPosition(toElementCenter(canvasRef.current)));
    },
    /** クラスを選んでいればその隣に、選んでいなければ画面の真ん中に付箋を足し、すぐ文を書けるようにする。 */
    addNote: () => {
      const classId = props.selection?.type === "class" ? props.selection.id : undefined;
      const center = toFlowPosition(toElementCenter(canvasRef.current)) ?? { x: 0, y: 0 };
      void onEdit((current) => addNoteNearClass(current, classId, center)).then((next) => {
        const created = selectCreated(next, "note");
        if (created !== undefined) onEditText(created);
      });
    },
    addRelation: () => {
      const fromClassId = props.selection?.type === "class" ? props.selection.id : undefined;
      void onEdit((current) =>
        addClassDiagramRelation(current, { fromClassId, type: "association" }),
      ).then((next) => {
        selectCreated(next, "relation");
      });
    },
    autoLayout,
    handleConnect: (connection: Connection) => {
      connectClasses(connection.source, connection.target);
    },
    /** つなぐ点でなく箱の上で離しても、その箱につなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (state.isValid === true || state.fromNode === null || instance === undefined) return;
      const point = toEventPoint(event);
      const flowPoint = point === undefined ? undefined : instance.screenToFlowPosition(point);
      const target =
        flowPoint === undefined
          ? undefined
          : findNodeAt(instance, flowPoint, (node) => node.type !== "class-namespace");
      if (target !== undefined) connectClasses(state.fromNode.id, target);
    },
    handlePaneClick: usePaneDoubleClick((point) => {
      if (props.editable !== false) addClassAt(toFlowPosition(point));
    }, props.onClearSelection),
    setInstance,
    /** 選んだクラスを新しい枠で囲み、すぐ名前を書けるようにする。 */
    wrapClasses: (classIds: readonly string[]) => {
      void onEdit((current) =>
        addClassDiagramNamespace(current, { classIds, name: t("集約") }),
      ).then((next) => {
        const created = selectCreated(next, "namespace");
        if (created !== undefined) onEditText(created);
      });
    },
  };
}

function useAutoLayout(onEdit: ClassDiagramCanvasProps["onEdit"], instance: Instance | undefined) {
  const [isArranging, setIsArranging] = useState(false);
  return {
    arrange: () => {
      setIsArranging(true);
      void onEdit(layoutClassDiagram)
        .then(waitForFrame)
        .then(() => {
          fitCanvas(instance);
        })
        .finally(() => {
          setIsArranging(false);
        });
    },
    busy: isArranging,
  };
}

type CreatedKind = "class" | "namespace" | "note" | "relation";

function findCreatedId(
  before: ClassDiagram,
  after: ClassDiagram | undefined,
  kind: CreatedKind,
): string | undefined {
  const toIds = (diagram: ClassDiagram | undefined) => {
    const model = diagram?.classModel;
    const items = {
      class: model?.classes,
      namespace: model?.namespaces,
      note: model?.notes,
      relation: model?.relations,
    }[kind];
    return (items ?? []).map((item) => item.id);
  };
  const previous = new Set(toIds(before));
  return toIds(after).find((id) => !previous.has(id));
}

/** 点の場所を真ん中にしてクラスを足す。 */
function addClassAtPoint(diagram: ClassDiagram, point: TextDiagramPosition | undefined) {
  if (point === undefined) return addClassDiagramClass(diagram);
  const size = toClassNodeSize({ attributes: [], id: "", methods: [], name: "Class", order: 0 });
  return addClassDiagramClass(diagram, {
    position: roundPosition({ x: point.x - size.width / 2, y: point.y - size.height / 2 }),
  });
}
