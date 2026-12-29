type Items = readonly { readonly id: string }[] | undefined;

/** 編集で増えたものの ID。増えていなければ undefined。 */
export function findCreatedId(before: Items, after: Items): string | undefined {
  const previous = new Set(before?.map(({ id }) => id));
  return after?.find(({ id }) => !previous.has(id))?.id;
}
