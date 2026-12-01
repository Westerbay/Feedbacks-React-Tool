export function isComposingKey(event: KeyboardEvent): boolean {
  // Some browsers end IME composition before dispatching the final keydown.
  return event.isComposing || event.keyCode === 229
}
