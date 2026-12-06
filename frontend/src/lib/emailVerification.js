const STORAGE_KEY = 'email_verification_session';

export function saveEmailVerificationSession(data) {
  if (!data?.verificationToken) return null;
  const session = {
    verificationToken: data.verificationToken,
    maskedEmail: data.maskedEmail || '',
    codeExpiresAt: data.codeExpiresAt || null,
    retryAfter: Math.max(0, Number(data.retryAfter) || 0),
    emailSent: data.emailSent !== false,
    emailError: data.emailError || '',
    savedAt: Date.now(),
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function loadEmailVerificationSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (!session?.verificationToken) return null;
    return session;
  } catch {
    return null;
  }
}

export function clearEmailVerificationSession() {
  sessionStorage.removeItem(STORAGE_KEY);
}
