// Team standings page: admins type each team's points; a bar graph shows them.
// Scores are saved in Apps Script (Script Properties), so every admin sees the same numbers.

const TEAMS = [
    { name: 'Red', bg: '#c62828', fg: '#fffaf0' },
    { name: 'Blue', bg: '#1565c0', fg: '#fffaf0' },
    { name: 'Yellow', bg: '#f6c624', fg: '#1c1c1c' },
    { name: 'Green', bg: '#2e7d32', fg: '#fffaf0' },
];
const PW_KEY = 'bgyf2026_admin_pw';   // same key as admin.html, so one login covers both pages
const $ = (id) => document.getElementById(id);
let password = '';
let saved = null;     // { scores, updated_at } as last loaded or saved
let draft = {};       // what is typed in the boxes now

async function api(payload) {
    const res = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ action: 'admin', password }, payload)),
    });
    return res.json();
}
function savePw(v) { try { if (v) sessionStorage.setItem(PW_KEY, v); else sessionStorage.removeItem(PW_KEY); } catch (e) {} }
function loadPw() { try { return sessionStorage.getItem(PW_KEY) || ''; } catch (e) { return ''; } }
function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}
function fmtWhen(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
const ordinal = (n) => n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th');
const isDirty = () => saved && TEAMS.some((t) => draft[t.name] !== saved.scores[t.name]);

// ---------- login ----------
$('login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    $('login-alert').hidden = true;
    password = $('pw').value;
    if (password) await load($('login-btn'));
});
$('logout').addEventListener('click', () => {
    password = '';
    savePw('');
    $('dash').hidden = true;
    $('login').hidden = false;
    $('pw').value = '';
});

async function load(btn) {
    const label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    try {
        const out = await api({ op: 'standings' });
        if (!out.ok) {
            savePw('');
            $('dash').hidden = true;
            $('login').hidden = false;
            $('login-alert').textContent = out.error || 'Could not log in.';
            $('login-alert').hidden = false;
            return;
        }
        savePw(password);
        saved = out.standings;
        draft = Object.assign({}, saved.scores);
        $('login').hidden = true;
        $('dash').hidden = false;
        buildInputs();
        render();
    } catch (err) {
        $('login-alert').textContent = 'Could not reach the server. Check your internet connection.';
        $('login-alert').hidden = false;
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = label; }
    }
}

// ---------- score boxes ----------
function buildInputs() {
    const box = $('inputs');
    box.replaceChildren();
    TEAMS.forEach((t) => {
        const lab = el('label', 'st-input');
        const chip = el('span', 'st-chip', t.name);
        chip.style.background = t.bg;
        chip.style.color = t.fg;
        const inp = el('input');
        inp.type = 'number';
        inp.inputMode = 'numeric';
        inp.step = '1';
        inp.id = 'score-' + t.name;
        inp.value = draft[t.name];
        inp.setAttribute('aria-label', `${t.name} team points`);
        inp.addEventListener('input', () => {
            const v = inp.value.trim() === '' ? 0 : Number(inp.value);
            draft[t.name] = isFinite(v) ? Math.round(v) : 0;
            render();
        });
        inp.addEventListener('focus', () => inp.select());
        lab.append(chip, inp, el('span', 'st-unit', 'pts'));
        box.append(lab);
    });
}

// ---------- bar graph ----------
function render() {
    const scores = TEAMS.map((t) => ({ ...t, v: draft[t.name] || 0 }));
    const max = Math.max(1, ...scores.map((s) => s.v));
    const sorted = [...scores].sort((a, b) => b.v - a.v);
    const rankOf = (v) => sorted.findIndex((s) => s.v === v) + 1;   // ties share a rank
    const chart = $('chart');
    chart.replaceChildren();
    scores.forEach((s) => {
        const col = el('div', 'st-col');
        const r = rankOf(s.v);
        const val = el('div', 'st-val', s.v.toLocaleString('en-PH'));
        const track = el('div', 'st-track');
        const bar = el('div', 'st-bar' + (r === 1 && s.v > 0 ? ' lead' : ''));
        bar.style.height = Math.max(0, s.v) / max * 100 + '%';
        bar.style.background = s.bg;
        track.append(bar);
        const name = el('div', 'st-name');
        const chip = el('span', 'st-chip', s.name);
        chip.style.background = s.bg;
        chip.style.color = s.fg;
        name.append(chip, el('span', 'st-rank', ordinal(r)));
        col.append(val, track, name);
        chart.append(col);
    });
    chart.setAttribute('aria-label', 'Team scores: ' + sorted.map((s) => `${ordinal(rankOf(s.v))} ${s.name} ${s.v} points`).join(', '));
    const dirty = isDirty();
    $('undo').hidden = !dirty;
    $('save').textContent = dirty ? 'Save scores' : 'Saved';
    $('save').disabled = !dirty;
    const when = saved && saved.updated_at ? `Last saved ${fmtWhen(saved.updated_at)}` : 'Not saved yet';
    $('updated').textContent = dirty ? `${when} · You have changes that are not saved yet` : when;
    $('present-foot').textContent = saved && saved.updated_at ? `As of ${fmtWhen(saved.updated_at)}` : '';
}

$('undo').addEventListener('click', () => {
    draft = Object.assign({}, saved.scores);
    buildInputs();
    render();
    $('status').textContent = 'Changes undone.';
});

$('score-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = $('save');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
        const out = await api({ op: 'standings_set', scores: draft });
        if (!out.ok) throw new Error(out.error || 'failed');
        saved = out.standings;
        draft = Object.assign({}, saved.scores);
        $('status').textContent = `Scores saved (${fmtWhen(saved.updated_at)}).`;
    } catch (err) {
        $('status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
    } finally {
        render();
    }
});

// ---------- full screen for the projector ----------
$('present').addEventListener('click', async () => {
    const p = $('chart-panel');
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (p.requestFullscreen) await p.requestFullscreen();
        else p.classList.toggle('presenting');
    } catch (e) {
        p.classList.toggle('presenting');
    }
});
document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === $('chart-panel');
    $('chart-panel').classList.toggle('presenting', on);
    $('present').textContent = on ? 'Exit full screen' : 'Show full screen';
});

// Pick up scores another admin saved, every 30 seconds, unless you are mid-edit.
setInterval(async () => {
    if (!password || $('dash').hidden || isDirty()) return;
    try {
        const out = await api({ op: 'standings' });
        if (out.ok && out.standings.updated_at !== (saved && saved.updated_at)) {
            saved = out.standings;
            draft = Object.assign({}, saved.scores);
            buildInputs();
            render();
        }
    } catch (e) {}
}, 30000);

// ---------- start ----------
password = loadPw();
if (password) load(null);
