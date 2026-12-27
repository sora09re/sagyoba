/** 表（tsv）の読み方と書き方。AI が読む説明の一部。 */
export const tableGuide = `## Table files

A .tsv file is a table: a list such as a backlog, a reading list, or a comparison. People edit its cells on the page, like a spreadsheet, and search, filter, and sort it. To make a table, write a file like this, with one tab between the cells:

    Task	Status	Owner
    Write the release notes	To do	Aoi

- The first line has the names of the columns. Every other line is one row, and the page shows the rows in the order of the file.
- Keep each row on one line. Write a line break in a cell as \`\\n\`, a tab as \`\\t\`, and a backslash before one of these letters as \`\\\\\`. Do not put quotes around cells.
- Give each row a first cell that no other row has: comments find their row by it. When the same words are needed again, add a number, as in \`Release (2)\`.
- Use the same words for the same value in a column, such as \`Done\`: the page filters by them and offers them when the person writes a cell.
- For a yes or no, write \`true\` or \`false\`: the page shows a column that has only these as checkboxes. An empty cell counts as not checked.
- A cell can link to another file of the folder: \`[Order flow](order.mmd)\`. The page shows it as a link. Other Markdown in a cell is shown as it is written.
- When you change a row, change only its line. Keep the other lines and their order as they are. When you add a row, add it at the end unless the person asks for another place.
- Sorting and filtering on the page do not change the file. The colors of values are kept outside the file, so do not write them.
- The page shows the file name as the name of the table, until the person renames it there. The name they gave is \`title\` in \`answers/<file name>.json\`: look there when they mention a table by a name that no file has. Only read it. The name of the file stays the same.
- A comment on a row has the first cell of the row as \`on\`, as it is written in the file: \`"on":"Write the release notes"\`. If you change that cell, the comment is no longer attached to the row.`;
