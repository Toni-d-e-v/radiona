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
  /** Set by the client hooks when the action ended in a redirect, never by an action. */
  redirected?: boolean;
}
