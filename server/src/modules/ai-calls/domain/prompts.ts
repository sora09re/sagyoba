import { WaitingLineSchema } from "../../../shared/values.ts";
import type { AiInstructions, AiName, FolderPath } from "#shared/values.ts";
import type { FilePath, WaitingLine } from "../../../shared/values.ts";
import { AiPromptSchema } from "./ai-run.ts";
import type { AiPrompt } from "./ai-run.ts";

interface PromptOptions {
  /** 図のフォルダ。 */
  readonly directory: FolderPath;
  /** AI が読む説明の場所。 */
  readonly guide: FilePath;
  /** 人が決めた、コメントのたびに渡す指示。なければ空。 */
  readonly instructions: AiInstructions;
  readonly name: AiName;
}

/**
 * 人が決めた指示を伝える文。なければ空。
 * 前の会話の続きで動くので、消したり書き直したりした指示に、いつまでも従わせない。
 */
const toInstructionsPart = (instructions: AiInstructions): AiPrompt =>
  AiPromptSchema.parse(
    instructions === ""
      ? ""
      : `The person set these instructions in Sagyoba for how you answer comments. They apply to this message only; each later message brings the current ones. If a comment asks for something else, follow the comment.

<instructions>
${instructions}
</instructions>

`,
  );

/** 待つコマンドが、会話の行より先に出す、人が決めた指示の行。なければ undefined。 */
export const toInstructionsLine = (instructions: AiInstructions): WaitingLine | undefined =>
  instructions === "" ? undefined : WaitingLineSchema.parse(JSON.stringify({ instructions }));

/** まとめて頼まれたコメントがあるときに、足す文。 */
const reviewPart = `\`review\` has the comments that the person collected and sends you as one request. Follow "Comments sent together" in the guide: read all of them first, do them as one piece of work, reply in the thread of each one, and reply in the thread itself last.

`;

/** 途中で止まった作業を続けるときに、足す文。 */
const stoppedPart = `The work on this thread was cut off before it was finished, so parts of it may already be done. Check the current state of the files first, then continue from there. Do not start over or repeat what is done.

`;

interface PromptKind {
  readonly hasReview: boolean;
  readonly isContinued: boolean;
  /** 前に途中で止まった作業の続きか。 */
  readonly wasStopped: boolean;
}

/** 呼ばれた AI に渡す文。threadLine は、会話を表す1行の JSON。前に応えた会話の続きなら、新しい言葉だけが入る。 */
export const toPrompt = (
  { directory, guide, instructions, name }: PromptOptions,
  threadLine: WaitingLine,
  { hasReview, isContinued, wasStopped }: PromptKind,
): AiPrompt => {
  const continued = wasStopped
    ? "You are back in the thread you were working on. `messages` has only what is new since then, and may be empty."
    : "The person wrote again in the thread you answered before. `messages` has only what is new since then.";
  const news = isContinued ? continued : "This comment thread needs your answer.";
  return AiPromptSchema.parse(`A person called you from the Sagyoba page to answer their comment. Your name here is ${JSON.stringify(name)}.
The files are in ${directory}. Read ${guide} first if you have not read it yet.

${news} It is one JSON object. It is already taken for you, so do not add a \`read\` line for it.

${threadLine}

${wasStopped ? stoppedPart : ""}${hasReview ? reviewPart : ""}${toInstructionsPart(instructions)}Do what the person asks. Then append your reply to the file in \`replyIn\` (inside the folder above), with \`"name":${JSON.stringify(name)}\`. Write in the person's language and keep it short.
When it is likely what the person writes next, add it to the same line as \`"suggest":"..."\`: their own words to you, on one line of at most 60 characters. The page offers it in the reply box. Leave it out when you cannot tell.
Do not run the wait command. Finish once you have replied: you are called again when the person writes the next comment.
`);
};

/** 応えているあいだに人が書き足したことを、続けて渡す文。 */
export const toAddedPrompt = (
  { instructions, name }: Pick<PromptOptions, "instructions" | "name">,
  threadLine: WaitingLine,
): AiPrompt =>
  AiPromptSchema.parse(`While you were working, the person added messages to this thread, before your last reply. \`messages\` has only what is new:

${threadLine}

${toInstructionsPart(instructions)}If your last reply already covers them, do nothing. Otherwise act on them and append one more reply, with \`"name":${JSON.stringify(name)}\`.
`);
