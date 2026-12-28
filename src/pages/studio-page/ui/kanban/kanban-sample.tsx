import { readKanban } from "../../../../entities/kanban";
import "./kanban.css";

/** 「新規作成」に出す、カンバンの見本。 */
export function KanbanSample({ text }: { readonly text: string }) {
  return (
    <div aria-hidden="true" className="kanban-sample">
      {readKanban(text).map(({ cards, title }) => (
        <div key={title}>
          <strong>{title}</strong>
          {cards.map((card) => (
            <p key={card.id} data-done={card.isDone === true}>
              {card.title}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
