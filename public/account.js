// The passkey ceremonies. The server makes the options and checks the answer; the browser only asks the authenticator.
const msg = document.getElementById('msg');
const post = (op, body) => fetch('/account/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then((r) => r.json());

// Say what the device is doing while its own dialog is open, and what did not happen when it is cancelled.
const WAIT = { register: 'Your device is asking to save a new passkey for humanity.zip.', login: 'Your device is asking which passkey to use.' };
const CANCELLED = { register: 'Cancelled. No account was made.', login: 'Cancelled. You are not signed in.' };

async function go(kind) {
  msg.textContent = WAIT[kind];
  try {
    const { options, error } = await post(kind + '-options');
    if (error) throw new Error(error);
    const cred = kind === 'register'
      ? await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options) })
      : await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options) });
    const r = await post(kind + '-verify', cred.toJSON());
    if (!r.ok) throw new Error(r.error);
    location.reload();
  } catch (err) {
    msg.textContent = err && err.name === 'NotAllowedError' ? CANCELLED[kind] : (err && err.message) || 'That did not work. Try again.';
  }
}

// This device already made or used an account: say so before a second one is made, and offer the way past it.
function known() {
  msg.textContent = 'This device already has an account. Sign in instead. ';
  const again = Object.assign(document.createElement('button'), { type: 'button', className: 'act', textContent: 'Make a new one anyway' });
  again.dataset.passkey = 'register'; again.dataset.force = '';
  msg.append(again);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-passkey]');
  if (!b) return;
  if ('known' in b.dataset && !('force' in b.dataset)) return known();
  go(b.dataset.passkey);
});
