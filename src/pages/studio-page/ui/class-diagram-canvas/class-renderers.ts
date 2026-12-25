import { ClassNamespaceNode } from "./class-namespace-node";
import { ClassNode } from "./class-node";
import { ClassNoteLinkEdge } from "./class-note-link-edge";
import { ClassNoteNode } from "./class-note-node";
import { ClassRelationEdge } from "./class-relation-edge";

export const classNodeTypes = {
  "class-namespace": ClassNamespaceNode,
  "class-node": ClassNode,
  "class-note": ClassNoteNode,
};

export const classEdgeTypes = {
  "class-note-link": ClassNoteLinkEdge,
  "class-relation": ClassRelationEdge,
};
