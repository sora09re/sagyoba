/** 左右に並べた図に、同じ ID の要素があることもある。最後に触ったほうの中だけを探せるようにする。 */
export function findActivePane(): ParentNode {
  return document.querySelector('.canvas-pane[data-active="true"]') ?? document;
}
