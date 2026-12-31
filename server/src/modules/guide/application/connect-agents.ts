import { forEachInOrder } from "#shared/in-order.ts";
import { DocumentTextSchema } from "../../../shared/values.ts";
import { hasConnectLine, toConnectLine } from "../domain/connect-line.ts";
import type { ProjectFolder } from "../domain/connect-line.ts";
import type { AgentDocumentName, AgentDocuments } from "./ports.ts";

const agents = "AGENTS.md";

const claude = "CLAUDE.md";

/** AI が起動したときに読むファイルのどれかに、もう書いてあるか。 */
export const isConnected = async (documents: AgentDocuments): Promise<boolean> => {
  const texts = await Promise.all([documents.read(agents), documents.read(claude)]);
  return texts.some((text) => hasConnectLine(text));
};

/**
 * 新しく開いた AI も気づけるよう、AGENTS.md と CLAUDE.md に1行足す。書いたファイルの名前を返す。
 * 人のファイルなので、使う人が頼んだときだけ呼ぶ。後ろに足すだけで、前の行は変えない。
 */
export const connectAgents = async (
  documents: AgentDocuments,
  folder: ProjectFolder,
): Promise<readonly AgentDocumentName[]> => {
  const [agentsText, claudeText] = await Promise.all([
    documents.read(agents),
    documents.read(claude),
  ]);
  const line = toConnectLine(folder);

  if (agentsText === undefined && claudeText === undefined) {
    await documents.create(agents, line);
    await documents.create(claude, DocumentTextSchema.parse(`@${agents}\n`));
    return [agents, claude];
  }
  // CLAUDE.md が AGENTS.md を読み込んでいれば、二重に書かない。
  const isImported = agentsText !== undefined && claudeText?.includes(`@${agents}`) === true;
  const documentsToCheck = [
    { name: agents, text: agentsText },
    ...(isImported ? [] : ([{ name: claude, text: claudeText }] as const)),
  ] as const;
  const targets = documentsToCheck.filter(
    ({ text }) => text !== undefined && !hasConnectLine(text),
  );
  // 途中で失敗したら、次のファイルには書かない。
  await forEachInOrder(targets, async ({ name }) => {
    await documents.append(name, line);
  });
  return targets.map(({ name }) => name);
};
