// Moves between the full site and /text. Elements marked `data-shared` glide to their
// counterpart on the other page while everything else crossfades (see text-view.css).
const SWITCHING = 'switching-view';
const READY_TIMEOUT = 1000;

let onReady = null;
let skipIntro = false;

// True while the full site mounts at the end of a switch, so its entrance animations don't replay
export const shouldSkipIntro = () => skipIntro;

// Both views call this from a layout effect. BrowserRouter navigates inside React.startTransition,
// so flushSync can't tell us when the new page is in the DOM.
export function viewReady() {
  skipIntro = false;
  onReady?.();
  onReady = null;
}

const isOnScreen = (el) => {
  const { top, bottom } = el.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
};

export function switchView(navigate, to) {
  const root = document.documentElement;
  if (root.classList.contains(SWITCHING)) return;

  const go = () =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, READY_TIMEOUT);
      onReady = () => {
        clearTimeout(timer);
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.querySelector('[data-view-switch]')?.focus({ preventScroll: true });
        resolve();
      };
      skipIntro = true;
      navigate(to);
    });

  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    go();
    return;
  }

  // Anything scrolled away just fades, rather than flying in from off screen
  document.querySelectorAll('[data-shared]').forEach((el) => {
    if (!isOnScreen(el)) el.style.viewTransitionName = 'none';
  });
  root.classList.add(SWITCHING);
  const transition = document.startViewTransition(go);
  transition.ready.catch(() => {}); // skipped, e.g. the tab was hidden; the page still switches
  transition.finished.finally(() => root.classList.remove(SWITCHING));
}
