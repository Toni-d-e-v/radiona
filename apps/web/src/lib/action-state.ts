/**
 * The result shape every mutating server action returns. Actions must never
 * return `void` — a silent return is indistinguishable from a dead button.
 *
 * - `error`   → always surfaced to the user (toast / inline).
 * - `message` → success text worth announcing. Omit for high-frequency actions
 *               (e.g. reordering) so they stay quiet but still report failures.
 */
export interface ActionState {
  error?: string;
  ok?: boolean;
  message?: string;
  /**
   * Set by `useAction`, never by an action itself. Two consecutive results that
   * are structurally identical (`{ ok: true }` twice) make `useActionState` bail
   * out of the re-render, which leaves `pending` stuck true and the button dead.
   * This counter guarantees every result is a distinct value.
   */
  nonce?: number;
}
