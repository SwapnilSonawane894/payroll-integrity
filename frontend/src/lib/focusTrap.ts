/**
 * Where Tab / Shift+Tab should move inside a dialog so focus never leaves it.
 * Returns the index to focus, or null when the browser's default move stays inside the dialog.
 * `current` is the index of the focused element among the dialog's focusable elements, or -1 when focus is outside.
 */
export function nextTrapIndex(count: number, current: number, shiftKey: boolean): number | null {
  if (count <= 0) return null;
  if (current < 0) return shiftKey ? count - 1 : 0;
  if (!shiftKey && current === count - 1) return 0;
  if (shiftKey && current === 0) return count - 1;
  return null;
}
