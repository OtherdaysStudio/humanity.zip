// The passkey ceremonies. The server makes the options and checks the answer; the browser only asks the authenticator.
const msg = document.getElementById('msg');
const post = (op, body) => fetch('/account/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then((r) => r.json());

async function go(kind) {
  msg.textContent = '';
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
    msg.textContent = err && err.name === 'NotAllowedError' ? 'The passkey was cancelled.' : (err && err.message) || 'That did not work. Try again.';
  }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-passkey]');
  if (b) go(b.dataset.passkey);
});
