/* ------------------------------------------------------------------
   Propelyo — application flow
   1. Four qualifying questions
   2. Name, email, mobile, Instagram (sent to Formspree)
   3. Qualified  -> Calendly booking calendar (prefilled)
      Not a fit  -> "not yet" screen
------------------------------------------------------------------- */

// ====== SETTINGS: change these ======
const CALENDLY_URL = 'https://calendly.com/harmanmzar/30min'; // your Calendly event link
const INSTAGRAM_URL = 'https://instagram.com/propelyo.group';        // your Propelyo Instagram
const FORMSPREE_ID = 'xwlbbpjl';  // e.g. 'xyzabcd' from formspree.io/f/xyzabcd — leads are emailed to you and kept in Formspree
// =====================================

// ok:false = not a fit for a call. Edit the wording or thresholds here.
const QUESTIONS = [
  { id: 'offer', q: 'What do you sell in the property space?', o: [
    ['Mentorship, coaching or education', true],
    ['Deal sourcing or packaging', true],
    ['A service: lettings, management, refurb', true],
    ["I haven't launched an offer yet", false]] },
  { id: 'revenue', q: 'Roughly what does it bring in each month?', o: [
    ['Under £5k', false],
    ['£5k – £20k', true],
    ['£20k – £50k', true],
    ['£50k+', true]] },
  { id: 'source', q: 'Where do most of your clients come from today?', o: [
    ['Referrals and word of mouth', true],
    ['Organic content', true],
    ['Paid ads', true],
    ['A mix of everything', true]] },
  { id: 'timing', q: 'If the plan makes sense, when could you start?', o: [
    ['Within the next 30 days', true],
    ['In one to three months', true],
    ["I'm just exploring for now", false]] }
];

const app = document.getElementById('app');
const S = { step: 0, answers: {}, bad: {}, name: '', email: '', phone: '', ig: '' };
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qualified = () => !Object.values(S.bad).some(Boolean);
const first = () => S.name.trim().split(' ')[0] || 'there';

function header(label, back) {
  const pct = Math.min(S.step, 5) / 5 * 100;
  return `<div class="app-top"><span>${label}</span>${back ? '<button type="button" class="link" data-back>← Back</button>' : ''}</div>
  <div class="bar"><div style="width:${pct}%"></div></div>`;
}

function render() {
  if (S.step < 4) {
    const q = QUESTIONS[S.step];
    app.innerHTML = header(`Question ${S.step + 1} of 4`, S.step > 0) +
      `<p class="q">${q.q}</p><div class="opts">` +
      q.o.map(([l], i) => `<button type="button" class="opt${S.answers[q.id] === l ? ' on' : ''}" data-opt="${i}">${esc(l)}<span aria-hidden="true">→</span></button>`).join('') +
      '</div>';
    app.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
      const [l, ok] = q.o[+b.dataset.opt];
      S.answers[q.id] = l; S.bad[q.id] = !ok; S.step++; render();
    });
  } else if (S.step === 4) {
    app.innerHTML = header('Your details', true) + `
      <p class="q" style="margin-bottom:8px">Where should I send the invite?</p>
      <p class="sub">Used for your booking only.</p>
      <form class="fields" novalidate>
        <label>Full name<input name="name" autocomplete="name" placeholder="Jane Smith" value="${esc(S.name)}"></label>
        <label>Instagram handle<input name="ig" placeholder="@yourbusiness" value="${esc(S.ig)}"></label>
        <label>Email<input name="email" type="email" autocomplete="email" placeholder="jane@company.co.uk" value="${esc(S.email)}"></label>
        <label>Mobile<input name="phone" type="tel" autocomplete="tel" placeholder="07700 900000" value="${esc(S.phone)}"></label>
        <p class="err" hidden></p>
        <button class="btn-light" type="submit">Continue →</button>
      </form>`;
    const f = app.querySelector('form');
    f.onsubmit = async (e) => {
      e.preventDefault();
      ['name', 'email', 'phone', 'ig'].forEach((k) => S[k] = f[k].value.trim());
      const err = f.querySelector('.err');
      if (!S.name || !/^\S+@\S+\.\S+$/.test(S.email) || S.phone.replace(/\D/g, '').length < 10) {
        err.textContent = 'Please add your name, a valid email and your mobile number.'; err.hidden = false; return;
      }
      f.querySelector('button[type=submit]').disabled = true;
      await saveLead();
      S.step = 5; render();
    };
  } else if (qualified()) {
    app.innerHTML = header('Book your call', false) + `
      <p class="q" style="margin-bottom:8px">Good news, ${esc(first())}. Pick a time.</p>
      <p class="sub">A 30-minute call. Your details are filled in already.</p>
      <div id="cal" class="cal"></div>`;
    loadCalendly();
  } else {
    app.innerHTML = header('Result', false) + `
      <div class="end">
        <p class="big">Thanks, ${esc(first())}. It's a bit early for a call.</p>
        <p class="sub" style="max-width:440px">One-to-one works best once your offer has paying clients and you're ready to move. Until then, I post breakdowns of offer economics, funnels and AI systems every week. Start there, and apply again when the timing's right.</p>
        <a class="btn-ghost" href="${INSTAGRAM_URL}" target="_blank" rel="noopener">Follow on Instagram ↗</a>
      </div>`;
  }
  const back = app.querySelector('[data-back]');
  if (back) back.onclick = () => { S.step--; render(); };
}

// Saves every applicant (fit or not) to Formspree -> emailed to you + listed in your Formspree dashboard
async function saveLead() {
  if (window.fbq) fbq('track', 'Lead');
  if (!FORMSPREE_ID) return;
  const data = {
    name: S.name, email: S.email, phone: S.phone, instagram: S.ig,
    offer: S.answers.offer || '', revenue: S.answers.revenue || '', source: S.answers.source || '', timing: S.answers.timing || '',
    result: qualified() ? 'Qualified - shown calendar' : 'Not a fit yet',
    _subject: (qualified() ? 'New qualified applicant: ' : 'New applicant (not a fit): ') + S.name
  };
  try {
    await fetch('https://formspree.io/f/' + FORMSPREE_ID, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data)
    });
  } catch (e) { /* never block the visitor */ }
}

function loadCalendly() {
  const box = document.getElementById('cal');
  if (CALENDLY_URL.includes('YOUR-LINK')) {
    box.innerHTML = '<p class="sub" style="padding:24px">Booking calendar goes here: add your Calendly link at the top of app.js.</p>';
    return;
  }
  const init = () => Calendly.initInlineWidget({
    url: CALENDLY_URL + (CALENDLY_URL.includes('?') ? '&' : '?') + 'hide_gdpr_banner=1&background_color=232e29&text_color=f3f4f1&primary_color=7bc596',
    parentElement: box,
    prefill: {
      name: S.name, email: S.email,
      customAnswers: { a1: `Mobile: ${S.phone}\nInstagram: ${S.ig || '-'}\nSells: ${S.answers.offer}\nMonthly revenue: ${S.answers.revenue}\nClients come from: ${S.answers.source}\nCould start: ${S.answers.timing}` }
    }
  });
  if (window.Calendly) return init();
  const s = document.createElement('script');
  s.src = 'https://assets.calendly.com/assets/external/widget.js';
  s.onload = init;
  document.head.appendChild(s);
}

// When Calendly confirms a booking
window.addEventListener('message', (e) => {
  if (e.origin === 'https://calendly.com' && e.data && e.data.event === 'calendly.event_scheduled') {
    if (window.fbq) fbq('track', 'Schedule');
  }
});

render();
