// Server-rendered pages for universalis.music. The site carries no personal names; the
// privacy notice names the data controller because the GDPR requires it.
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const mark = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true">${[
  ['#e0381f', 27], ['#e85a1c', 25], ['#e7c22b', 23], ['#0da3ff', 21], ['#6d1a6e', 19],
  ['#1354c0', 17], ['#0b4d8c', 15], ['#0da3ff', 13], ['#06506e', 11],
].map(([colour, r]) => `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${colour}" stroke-width="1.1"/>`).join('')}<circle cx="32" cy="32" r="5.5" fill="#ff0d1f"/></svg>`;

export function layout({ title, description, body, user, page = '', styles = [], scripts = [] }) {
  const fullTitle = title ? `${title} · Universalis` : 'Universalis · Music you can see';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description || 'Universalis turns the music around you into live particle art, alongside great paintings and prints. In your browser, and coming to iPhone, iPad, Mac, Apple TV and Apple Vision Pro.')}">
<meta property="og:title" content="${escape(fullTitle)}">
<meta property="og:description" content="${escape(description || 'Music you can see: live particle art that moves with the music around you.')}">
<meta property="og:image" content="/assets/icon-1024.png">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="stylesheet" href="/assets/site.css">
${styles.map(href => `<link rel="stylesheet" href="${escape(href)}">`).join('')}
<script defer src="/assets/site.js"></script>
${scripts.map(src => `<script defer src="${escape(src)}"></script>`).join('')}
</head>
<body class="page-${escape(page)}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <a class="brand" href="/">${mark}<span>Universalis</span></a>
  <nav aria-label="Site">
    <a href="/#features">Features</a>
    <a href="/#platforms">Platforms</a>
    <a href="/#galleries">Galleries</a>
    ${user
      ? `<a href="/account">Account</a><a class="pill" href="/play/">Play</a>`
      : `<a href="/signin">Sign in</a><a class="pill" href="/signup">Sign up free</a>`}
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <a class="brand" href="/">${mark}<span>Universalis</span></a>
  <nav aria-label="Footer">
    <a href="/support">Support</a>
    <a href="/privacy">Privacy</a>
    <a href="mailto:hello@universalis.music">hello@universalis.music</a>
  </nav>
  <p>Artwork images from the Art Institute of Chicago (CC0) and Wikimedia Commons (public domain and Creative Commons), credited with each work.</p>
</footer>
</body>
</html>`;
}

export function home({ user, appleEnabled }) {
  const cta = user
    ? '<a class="button primary" href="/play/">Open the player</a>'
    : '<a class="button primary" href="/signup">Sign up free</a><a class="button" href="#how">See how it works</a>';
  return `
<section class="hero">
  <canvas class="hero-field" aria-hidden="true"></canvas>
  <div class="hero-copy">
    <p class="eyebrow">Musica Universalis</p>
    <h1>Music you can see.</h1>
    <p class="lede">A music player that stays with your visitors from page to page, and opens into a room of living particles, galaxies, the human figure and great art, all moving with the music.</p>
    <div class="actions">${cta}</div>
    <p class="small">For websites and galleries, for performers, and for anyone listening.</p>
  </div>
</section>

<section id="how" class="band">
  <h2>Three ways in</h2>
  <ol class="steps">
    <li><span>1</span><h3>On your website</h3><p>Add one line to your site. Visitors get the Musica Universalis player, one queue drawn from SoundCloud, Apple Music, Bandcamp and your own recordings, and music that keeps playing as they move between your pages. Your collection becomes the listening room’s art. <a href="/galleries/">See it on seven gallery sites</a>.</p></li>
    <li><span>2</span><h3>On stage</h3><p>Producers, bands and DJs plug in a mixer or play a mix, and the room follows every beat. Cue the five phases from the keyboard or a MIDI controller, and send the visuals to a projector from a second window. <a href="/perform/">Open performer mode</a>.</p></li>
    <li><span>3</span><h3>At home</h3><p>Play music from any app or speaker and let Universalis listen, or open your own files. Go full screen, or show it on your TV with AirPlay. <a href="/play/">Open the player</a>.</p></li>
  </ol>
</section>

<section id="features" class="band">
  <h2>What you’ll see</h2>
  <div class="cards">
    <article><h3>A journey in five worlds</h3><p>Cassiopeia moves from a field of stars to a living universe, a galaxy figure, the Vitruvian body and a world of images. You travel at your own pace.</p></article>
    <article><h3>Great art, set to your music</h3><p>Public-domain paintings and prints from the Art Institute of Chicago become particles that breathe with the music: Impressionism, Japanese prints, landscapes and more.</p></article>
    <article><h3>You, in particles</h3><p>Point the camera at yourself, a performer or a room. The picture turns into live particles you can colour with the IISA palettes.</p></article>
    <article><h3>Your own music</h3><p>Open audio files you own and Universalis plays them, reading every beat straight from the file.</p></article>
    <article><h3>Made for performance</h3><p>Separate strength settings for the microphone and your files, so a voice can be subtle and a DJ set can take over the room.</p></article>
    <article><h3>Landscapes and architecture</h3><p>A year of seasons, a moonlit coast and the geodesic dome of Expo ’67, each with its own way of moving.</p></article>
  </div>
</section>

<section id="platforms" class="band">
  <h2>Everywhere you listen</h2>
  <p class="intro">One account works everywhere. Sign up once and use the same account on every device.</p>
  <ul class="platforms">
    <li><h3>Browser</h3><p class="status now">Available now</p><p>Chrome, Safari, Edge and Firefox on a computer, tablet or phone.</p></li>
    <li><h3>iPhone and iPad</h3><p class="status">Coming soon</p><p>Listen, the camera, your music and AirPlay to a TV.</p></li>
    <li><h3>Mac</h3><p class="status">On the way</p><p>For studios, galleries and the big monitor.</p></li>
    <li><h3>Apple TV</h3><p class="status">On the way</p><p>Show it today with AirPlay from iPhone or iPad. A native app is in the works.</p></li>
    <li><h3>Apple Vision Pro</h3><p class="status">On the way</p><p>Particles all around you.</p></li>
  </ul>
</section>

<section id="plans" class="band">
  <h2>Plans</h2>
  <div class="plans">
    <article><h3>Free</h3><p>Everything in Universalis, supported by a few family-friendly ads. No gambling or betting ads, ever.</p><p class="small">Free and ad-free during early access.</p></article>
    <article><h3>Premium</h3><p>No ads, just music and art. Prices are announced at launch.</p></article>
  </div>
</section>

<section id="galleries" class="band">
  <h2>For galleries and museums</h2>
  <p class="intro">Keep your website and add a listening room to it. Musica Universalis plays your music programme across every page of your site, and turns your collection into the art and colour of its particle worlds.</p>
  <p><a class="button primary" href="/galleries/">See seven gallery styles</a> <a class="button" href="/manage">Make your gallery</a> <a class="button" href="mailto:hello@universalis.music?subject=Universalis%20for%20galleries">Talk to us</a></p>
</section>

<section class="band closing">
  <h2>Hear it. See it.</h2>
  <div class="actions">${cta}</div>
</section>`;
}

export function authPage({ mode, next, error, appleEnabled, email = '' }) {
  const signup = mode === 'signup';
  return `
<section class="auth">
  <h1>${signup ? 'Create your account' : 'Sign in'}</h1>
  <p class="lede">${signup ? 'Free. One account for the browser and every Universalis app.' : 'Welcome back.'}</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${appleEnabled ? `<form method="post" action="/auth/apple/start">
    <input type="hidden" name="next" value="${escape(next)}">
    <button class="button apple" type="submit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9a4.8 4.8 0 0 0-4 2.5c-1.8 3-.5 7.5 1.2 10 .8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.7-4.1zM14 5.2A4.3 4.3 0 0 0 15 2a4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3.1A3.6 3.6 0 0 0 14 5.2z"/></svg>${signup ? 'Sign up with Apple' : 'Sign in with Apple'}</button>
  </form>
  <p class="or"><span>or</span></p>` : ''}
  <form method="post" action="/auth/email" class="stack">
    <input type="hidden" name="next" value="${escape(next)}">
    <label>Email address <input type="email" name="email" required autocomplete="email" inputmode="email" value="${escape(email)}"></label>
    ${signup ? '<label class="check"><input type="checkbox" name="news" value="1"> Send me occasional news about Universalis</label>' : ''}
    <button class="button primary" type="submit">Email me a link</button>
  </form>
  <p class="small">${signup
    ? 'We’ll email you a link to finish signing up. No password needed. By creating an account you accept how we handle your data, as set out in our <a href="/privacy">privacy notice</a>.'
    : 'We’ll email you a one-time link. No account yet? <a href="/signup">Sign up free</a>.'}</p>
</section>`;
}

export function checkEmail(email) {
  return `<section class="auth"><h1>Check your email</h1>
  <p class="lede">We sent a sign-in link to <strong>${escape(email)}</strong>. It works once and expires in 15 minutes.</p>
  <p class="small">Nothing there? Check your spam folder, or <a href="/signin">try again</a>.</p></section>`;
}

export function confirmEmail(tokenValue) {
  return `<section class="auth"><h1>Sign in to Universalis</h1>
  <form method="post" action="/auth/email/confirm" class="stack">
    <input type="hidden" name="token" value="${escape(tokenValue)}">
    <button class="button primary" type="submit">Continue</button>
  </form></section>`;
}

export function linkExpired() {
  return `<section class="auth"><h1>That link has expired</h1>
  <p class="lede">Sign-in links work once and last 15 minutes.</p>
  <p><a class="button primary" href="/signin">Send a new link</a></p></section>`;
}

export function account({ user }) {
  const methods = [user.email && 'Email', user.apple_sub && 'Apple'].filter(Boolean).join(' and ');
  return `<section class="auth account">
  <h1>Your account</h1>
  <dl>
    <div><dt>Email</dt><dd>${user.email ? escape(user.email) : 'Hidden by Apple'}</dd></div>
    <div><dt>Signs in with</dt><dd>${escape(methods)}</dd></div>
    <div><dt>Plan</dt><dd>Free · early access</dd></div>
  </dl>
  <p><a class="button primary" href="/play/">Open the player</a></p>
  <form method="post" action="/account/news" class="inline">
    <input type="hidden" name="news" value="${user.news ? '0' : '1'}">
    <p>${user.news ? 'You get occasional news about Universalis.' : 'You don’t get news emails.'}
    <button class="link" type="submit">${user.news ? 'Stop news emails' : 'Send me news'}</button></p>
  </form>
  <form method="post" action="/signout"><button class="button" type="submit">Sign out</button></form>
  <details class="danger">
    <summary>Delete account</summary>
    <p>This removes your account and signs you out everywhere. Settings kept in your browser stay there until you clear them.</p>
    <form method="post" action="/account/delete">
      <label class="check"><input type="checkbox" name="confirm" value="yes" required> I understand this can’t be undone</label>
      <button class="button danger" type="submit">Delete my account</button>
    </form>
  </details>
</section>`;
}

export function deleted() {
  return `<section class="auth"><h1>Your account is deleted</h1>
  <p class="lede">Thank you for listening. You’re welcome back any time.</p>
  <p><a class="button" href="/">Home</a></p></section>`;
}

export function support() {
  return `<section class="prose">
<h1>Support</h1>
<p>Write to <a href="mailto:hello@universalis.music">hello@universalis.music</a> and we’ll get back to you.</p>
<h2>Universalis doesn’t react to my music</h2>
<p>Choose <strong>Listen</strong> and allow microphone access. Play the music out loud, near your device: through speakers, not headphones. If the movement is too slight or too strong, change <strong>Listen strength</strong> in Settings.</p>
<h2>Can I connect Spotify or Apple Music?</h2>
<p>You don’t need to. Play music in any app as usual, and Universalis follows it through the microphone. It never signs in to or reads your streaming accounts.</p>
<h2>How do I show it on my TV?</h2>
<p>In a browser, use full screen and your computer’s screen sharing or AirPlay. On iPhone and iPad, open Control Centre and choose Screen Mirroring. The visuals fill the TV and the phone becomes the remote.</p>
<h2>The camera doesn’t start</h2>
<p>Allow camera access for universalis.music in your browser’s site settings, and close any other app that’s using the camera.</p>
<h2>How do I delete my account?</h2>
<p>Go to <a href="/account">your account</a> and choose <strong>Delete account</strong>.</p>
</section>`;
}

export function privacy({ controller }) {
  return `<section class="prose">
<h1>Privacy notice</h1>
<p class="small">Last updated 4 December 2026</p>
<p>This notice explains what Universalis (universalis.music and the Universalis apps) collects, why, and the choices you have.</p>
<h2>Who is responsible</h2>
<p>The data controller is ${escape(controller)}. Contact <a href="mailto:privacy@universalis.music">privacy@universalis.music</a> about anything in this notice.</p>
<h2>What we collect</h2>
<ul>
<li><strong>Account details:</strong> your email address, or the identifier Apple gives us if you sign in with Apple (Apple may give us a private relay address instead of your email). We also keep when the account was created and last used, and whether you want news emails.</li>
<li><strong>Sign-in records:</strong> a session cookie that keeps you signed in, and one-time sign-in links. Links expire after 15 minutes and sessions after 30 days.</li>
<li><strong>Server logs:</strong> technical records of requests, such as IP addresses, kept briefly by our host for security and to fix problems.</li>
</ul>
<h2>What stays on your device</h2>
<p>Sound from your microphone, the music files you open and camera images are analysed in your browser or app. They are never recorded, stored on our servers or sent to us. Your settings and gallery choice are stored in your browser.</p>
<h2>Why we use it</h2>
<ul>
<li>To create and run your account and sign you in (performing our contract with you).</li>
<li>To keep the service secure and working (our legitimate interests).</li>
<li>To send news emails, only if you ask for them (your consent, which you can withdraw in your account at any time).</li>
</ul>
<h2>Who helps us</h2>
<ul>
<li><strong>Railway</strong> hosts the website and the account database.</li>
<li><strong>Resend</strong> delivers sign-in emails.</li>
<li><strong>Apple</strong> handles Sign in with Apple when you choose it.</li>
<li><strong>The Art Institute of Chicago</strong> serves the artwork images. Your browser loads them directly from the museum, which sees your IP address, as any website would.</li>
</ul>
<p>Some of these providers process data outside the European Economic Area. Where they do, they rely on the safeguards the GDPR requires, such as the EU Standard Contractual Clauses or the EU–US Data Privacy Framework.</p>
<h2>Cookies</h2>
<p>We use one essential cookie to keep you signed in, and a short-lived one while you sign in with Apple. There are no advertising or analytics cookies. If we introduce advertising in the free plan, we will update this notice and ask for your consent first where the law requires it.</p>
<h2>How long we keep it</h2>
<p>We keep your account until you delete it. Deleting your account removes it, and all your sessions, straight away.</p>
<h2>Your rights</h2>
<p>You can ask to see, correct, export or delete your data, object to how we use it, or restrict it. Write to <a href="mailto:privacy@universalis.music">privacy@universalis.music</a>. You can also complain to the Data Protection Commission in Ireland (dataprotection.ie) or your local data protection authority.</p>
<h2>Children</h2>
<p>Universalis is for everyone, but accounts are for people aged 16 and over, or younger with a parent’s or guardian’s permission.</p>
</section>`;
}

export function notFound() {
  return `<section class="auth"><h1>Page not found</h1><p><a class="button" href="/">Home</a></p></section>`;
}
