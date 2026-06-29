/**
 * Visible failure reporting for the expanded game view.
 *
 * Rather than leave a blank black canvas, any unrecoverable problem (missing
 * container, Phaser init failure, scene startup failure) surfaces a readable
 * message in the #game-error element defined in game.html. No tokens or
 * secrets are ever included in these messages.
 */

export function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

export function reportFatal(message: string): void {
  const errorEl = document.getElementById('game-error');
  const messageEl = document.getElementById('game-error-message');
  if (messageEl) messageEl.textContent = message;
  if (errorEl) errorEl.style.display = 'flex';

  const container = document.getElementById('game-container');
  if (container) container.style.visibility = 'hidden';

  console.error('[ADAPTIDE]', message);
}
