// Sign-in emails through Resend's HTTP API. Without RESEND_API_KEY (local development)
// the link is printed to the console instead.
export function createMailer({ apiKey, from, fetchImpl = fetch, log = console.log }) {
  return async function sendSignInLink(to, link) {
    const text = `Here is your link to sign in to Universalis:\n\n${link}\n\n` +
      'It works once and expires in 15 minutes. If you didn’t ask for it, you can ignore this email.';
    const html = `<p>Here is your link to sign in to Universalis.</p>
<p><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#0da3ff;color:#000;text-decoration:none;font-weight:600">Sign in to Universalis</a></p>
<p style="color:#666;font-size:13px">It works once and expires in 15 minutes. If you didn’t ask for it, you can ignore this email.</p>`;
    if (!apiKey) {
      log(`[mail] Sign-in link for ${to}: ${link}`);
      return;
    }
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: 'Your Universalis sign-in link', text, html }),
    });
    if (!response.ok) throw Error(`Mail provider answered ${response.status}`);
  };
}
