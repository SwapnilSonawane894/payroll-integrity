/** Saves text as a file in the browser. A byte-order mark is added so Excel reads UTF-8 names correctly. */
export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob(["\uFEFF", content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
