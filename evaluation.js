// Anonymous camp + website evaluation. Questions come from program.js (EVAL_RATINGS, EVAL_TEXTS).
const $ = (id) => document.getElementById(id);
const SENT_KEY = 'bgyf2026_eval_sent';
const closed = new Date() >= new Date(EVAL_CLOSES);

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

// ---------- build the questions ----------
let group = '';
EVAL_RATINGS.forEach((q) => {
    if (q.group !== group) {
        group = q.group;
        $('ratings').append(el('h2', 'ev-group', group));
    }
    const fs = el('fieldset', 'ev-q');
    const lg = el('legend', '', q.label);
    if (q.required) lg.append(el('span', 'req', ' *'));
    const stars = el('div', 'ev-stars');
    for (let n = 1; n <= 5; n++) {
        const lab = el('label');
        const inp = el('input');
        inp.type = 'radio';
        inp.name = 'r_' + q.key;
        inp.value = String(n);
        if (q.required) inp.required = true;
        lab.append(inp, el('span', '', String(n)));
        lab.title = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'][n - 1];
        stars.append(lab);
    }
    fs.append(lg, stars);
    $('ratings').append(fs);
});
EVAL_TEXTS.forEach((q) => {
    const lab = el('label', 'field');
    const span = el('span', '', q.label + ' ');
    span.append(el('small', '', '(optional)'));
    const ta = el('textarea');
    ta.name = 't_' + q.key;
    ta.rows = 3;
    ta.maxLength = 800;
    lab.append(span, ta);
    $('texts').append(lab);
});

// ---------- states ----------
function show(which) {
    $('ev-form').hidden = which !== 'form';
    $('done').hidden = which !== 'done';
    $('closed').hidden = which !== 'closed';
}
let sentBefore = false;
try { sentBefore = localStorage.getItem(SENT_KEY) === '1'; } catch (e) {}
if (closed) show('closed');
else if (sentBefore) {
    show('done');
    $('done').querySelector('p').textContent = 'You already sent an evaluation from this phone. Thank you!';
} else show('form');

// ---------- send ----------
$('ev-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const alertBox = $('ev-alert');
    alertBox.hidden = true;
    const ratings = {};
    EVAL_RATINGS.forEach((q) => {
        const c = f.querySelector(`input[name="r_${q.key}"]:checked`);
        if (c) ratings[q.key] = Number(c.value);
    });
    if (!ratings.overall) {
        alertBox.textContent = 'Please rate "The camp overall" (1 to 5).';
        alertBox.hidden = false;
        f.querySelector('input[name="r_overall"]').focus();
        return;
    }
    const texts = {};
    EVAL_TEXTS.forEach((q) => { texts[q.key] = f.querySelector(`[name="t_${q.key}"]`).value.trim(); });
    const again = (f.querySelector('input[name="again"]:checked') || {}).value || '';
    const btn = $('ev-submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
        const res = await fetch(SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'evaluate', ratings, texts, again, role: $('ev-role').value, website: f.website.value }),
        });
        const out = await res.json();
        if (out.closed) { show('closed'); return; }
        if (!out.ok) throw new Error(out.error || 'failed');
        try { localStorage.setItem(SENT_KEY, '1'); } catch (e) {}
        show('done');
        window.scrollTo({ top: 0 });
    } catch (err) {
        alertBox.textContent = err.message && err.message !== 'failed' ? err.message : 'Could not send. Check your internet connection and try again.';
        alertBox.hidden = false;
    } finally {
        btn.disabled = false;
        btn.textContent = 'Send evaluation';
    }
});
