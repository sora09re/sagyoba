/** スクラップの読み方と書き方。AI が読む説明の一部。 */
export const scrapGuide = `## Scraps

A .md file with the line \`<!-- sagyoba-mode: scrap -->\` right after its title is a scrap: posts that the person adds over time, such as what they tried and noticed. The file looks like this:

    # Pickles

    <!-- sagyoba-mode: scrap -->

    ## 2026-01-10 19:20

    Put a cucumber in the pickling bed.

- Each \`##\` heading with a local date and time (\`YYYY-MM-DD HH:MM\`) starts a post, and the lines up to the next one are its text. Other headings are part of the post. The oldest post comes first.
- The posts are the person's own words. Do not add, change, or remove a post unless they ask. Answer in the thread: the person can press a button there to keep your answer as a post.
- When they ask you to add a post, put it at the end with the current time. Give it a heading that no other post has: when there is one in the same minute, add a number, as in \`## 2026-01-10 19:20 (2)\`.
- A comment on a post has its heading as \`on\`: \`"on":"2026-01-10 19:20"\`. Read that post and the ones around it in the file before you answer.
- When they ask you to sum up the scrap, write a new note and leave the scrap as it is.`;
