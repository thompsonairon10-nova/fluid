// Screen and reply guard for the Mac Powers body.
// Hides card numbers, one-time codes, and named secrets before
// text is shown. Behavior credited to OpenUltron by
// codeWithNitish01, Apache-2.0. No OpenUltron source is copied.

const CARD = /\b(?:\d[ -]*?){13,19}\b/g;
const CODE_WORD = /\b(otp|one[- ]time|verification code|security code|passcode|pin)\b/i;
const CODE_DIGITS = /\b\d{4,8}\b/g;
const NAMED_SECRET = /(password|passphrase|credential|authorization|api[_ -]?key|access[_ -]?key|secret|token|private[_ -]?key)\s*[:=]\s*\S+/gi;

export function scrubScreen(text) {
  let out = String(text ?? '');
  out = out.replace(CARD, (match) => {
    const digits = match.replace(/\D/g, '');
    return digits.length >= 13 && digits.length <= 19 ? '[card hidden]' : match;
  });
  if (CODE_WORD.test(out)) out = out.replace(CODE_DIGITS, '[code hidden]');
  out = out.replace(NAMED_SECRET, (match) => match.replace(/[:=]\s*\S+$/, ': [hidden]'));
  return out;
}

export function safeScreenText(value, max = 4000) {
  const cleaned = String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  if (/(password|passphrase|credential|authorization|api[_ -]?key|access[_ -]?key|secret|token|private[_ -]?key)\s*[:=]|-----BEGIN .*PRIVATE KEY-----/i.test(cleaned)) {
    return '[sensitive content withheld]';
  }
  return scrubScreen(cleaned).slice(0, max);
}
