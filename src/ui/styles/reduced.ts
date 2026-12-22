/** Switches the calm variant of the interface: no blinking warnings, no pulsing, no transitions (rules: base.css). */
export function applyReducedEffects(root: HTMLElement, reduced: boolean): void {
  root.classList.toggle('rd-reduced', reduced);
}
