/** DFD の書き方。AI が読む説明の一部。 */
export const dfdGuide = `## Data flow diagrams

A data flow diagram (DFD) is a flowchart with the line \`%% sagyoba-mode: dfd\` right after its first line. The shape of a box says what it is:

    flowchart LR
      %% sagyoba-mode: dfd
      customer@{ shape: rect, label: "Customer" }
      accept@{ shape: circle, label: "1. Accept the order" }
      orders@{ shape: cyl, label: "Orders" }
      customer -->|"Order details"| accept
      accept -->|"Order"| orders

- \`circle\` is a process, \`rect\` is an external entity, and \`cyl\` is a data store. Use only these three.
- Name every arrow after the data that flows. At least one end of an arrow is a process, and every process has data going in and data coming out.`;
