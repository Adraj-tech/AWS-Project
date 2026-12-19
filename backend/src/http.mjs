export const reply = (statusCode, data) => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(data),
});

// JSON body ko object banata hai. Kharab JSON par null deta hai.
export function parse(event) {
  try {
    return JSON.parse(event.body || '{}');
  } catch {
    return null;
  }
}

export const validId = (id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);

// Cognito JWT authorizer ke baad user ki id (sub). Login nahi hai to null.
export const userOf = (event) => event.requestContext?.authorizer?.jwt?.claims?.sub ?? null;