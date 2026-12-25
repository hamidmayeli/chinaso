/** Elements over the page, for as long as they move. */
export function addGhost({ left, top, width, height }: DOMRect) {
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.className = 'card-ghost';
  Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.append(ghost);
  return ghost;
}

export function copyOf(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-spot');
  copy.style.width = '100%';
  return copy;
}

export const isStill = (root: HTMLElement) =>
  typeof root.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
