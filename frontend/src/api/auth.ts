// Amazon Cognito login. SDK ke bina, seedhe Cognito ke HTTPS API se.
// Ye values secret nahi hain (browser mein dikhti hain). Password kabhi store nahi hota.
const CLIENT_ID: string = import.meta.env.VITE_COGNITO_CLIENT_ID ?? '';
const REGION: string = import.meta.env.VITE_COGNITO_REGION ?? '';
export const AUTH_ON = !!CLIENT_ID && !!REGION;

const KEY = 'stationsaathi.auth';
type Tokens = { idToken: string; refreshToken: string };

const MESSAGES: Record<string, string> = {
  NotAuthorizedException: 'Wrong email or password.',
  UserNotFoundException: 'Wrong email or password.',
  UserNotConfirmedException: 'Please confirm your email first.',
  UsernameExistsException: 'This email is already registered. Sign in instead.',
  CodeMismatchException: 'That code is wrong. Check the email and try again.',
  ExpiredCodeException: 'That code has expired. Sign up again to get a new one.',
  LimitExceededException: 'Too many tries. Wait a few minutes.',
};

async function call<T>(target: string, body: object): Promise<T> {
  const res = await fetch(`https://cognito-idp.${REGION}.amazonaws.com/`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-amz-json-1.1',
      'x-amz-target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const type = String(data?.__type ?? '').split('#').pop() ?? '';
    throw new Error(MESSAGES[type] ?? data?.message ?? `Login failed (${res.status})`);
  }
  return data as T;
}

const read = (): Tokens | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
};
const jwt = (t: string): { exp?: number; email?: string } => {
  try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return {}; }
};

export const isSignedIn = () => !!read();
export const signedInEmail = () => jwt(read()?.idToken ?? '').email ?? '';
export const signOut = () => localStorage.removeItem(KEY);

export async function signUp(email: string, password: string) {
  await call('SignUp', {
    ClientId: CLIENT_ID,
    Username: email,
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email }],
  });
}

export async function confirmSignUp(email: string, code: string) {
  await call('ConfirmSignUp', { ClientId: CLIENT_ID, Username: email, ConfirmationCode: code.trim() });
}

type AuthResult = { AuthenticationResult?: { IdToken: string; RefreshToken?: string } };

export async function signIn(email: string, password: string) {
  const r = await call<AuthResult>('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: CLIENT_ID,
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  const a = r.AuthenticationResult;
  if (!a?.IdToken || !a.RefreshToken) throw new Error('Login did not finish. Try again.');
  localStorage.setItem(KEY, JSON.stringify({ idToken: a.IdToken, refreshToken: a.RefreshToken }));
}

// Backend ko ID token chahiye (JWT authorizer). Expire hone wala ho to refresh karta hai.
export async function getIdToken(): Promise<string | null> {
  const t = read();
  if (!t) return null;
  const exp = jwt(t.idToken).exp ?? 0;
  if (exp - Date.now() / 1000 > 60) return t.idToken;
  try {
    const r = await call<AuthResult>('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: CLIENT_ID,
      AuthParameters: { REFRESH_TOKEN: t.refreshToken },
    });
    const id = r.AuthenticationResult?.IdToken;
    if (!id) throw new Error('no token');
    localStorage.setItem(KEY, JSON.stringify({ ...t, idToken: id }));
    return id;
  } catch {
    signOut();
    return null;
  }
}