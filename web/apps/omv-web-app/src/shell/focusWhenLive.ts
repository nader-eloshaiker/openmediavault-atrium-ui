// SPDX-License-Identifier: GPL-3.0-or-later
// An arrival focus that outlasts the loading screen (slice 16). While the screen is up the app's root
// is inert (BootScreen), and focus() on anything inside an inert element does nothing. So a page that
// moves focus when it first appears (the password form's own address, a folder opened for SMB) would
// lose it on a fresh load. focusWhenLive focuses at once when it can; otherwise it waits until no
// ancestor is inert, and then focuses only if nothing else has taken focus in the meantime.

/** The nearest inert element at or above `element`, by the attribute the `inert` property reflects. */
const inertAround = (element: HTMLElement): HTMLElement | null =>
  element.closest<HTMLElement>("[inert]");

/** Whether focus is nowhere in particular, so moving it takes nothing from the reader. */
const focusIsFree = (): boolean => {
  const active = document.activeElement;
  return active === null || active === document.body;
};

/**
 * Focus `element` now, or once nothing above it is inert. Returns a cleanup that cancels a wait; call
 * it when the component that asked goes, so a page that is no longer there never takes focus.
 */
export function focusWhenLive(
  element: HTMLElement,
  options?: FocusOptions,
): () => void {
  const blocked = inertAround(element);
  if (blocked === null) {
    element.focus(options);
    return () => undefined;
  }
  let stop: () => void = () => undefined;
  const observer = new MutationObserver(() => {
    if (blocked.hasAttribute("inert")) {
      return;
    }
    observer.disconnect();
    if (element.isConnected && focusIsFree()) {
      // Another ancestor may still be inert: wait for that one in turn.
      stop = focusWhenLive(element, options);
    }
  });
  observer.observe(blocked, { attributes: true, attributeFilter: ["inert"] });
  stop = () => observer.disconnect();
  return () => stop();
}
