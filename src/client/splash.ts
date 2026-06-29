/**
 * Inline splash entrypoint (the 'default' post entrypoint).
 *
 * Lightweight by design - it never imports Phaser. Its only job is to present
 * the ADAPTIDE cover and, on a trusted click, request expanded mode for the
 * 'game' entrypoint. The button disables while the request is in flight,
 * restores on failure, and surfaces a visible error. It never auto-expands and
 * never intercepts feed scrolling.
 */

import { requestExpandedMode } from '@devvit/web/client';

const button = document.getElementById('enter-button');
const errorEl = document.getElementById('enter-error');
const DEFAULT_LABEL = 'ENTER THE ARENA';

function showError(message: string): void {
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
}

function clearError(): void {
  if (errorEl) errorEl.hidden = true;
}

if (button instanceof HTMLButtonElement) {
  button.addEventListener('click', (event) => {
    if (button.disabled) return;
    clearError();
    button.disabled = true;
    button.classList.add('is-pending');
    button.textContent = 'OPENING…';

    try {
      // Trusted click event passed straight through - required by the API.
      requestExpandedMode(event, 'game');
      // On success the expanded view loads; leave the button disabled.
    } catch (err) {
      button.disabled = false;
      button.classList.remove('is-pending');
      button.textContent = DEFAULT_LABEL;
      showError('Could not open the arena. Tap to try again.');
      console.error('[ADAPTIDE] requestExpandedMode failed', err);
    }
  });
}
