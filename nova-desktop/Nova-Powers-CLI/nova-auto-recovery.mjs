// Bounded automatic workaround policy for recoverable desktop task walls.
// This module is behavior-only: it does not alter the renderer or connection
// systems, and it never bypasses approval, permission, credential, or cancel
// gates.

const HOLD_RE = /needsApproval|needs approval|approval required|permission denied|owner approval|credential|sign in|protected path|read.only|cancelled|canceled/i;

export function shouldAttemptAutomaticWorkaround({ attempts = 0, recoveryAction = '', input = '', reply = '', canHandle = false, cancelled = false } = {}) {
  if (cancelled || attempts >= 1 || !canHandle) return false;
  if (!['switch', 'block'].includes(String(recoveryAction))) return false;
  if (HOLD_RE.test(`${input}\n${reply}`)) return false;
  return true;
}

export async function runAutomaticWorkaround({ objective, signal, attempts = 0, recoveryAction, canHandle, runSkillFactory, onStep } = {}) {
  if (!shouldAttemptAutomaticWorkaround({ attempts, recoveryAction, input: objective, canHandle, cancelled: signal?.aborted })) {
    return { attempted: false, ok: false, reason: 'not-eligible' };
  }
  const announce = {
    type: 'automatic-workaround', status: 'running', confirmed: true,
    doing: 'Finding or creating a verified local skill workaround.',
    why: 'The current route hit a recoverable wall and another permitted method is available.',
    next: 'Execute the verified skill and resume the original task.',
  };
  try { await onStep?.(announce); } catch {}
  try {
    const result = await runSkillFactory({ objective, execute: true }, { signal });
    const ok = result?.ok === true && result?.evidence?.ok !== false;
    try {
      await onStep?.({
        type: 'automatic-workaround', status: ok ? 'completed' : 'failed', confirmed: true,
        doing: ok ? 'Verified skill workaround completed.' : 'Verified skill workaround did not complete.',
        why: ok ? 'The alternate skill route returned execution evidence.' : 'The skill route returned no successful execution evidence.',
        result: ok ? 'success' : String(result?.error || result?.state || 'failed').slice(0, 300),
        next: ok ? 'Resume the original task from the preserved state.' : 'Keep the original blocker and report the exact failed route.',
      });
    } catch {}
    return { attempted: true, ok, result };
  } catch (error) {
    const message = String(error?.message || error).slice(0, 300);
    try { await onStep?.({ type: 'automatic-workaround', status: 'failed', confirmed: true, doing: 'Skill workaround failed.', why: message, error: message, next: 'Keep the original blocker.' }); } catch {}
    return { attempted: true, ok: false, error: message };
  }
}
