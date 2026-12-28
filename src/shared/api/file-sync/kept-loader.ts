/** 名前で頼んで、後で届くものを読む。同じ名前の中身は変わらないので、1回だけ読む。 */
export function createKeptLoader<Name, Content>(sendRead: (name: Name) => boolean) {
  const kept = new Map<Name, Promise<Content | undefined>>();
  /** 頼んだが、まだ届いていないもの。 */
  const loadings = new Map<Name, (content: Content | undefined) => void>();
  return {
    /** なければ undefined。つながっていなければ、つながるまで待つ。 */
    load: (name: Name): Promise<Content | undefined> => {
      const known = kept.get(name);
      if (known !== undefined) return known;
      const content = new Promise<Content | undefined>((resolve) => {
        loadings.set(name, resolve);
      });
      kept.set(name, content);
      sendRead(name);
      return content;
    },
    receive: (name: Name, content: Content | undefined) => {
      loadings.get(name)?.(content);
      loadings.delete(name);
    },
    /** つながったら、届いていないものを頼み直す。 */
    reconnect: () => {
      for (const name of loadings.keys()) sendRead(name);
    },
  };
}
