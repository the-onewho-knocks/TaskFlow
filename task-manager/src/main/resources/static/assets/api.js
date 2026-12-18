const apiOrigin = document.querySelector('meta[name="daymark-api-origin"]').content;

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json, text/plain' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(apiOrigin + path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new Error(apiOrigin
      ? 'Couldn’t reach Daymark. The free server may be waking up. Try again in a minute.'
      : 'Couldn’t reach Daymark. Check that the server is running and try again.');
  }
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json() : null;
  if (!response.ok) {
    const message = payload?.errors?.join(' · ') || payload?.message;
    const error = new Error(message || (response.status === 503
      ? 'Daymark’s session service is unavailable. Try again shortly.'
      : 'Something went wrong. Try again.'));
    error.status = response.status;
    throw error;
  }
  return payload;
}
