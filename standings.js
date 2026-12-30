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

// ---------- merit / demerit ----------
['merit', 'demerit'].forEach((cls) => {
    const f = $('f-' + cls);
    const fs = f.querySelector('.md-teams');
    TEAMS.forEach((t, i) => {
        const lab = el('label', 'md-team');
        const inp = el('input');
        inp.type = 'radio';
        inp.name = 'team';
        inp.value = t.name;
        const chip = el('span', 'st-chip', t.name);
        chip.style.setProperty('--bg', t.bg);
        chip.style.setProperty('--fg', t.fg);
        lab.append(inp, chip);
        fs.append(lab);
    });
    f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const status = f.querySelector('.bulk-status');
        const team = (f.querySelector('input[name=team]:checked') || {}).value;
        const points = Number(f.points.value);
        if (!team) { status.textContent = 'Choose a team.'; return; }
        if (!(points >= 1) || Math.round(points) !== points) { status.textContent = 'Enter whole points, 1 or more.'; f.points.focus(); return; }
        if (isDirty()) { status.textContent = 'You typed totals below that are not saved. Save or undo them first.'; return; }
        const btn = f.querySelector('.md-btn');
        btn.disabled = true;
        try {
            const out = await api({ op: 'standings_adjust', team, points, type: cls === 'merit' ? 'Merit' : 'Demerit', reason: f.reason.value });
            if (!out.ok) throw new Error(out.error || 'failed');
            applySaved(out.standings);
            status.textContent = `${team}: ${cls === 'merit' ? '+' : '−'}${points} saved.`;
            f.points.value = '';
            f.reason.value = '';
        } catch (err) {
            status.textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
        } finally {
            btn.disabled = false;
        }
    });
});

function applySaved(st) {
    saved = st;
    draft = Object.assign({}, saved.scores);
    buildInputs();
    render();
}

function renderLog() {
    const list = $('md-log');
    list.replaceChildren();
    const log = ((saved && saved.log) || []).slice().reverse().slice(0, 40);
    if (!log.length) { list.append(el('li', 'muted', 'No merits or demerits yet.')); return; }
    log.forEach((e) => {
        const t = TEAMS.find((x) => x.name === e.team) || TEAMS[0];
        const li = el('li', e.undone ? 'undone' : '');
        const chip = el('span', 'st-chip', e.team);
        chip.style.background = t.bg;
        chip.style.color = t.fg;
        const pts = el('b', e.points >= 0 ? 'md-plus' : 'md-minus', (e.points >= 0 ? '+' : '−') + Math.abs(e.points));
        const why = el('span', 'md-reason', e.reason || (e.points >= 0 ? 'Merit' : 'Demerit'));
        const when = el('span', 'md-when', fmtWhen(e.at) + (e.undone ? ' · undone' : ''));
        li.append(chip, pts, why, when);
        if (!e.undone) {
            const u = el('button', 'btn ghost small-btn md-undo', 'Undo');
            u.type = 'button';
            u.setAttribute('aria-label', `Undo ${e.team} ${e.points} points`);
            u.addEventListener('click', async () => {
                if (!confirm(`Undo ${e.points >= 0 ? '+' : '−'}${Math.abs(e.points)} for ${e.team}?`)) return;
                if (isDirty()) { alert('You typed totals that are not saved. Save or undo them first.'); return; }
                u.disabled = true;
                try {
                    const out = await api({ op: 'standings_undo', id: e.id });
                    if (!out.ok) throw new Error(out.error || 'failed');
                    applySaved(out.standings);
                } catch (err) {
                    alert(err.message && err.message !== 'failed' ? err.message : 'Could not undo. Check your internet connection.');
                    u.disabled = false;
                }
            });
            li.append(u);
        }
        list.append(li);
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
    renderLog();
}

$('undo').addEventListener('click', () => {
    draft = Object.assign({}, saved.scores);
    buildInputs();
    render();
    $('status').textContent = 'Changes undone.';
    document.querySelectorAll('.md-form .bulk-status').forEach((p) => { p.textContent = ''; });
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
        buildInputs();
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
