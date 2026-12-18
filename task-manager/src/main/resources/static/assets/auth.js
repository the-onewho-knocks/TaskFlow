import { apiRequest } from './api.js';
import { sessionKey, writeStorage } from './storage.js';

const form = document.querySelector('.auth-form');
const submit = form.querySelector('[type="submit"]');
const errorLabel = form.querySelector('.auth-error');
const password = form.elements.password;
const passwordToggle = form.querySelector('.password-toggle');
const returningToPractice = new URLSearchParams(location.search).get('next') === 'practice';
const workspace = returningToPractice ? './#practice' : './';

const guestLink = document.querySelector('[data-guest-link]');
guestLink.href = new URL(workspace, location.href);
guestLink.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  location.assign(workspace);
});
if (returningToPractice) {
  const switchLink = document.querySelector('[data-auth-switch]');
  const destination = new URL(switchLink.href);
  destination.searchParams.set('next', 'practice');
  switchLink.href = destination;
}

passwordToggle.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  passwordToggle.textContent = visible ? 'Hide' : 'Show';
  passwordToggle.setAttribute('aria-pressed', String(visible));
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const values = Object.fromEntries(new FormData(form));
  values.username = values.username.trim();
  const registering = form.dataset.endpoint === 'register';
  const label = submit.firstChild;
  const originalLabel = label.textContent;
  errorLabel.textContent = '';
  if (!values.username || (registering && values.username.length < 3)) {
    errorLabel.textContent = registering ? 'Use at least 3 characters for your username.' : 'Enter your username.';
    form.elements.username.focus();
    return;
  }

  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  label.textContent = registering ? 'Creating account…' : 'Signing in…';
  let redirecting = false;
  try {
    const data = await apiRequest('/api/auth/' + form.dataset.endpoint, { method: 'POST', body: values });
    if (!data?.token || !data.username) throw new Error('Daymark returned an invalid sign-in response. Try again.');
    if (!writeStorage(sessionStorage, sessionKey, data)) {
      throw new Error('This browser couldn’t save your session. Enable session storage and try again.');
    }
    password.value = '';
    location.replace(workspace);
    redirecting = true;
  } catch (error) {
    errorLabel.textContent = error.message;
  } finally {
    if (!redirecting) {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
      label.textContent = originalLabel;
    }
  }
});
