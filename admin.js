// Admin page: statistics + event badges. Data comes from Apps Script only after the admin password.
// SCRIPT_URL is in config.js; the badge drawing (drawBadge) is in badge.js.

const $ = (id) => document.getElementById(id);
const PW_KEY = 'bgyf2026_admin_pw';   // kept for this browser tab only (sessionStorage)
const ROLES = ['Youth Delegate', 'Bible Student 1st/2nd Year', 'Bible Student 3rd/4th Year', 'Pastor', 'BGYF Officer', 'Worker', 'Church Member/Volunteer'];
const SAMPLE_PHOTOS = { Male: 'assets/avatar-male.jpg', Female: 'assets/avatar-female.jpg' };
const TEAMS = ['Red', 'Blue', 'Yellow', 'Green'];
const TEAM_ROLES = ['Youth Delegate', 'Bible Student 1st/2nd Year'];   // keep the same as Code.gs
const FEE_ROLES = ['Youth Delegate', 'Bible Student 1st/2nd Year'];
const inTeams = (role) => TEAM_ROLES.includes(role);
const paysFee = (role) => FEE_ROLES.includes(role);

let DATA = null;
let password = '';
const photoCache = new Map();   // reg_code -> HTMLImageElement

// ---------- helpers ----------
function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
}
const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH');
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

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

function payLabel(st, role) {
    if (role && !paysFee(role) && !st) return 'No fee';
    if (st === 'Verified') return 'Paid';
    if (st === 'Pending') return 'Pending';
    if (st === 'Rejected') return 'Rejected';
    if (st === 'Over the counter') return 'Cash due';
    return 'Not paid';
}

// ---------- login ----------
$('login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    $('login-alert').hidden = true;
    password = $('pw').value;
    if (!password) return;
    await load($('login-btn'));
});

$('logout').addEventListener('click', () => {
    password = '';
    savePw('');
    DATA = null;
    photoCache.clear();
    $('rows').replaceChildren();
    $('dash').hidden = true;
    $('login').hidden = false;
    $('pw').value = '';
});

$('refresh').addEventListener('click', () => load($('refresh')));

async function load(btn) {
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Loading…';
    try {
        const out = await api({ op: 'data' });
        if (!out.ok) {
            savePw('');
            $('dash').hidden = true;
            $('login').hidden = false;
            $('login-alert').textContent = out.error || 'Could not log in.';
            $('login-alert').hidden = false;
            return;
        }
        savePw(password);
        DATA = out;
        $('login').hidden = true;
        $('dash').hidden = false;
        render();
    } catch (err) {
        $('login-alert').textContent = 'Could not reach the server. Check your internet connection.';
        $('login-alert').hidden = false;
    } finally {
        btn.disabled = false;
        btn.textContent = label;
    }
}

// ---------- statistics ----------
function count(list, key) {
    const m = new Map();
    list.forEach((x) => { const k = key(x); m.set(k, (m.get(k) || 0) + 1); });
    return m;
}

/** Horizontal bar list: label, bar, value. One series, so one colour and no legend. */
function bars(target, items, total, opts = {}) {
    const box = $(target);
    box.replaceChildren();
    const max = Math.max(1, ...items.map((i) => i.n));
    if (!items.length) { box.append(el('p', 'panel-note', 'No registrants yet.')); return; }
    items.forEach((i) => {
        const row = el('div', 'bar-row' + (i.cls ? ' ' + i.cls : ''));
        const label = el('span', 'bar-label', i.label);
        const track = el('span', 'bar-track');
        const fill = el('span', 'bar-fill');
        fill.style.width = (i.n / max) * 100 + '%';
        track.append(fill);
        const val = el('span', 'bar-val');
        val.append(el('b', '', String(i.n)));
        if (total && !opts.noPct) val.append(el('small', '', ` ${pct(i.n, total)}%`));
        row.title = `${i.label}: ${i.n}${total ? ` (${pct(i.n, total)}%)` : ''}`;
        row.append(label, track, val);
        box.append(row);
    });
}

function kpi(label, value, sub, cls) {
    const t = el('div', 'kpi' + (cls ? ' ' + cls : ''));
    t.append(el('span', 'kpi-label', label), el('b', 'kpi-val', value));
    if (sub) t.append(el('span', 'kpi-sub', sub));
    return t;
}

function render() {
    const R = DATA.registrants;
    const P = DATA.payments;
    const total = R.length;
    const D = R.filter((r) => paysFee(r.role));   // only Youth Delegates and 1st/2nd-year Bible Students pay
    const payers = D.length;
    const paid = D.filter((r) => r.payment === 'Verified').length;
    const pending = D.filter((r) => r.payment === 'Pending').length;
    const photos = R.filter((r) => r.has_photo).length;
    const collected = P.filter((p) => p.status === 'Verified').reduce((a, p) => a + p.amount, 0);
    const cash = P.filter((p) => p.status === 'Verified' && p.method === 'Over the counter').reduce((a, p) => a + p.amount, 0);
    const otc = D.filter((r) => r.payment === 'Over the counter').length;
    const pendingAmt = P.filter((p) => p.status === 'Pending').reduce((a, p) => a + p.amount, 0);
    const churches = new Set(R.map((r) => r.local_church.trim().toLowerCase()).filter(Boolean)).size;

    $('updated').textContent = 'Updated ' + new Date(DATA.generated_at).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });

    const k = $('kpis');
    k.replaceChildren(
        kpi('Registrants', String(total), `${churches} church${churches === 1 ? '' : 'es'}`, 'lead'),
        kpi('Paid', `${paid} / ${payers}`, `${pct(paid, payers)}% of those who pay`, 'good'),
        kpi('Pending verification', String(pending), pendingAmt ? `${peso(pendingAmt)} to check` : 'Nothing to check', pending ? 'warn' : ''),
        kpi('Not paid', String(payers - paid - pending), `${peso((payers - paid - pending) * DATA.fee)} expected` + (otc ? ` · ${otc} paying in cash` : '')),
        kpi('Collected', peso(collected), `${peso(collected - cash)} GCash · ${peso(cash)} cash`),
        kpi('With ID photo', String(photos), `${total - photos} still missing`),
    );

    const byRole = count(R, (r) => r.role);
    bars('by-role', ROLES.map((r) => ({ label: r, n: byRole.get(r) || 0 })), total);

    const groups = [['Under 13', (a) => a < 13], ['13–15', (a) => a >= 13 && a <= 15], ['16–18', (a) => a >= 16 && a <= 18], ['19 and up', (a) => a >= 19]];
    bars('by-age', groups.map(([label, f]) => ({ label, n: R.filter((r) => r.age && f(r.age)).length })).filter((g, i) => i > 0 || g.n), total);

    const bySex = count(R, (r) => r.sex);
    bars('by-sex', ['Male', 'Female'].map((s) => ({ label: s, n: bySex.get(s) || 0 })), total);

    bars('by-pay', [
        { label: 'Paid', n: paid, cls: 'good' },
        { label: 'Pending verification', n: pending, cls: 'warn' },
        { label: 'Paying over the counter', n: otc, cls: 'otc' },
        { label: 'Not paid', n: D.filter((r) => !r.payment).length, cls: 'muted' },
        { label: 'Rejected', n: D.filter((r) => r.payment === 'Rejected').length, cls: 'bad' },
    ].filter((x) => x.n || x.label !== 'Rejected'), payers);
    const waiting = P.filter((p) => p.status === 'Pending').length;
    $('pay-note').textContent = waiting
        ? `${waiting} payment${waiting === 1 ? '' : 's'} (${pending} registrant${pending === 1 ? '' : 's'}) waiting. Verify them in the Payments tab of the Sheet.`
        : 'No payments waiting for verification.';

    const byChurch = new Map();
    R.forEach((r) => {
        const key = r.local_church.trim().toLowerCase();
        if (!byChurch.has(key)) byChurch.set(key, { label: r.local_church.trim(), n: 0 });
        byChurch.get(key).n += 1;
    });
    bars('by-church', [...byChurch.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)), total);

    renderComps(R);
    renderVerify();
    $('nav-pay').textContent = waitingPayments().length || '';
    $('nav-reg').textContent = R.length || '';
    renderDoubles(R);
    renderEval();
    updatePrintedCount();
    renderDays(R);
    renderTeams();
    fillFilters(R);
    renderTable();
}

// ---------- teams ----------
function renderTeams() {
    const dels = DATA.registrants.filter((r) => inTeams(r.role));
    const none = dels.filter((r) => !r.team).length;
    const box = $('team-tiles');
    box.replaceChildren();
    const sizes = TEAMS.map((t) => dels.filter((r) => r.team === t).length);
    TEAMS.forEach((t, i) => {
        const members = dels.filter((r) => r.team === t);
        const tile = el('div', 'team-tile team-' + t.toLowerCase());
        tile.append(el('span', 'team-name', `${t} team`), el('b', 'kpi-val', String(sizes[i])));
        const m = members.filter((r) => r.sex === 'Male').length;
        tile.append(el('span', 'kpi-sub', members.length ? `${m} male · ${members.length - m} female` : 'No one yet'));
        box.append(tile);
    });
    const spread = Math.max(...sizes) - Math.min(...sizes);
    $('teams-note').textContent = `${dels.length} in teams (Youth Delegates and 1st/2nd-year Bible Students) · ${none ? `${none} without a team` : 'everyone has a team'}`
        + (dels.length - none && spread > 1 ? ` · team sizes differ by ${spread}` : '');
    $('assign-new').disabled = !none;
    $('teams-visible').checked = !!DATA.teams_visible;
}

async function teamOp(payload, btn, busyText, doneText) {
    const label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = busyText; }
    $('team-status').textContent = '';
    try {
        const out = await api(payload);
        if (!out.ok) throw new Error(out.error || 'failed');
        DATA = Object.assign(DATA, out);
        render();
        $('team-status').textContent = doneText;
    } catch (err) {
        $('team-status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
        renderTeams();
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = label; renderTeams(); }
    }
}

$('assign-new').addEventListener('click', () => teamOp({ op: 'assign', mode: 'unassigned' }, $('assign-new'), 'Assigning…', 'Delegates without a team were added to the smallest teams.'));
$('teams-visible').addEventListener('change', (e) => {
    const on = e.target.checked;
    teamOp({ op: 'teams_visible', visible: on }, null, '', on ? 'Teams are now shown to delegates.' : 'Teams are now hidden from delegates.');
});

async function setTeam(r, select) {
    const before = r.team;
    select.disabled = true;
    try {
        const out = await api({ op: 'set_team', reg_code: r.reg_code, team: select.value });
        if (!out.ok) throw new Error(out.error || 'failed');
        r.team = out.team;
        renderTeams();
        $('team-status').textContent = `${r.full_name} is now ${r.team ? 'in the ' + r.team + ' team' : 'without a team'}.`;
        select.className = 'team-select' + (r.team ? ' team-' + r.team.toLowerCase() : '');
    } catch (err) {
        select.value = before;
        $('team-status').textContent = `Could not change ${r.full_name}'s team. Check your internet connection.`;
    } finally {
        select.disabled = false;
    }
}

/** Entries per competition (names from COMPETITIONS in program.js, plus any older names still in the Sheet). */
function renderComps(R) {
    const counts = new Map(COMPETITIONS.map((c) => [c, 0]));
    R.forEach((r) => (r.competitions || []).forEach((c) => counts.set(c, (counts.get(c) || 0) + 1)));
    const people = R.filter((r) => (r.competitions || []).length).length;
    const body = $('by-comp');
    body.replaceChildren();
    [...counts].forEach(([name, n]) => {
        if (!n && !COMPETITIONS.includes(name)) return;   // an old name nobody uses any more
        const tr = el('tr', n ? '' : 'none');
        const nameCell = el('td', 'comp-name', name);
        if (!COMPETITIONS.includes(name)) nameCell.append(el('small', 'old-name', ' (no longer offered)'));
        tr.append(nameCell, el('td', 'num', n ? String(n) : '—'));
        const who = el('td');
        const entrants = R.filter((r) => (r.competitions || []).includes(name)).sort((a, b) => a.full_name.localeCompare(b.full_name));
        if (entrants.length) {
            const ul = el('ul', 'entrants');
            entrants.forEach((r) => {
                const li = el('li');
                li.append(el('b', '', r.full_name), el('span', '', ` · ${r.local_church} · ${r.reg_code}`));
                ul.append(li);
            });
            who.append(ul);
        } else {
            who.append(el('span', 'muted-dash', 'No entries yet'));
        }
        const act = el('td', 'act');
        if (n) {
            const btn = el('button', 'linkbtn', 'Show in list');
            btn.type = 'button';
            btn.addEventListener('click', () => {
                $('f-comp').value = name;
                renderTable();
                $('list-h').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            act.append(btn);
        }
        tr.append(who, act);
        body.append(tr);
    });
    const entries = R.reduce((a, r) => a + (r.competitions || []).length, 0);
    $('comp-note').textContent = `${entries} entr${entries === 1 ? 'y' : 'ies'} from ${people} registrant${people === 1 ? '' : 's'}.`;
    const sel = $('f-comp');
    const keep = sel.value;
    sel.length = 1;
    [...counts.keys()].forEach((c) => sel.add(new Option(c, c)));
    sel.add(new Option('Any competition', '*'));
    sel.value = keep;
}

/** Column chart of registrations per day, from the first registration to the last. */
function renderDays(R) {
    const box = $('by-day');
    box.replaceChildren();
    const days = new Map();
    R.forEach((r) => {
        const d = new Date(r.registered_at);
        if (isNaN(d)) return;
        const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });   // YYYY-MM-DD in PH time
        days.set(key, (days.get(key) || 0) + 1);
    });
    if (!days.size) { box.append(el('p', 'panel-note', 'No registrants yet.')); return; }
    const keys = [...days.keys()].sort();
    const all = [];
    for (let d = new Date(keys[0] + 'T00:00:00'); d <= new Date(keys.at(-1) + 'T00:00:00'); d.setDate(d.getDate() + 1)) {
        const key = d.toLocaleDateString('en-CA');
        all.push({ key, n: days.get(key) || 0, label: d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) });
    }
    const max = Math.max(...all.map((x) => x.n));
    const plot = el('div', 'day-plot');
    all.forEach((x, i) => {
        const col = el('div', 'day-col');
        col.tabIndex = 0;
        col.dataset.tip = `${x.label}: ${x.n} registration${x.n === 1 ? '' : 's'}`;
        col.setAttribute('aria-label', col.dataset.tip);
        const bar = el('span', 'day-bar');
        bar.style.height = (x.n / max) * 100 + '%';
        col.append(bar);
        const every = Math.ceil(all.length / 8);
        if (i % every === 0 || i === all.length - 1) col.append(el('span', 'day-label', x.label));
        plot.append(col);
    });
    const peak = all.reduce((a, b) => (b.n > a.n ? b : a));
    box.append(el('p', 'panel-note', `Busiest day: ${peak.label} with ${peak.n}. ${all.length} day${all.length === 1 ? '' : 's'} shown.`), plot);
}

// ---------- registrant list ----------
function fillFilters(R) {
    const sel = $('f-role');
    const keep = sel.value;
    sel.length = 1;
    ROLES.forEach((r) => sel.add(new Option(r, r)));
    sel.value = keep;
    const cs = $('f-church');
    const keepC = cs.value;
    cs.length = 1;
    [...new Set(R.map((r) => r.local_church.trim()))].sort((a, b) => a.localeCompare(b)).forEach((c) => cs.add(new Option(c, c)));
    cs.value = keepC;
}

function shown() {
    if (!DATA) return [];
    const q = $('f-q').value.trim().toLowerCase();
    const role = $('f-role').value;
    const church = $('f-church').value;
    const pay = $('f-pay').value;
    const photo = $('f-photo').value;
    const team = $('f-team').value;
    const comp = $('f-comp').value;
    const printed = $('f-printed').value;
    const attend = $('f-attend').value;
    return DATA.registrants
        .filter((r) => !q || [r.full_name, r.reg_code, r.local_church, r.email].join(' ').toLowerCase().includes(q))
        .filter((r) => !role || r.role === role)
        .filter((r) => !church || r.local_church.trim() === church)
        .filter((r) => !pay || (pay === 'none' ? paysFee(r.role) && !r.payment : pay === 'nofee' ? !paysFee(r.role) && !r.payment : r.payment === pay))
        .filter((r) => !photo || (photo === 'yes' ? r.has_photo : !r.has_photo))
        .filter((r) => !printed || (printed === 'yes' ? r.id_printed : !r.id_printed))
        .filter((r) => !attend || (attend === 'yes' ? r.attended : !r.attended))
        .filter((r) => !comp || (comp === '*' ? (r.competitions || []).length : (r.competitions || []).includes(comp)))
        .filter((r) => !team || (team === 'none' ? inTeams(r.role) && !r.team : r.team === team))
        .sort((a, b) => (SEL.has(b.reg_code) - SEL.has(a.reg_code)) || a.full_name.localeCompare(b.full_name));   // selected for printing go first
}

function renderTable() {
    const list = shown();
    const body = $('rows');
    body.replaceChildren();
    $('list-count').textContent = `${list.length} of ${DATA.registrants.length} shown`;
    const unpaid = list.filter(canMarkCash).length;
    $('cash-all').disabled = !unpaid;
    $('cash-all').textContent = unpaid ? `Mark ${unpaid} shown as paid (cash)` : 'Mark shown as paid (cash)';
    if (!list.length) {
        const tr = el('tr');
        const td = el('td', 'empty', 'No registrants match these filters.');
        td.colSpan = 12;
        tr.append(td);
        body.append(tr);
    }
    list.forEach((r) => {
        const tr = el('tr');
        const cashPaid = r.payment === 'Verified' && /^CASH-/i.test(r.payment_ref || '');
        const pay = el('span', 'pill ' + (r.payment === 'Verified' ? 'good' : r.payment === 'Pending' ? 'warn' : r.payment === 'Rejected' ? 'bad' : r.payment === 'Over the counter' ? 'otc' : !paysFee(r.role) ? 'nofee' : 'muted'), payLabel(r.payment, r.role) + (cashPaid ? ' · cash' : ''));
        const ph = el('span', 'pill ' + (r.has_photo ? 'good' : 'muted'), r.has_photo ? 'Yes' : 'No');
        const btn = el('button', 'linkbtn', 'Badge');
        btn.type = 'button';
        btn.disabled = !r.has_photo && !$('use-sample').checked;
        btn.title = btn.disabled ? 'No photo yet. Tick "Include people without a photo" to use the sample.' : 'Make this badge';
        btn.addEventListener('click', () => oneBadge(r, btn));
        const tdSel = el('td', 'sel-cell');
        const sc = el('input');
        sc.type = 'checkbox';
        sc.className = 'sel-check';
        sc.checked = SEL.has(r.reg_code);
        sc.setAttribute('aria-label', `Select ${r.full_name}'s badge for printing`);
        sc.title = r.id_printed ? 'Already printed: untick "ID printed" first to print again' : 'Select this badge for printing';
        sc.disabled = r.id_printed && !sc.checked;
        sc.addEventListener('change', () => { if (sc.checked) SEL.add(r.reg_code); else SEL.delete(r.reg_code); saveSel(); renderTable(); });
        tdSel.append(sc);
        tr.append(tdSel);
        if (SEL.has(r.reg_code)) tr.classList.add('selected');
        [r.reg_code, r.full_name, r.local_church, r.role].forEach((v, i) => tr.append(el('td', i === 0 ? 'mono' : '', String(v))));
        const tdTeam = el('td');
        if (inTeams(r.role)) {
            const sel = el('select', 'team-select' + (r.team ? ' team-' + r.team.toLowerCase() : ''));
            sel.setAttribute('aria-label', `Team for ${r.full_name}`);
            sel.add(new Option('No team', ''));
            TEAMS.forEach((t) => sel.add(new Option(t, t)));
            sel.value = r.team || '';
            sel.addEventListener('change', () => setTeam(r, sel));
            tdTeam.append(sel);
        } else {
            tdTeam.append(el('span', 'muted-dash', '—'));
        }
        tr.append(tdTeam);
        tr.append(el('td', 'age-cell', `${r.age || '?'} · ${r.sex === 'Female' ? 'F' : r.sex === 'Male' ? 'M' : '?'}`));
        const tdPh = el('td');
        tdPh.append(ph);
        tr.append(tdPh);
        const tdPr = el('td', 'printed-cell');
        const chk = el('input');
        chk.type = 'checkbox';
        chk.className = 'printed-check';
        chk.checked = !!r.id_printed;
        chk.setAttribute('aria-label', `ID printed for ${r.full_name}`);
        chk.title = 'Tick when this ID badge has been printed';
        chk.addEventListener('change', () => setPrinted(r, chk));
        tdPr.append(chk);
        tr.append(tdPr);
        const tdAt = el('td', 'printed-cell');
        const at = el('input');
        at.type = 'checkbox';
        at.className = 'printed-check attend-check';
        at.checked = !!r.attended;
        at.setAttribute('aria-label', `${r.full_name} attended`);
        at.title = r.attended ? `Arrived ${fmtWhen(r.attended_at)}` : 'Tick when this person arrives';
        at.addEventListener('change', () => setAttend(r, at));
        tdAt.append(at);
        tr.append(tdAt);
        const tdPay = el('td');
        const payBox = el('div', 'pay-cell');   // flex lives inside the cell, so the <td> stays a normal table cell
        tdPay.append(payBox);
        payBox.append(pay);
        if (canMarkCash(r)) {
            const m = el('button', 'mini', 'Mark paid (cash)');
            m.type = 'button';
            m.addEventListener('click', () => markCash([r], m));
            payBox.append(m);
        } else if (r.payment === 'Pending') {
            const p = waitingPayments().find((x) => String(x.ref).replace(/\s/g, '') === String(r.payment_ref).replace(/\s/g, ''));
            if (p) {
                const v = el('button', 'mini', 'Verify');
                v.type = 'button';
                v.title = `Verify GCash payment ${p.ref}`;
                v.addEventListener('click', () => setPayStatus(p, 'Verified', v));
                payBox.append(v);
            }
        } else if (cashPaid) {
            const u = el('button', 'mini undo', 'Undo');
            u.type = 'button';
            u.title = 'Undo this cash payment';
            u.addEventListener('click', () => undoCash(r, u));
            payBox.append(u);
        }
        tr.append(tdPay);
        const del = el('button', 'linkbtn del-btn', 'Delete');
        del.type = 'button';
        del.title = `Delete ${r.full_name}`;
        del.addEventListener('click', () => deleteRegistrant(r, del));
        const td = el('td');
        const acts = el('div', 'row-acts');
        acts.append(btn, del);
        td.append(acts);
        tr.append(td);
        body.append(tr);
    });
    updateBulkBar();
}

// ---------- verify GCash payments ----------
function waitingPayments() {
    return (DATA.payments || []).filter((p) => p.status === 'Pending').sort((a, b) => String(a.submitted_at).localeCompare(String(b.submitted_at)));
}

function renderVerify() {
    const list = waitingPayments();
    const body = $('verify-rows');
    body.replaceChildren();
    $('verify-note').textContent = list.length
        ? `${list.length} waiting · ${peso(list.reduce((a, p) => a + p.amount, 0))}`
        : 'Nothing to verify';
    $('verify-wrap').hidden = !list.length;
    const byCode = new Map(DATA.registrants.map((r) => [String(r.reg_code), r]));
    list.forEach((p) => {
        const tr = el('tr');
        const when = new Date(p.submitted_at);
        tr.append(el('td', 'nowrap', isNaN(when) ? '' : when.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
        tr.append(el('td', 'mono', p.ref));
        tr.append(el('td', 'num', peso(p.amount)));
        const who = el('td');
        const ul = el('ul', 'entrants');
        String(p.codes).split(',').map((c) => c.trim()).filter(Boolean).forEach((c) => {
            const r = byCode.get(c);
            const li = el('li');
            li.append(el('b', '', r ? r.full_name : '(deleted)'), el('span', '', ` · ${r ? r.local_church + ' · ' : ''}${c}`));
            ul.append(li);
        });
        who.append(ul);
        tr.append(who);
        const rc = el('td');
        if (p.has_receipt) {
            const v = el('button', 'linkbtn', 'View');
            v.type = 'button';
            v.addEventListener('click', () => viewReceipt(p, v));
            rc.append(v);
        } else {
            rc.append(el('span', 'muted-dash', '—'));
        }
        tr.append(rc);
        const act = el('td', 'act');
        const box = el('div', 'row-acts');
        const ok = el('button', 'mini', 'Verify');
        ok.type = 'button';
        ok.addEventListener('click', () => setPayStatus(p, 'Verified', ok));
        const no = el('button', 'mini reject', 'Reject');
        no.type = 'button';
        no.addEventListener('click', () => setPayStatus(p, 'Rejected', no));
        box.append(ok, no);
        act.append(box);
        tr.append(act);
        body.append(tr);
    });
}

function payNames(p) {
    const byCode = new Map(DATA.registrants.map((r) => [String(r.reg_code), r.full_name]));
    return String(p.codes).split(',').map((c) => byCode.get(c.trim()) || c.trim()).join(', ');
}

async function setPayStatus(p, status, btn) {
    const verb = status === 'Verified' ? 'Verify' : 'Reject';
    const extra = status === 'Rejected' ? '\n\nThey will show as Not paid and can send a new payment.' : '';
    if (!confirm(`${verb} ${peso(p.amount)} GCash payment ${p.ref}\nfor ${payNames(p)}?${extra}`)) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = status === 'Verified' ? 'Verifying…' : 'Rejecting…';
    try {
        const out = await api({ op: 'pay_status', ref: p.ref, status });
        if (!out.ok) throw new Error(out.error || 'failed');
        DATA = Object.assign(DATA, out);
        render();
        $('verify-status').textContent = `Payment ${p.ref} (${payNames(p)}) ${status === 'Verified' ? 'verified: marked as Paid' : 'rejected'}.`;
    } catch (err) {
        btn.disabled = false;
        btn.textContent = label;
        $('verify-status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
    }
}

let receiptUrl = null;
async function viewReceipt(p, btn) {
    btn.disabled = true;
    btn.textContent = 'Loading…';
    try {
        const out = await api({ op: 'receipt', ref: p.ref });
        if (!out.ok) throw new Error('none');
        const blob = await (await fetch(`data:${out.type};base64,${out.data}`)).blob();
        if (receiptUrl) URL.revokeObjectURL(receiptUrl);
        receiptUrl = URL.createObjectURL(blob);
        $('modal-h').textContent = `Receipt · ${p.ref} · ${peso(p.amount)}`;
        $('modal-img').src = receiptUrl;
        $('modal-img').alt = `GCash receipt ${p.ref}`;
        $('modal-dl').href = receiptUrl;
        $('modal-dl').download = `Receipt ${p.ref}.jpg`;
        $('modal-dl').textContent = 'Download receipt';
        $('modal').classList.add('receipt');
        $('modal').hidden = false;
        $('modal-close').focus();
    } catch (err) {
        $('verify-status').textContent = "Could not load this receipt. Open it from the Receipt link in the Payments tab of the Sheet.";
    } finally {
        btn.disabled = false;
        btn.textContent = 'View';
    }
}

// ---------- ID printed (ticked by hand) ----------
async function setPrinted(r, chk) {
    const want = chk.checked;
    chk.disabled = true;
    try {
        const out = await api({ op: 'printed', reg_code: r.reg_code, printed: want });
        if (!out.ok) throw new Error(out.error || 'failed');
        r.id_printed = out.id_printed;
        if (r.id_printed) { SEL.delete(r.reg_code); saveSel(); }
        $('cash-status').textContent = `${r.full_name}: ID ${want ? 'marked as printed' : 'marked as not printed'}.`;
        updatePrintedCount();
        renderTable();
    } catch (err) {
        chk.checked = !want;
        $('cash-status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
    } finally {
        chk.disabled = false;
    }
}
function updatePrintedCount() {
    const n = DATA.registrants.filter((r) => r.id_printed).length;
    $('printed-note').textContent = `${n} of ${DATA.registrants.length} IDs printed`;
    const a = DATA.registrants.filter((r) => r.attended).length;
    $('attend-note').textContent = `${a} attended`;
}

// ---------- attendance (ticked by hand, saved with the time) ----------
function fmtWhen(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
async function setAttend(r, chk) {
    const want = chk.checked;
    chk.disabled = true;
    try {
        const out = await api({ op: 'attend', reg_code: r.reg_code, attended: want });
        if (!out.ok) throw new Error(out.error || 'failed');
        r.attended = out.attended;
        r.attended_at = out.attended_at;
        $('cash-status').textContent = want ? `${r.full_name} checked in (${fmtWhen(r.attended_at)}).` : `${r.full_name}: attendance removed.`;
        updatePrintedCount();
        if ($('f-attend').value) renderTable(); else chk.title = want ? `Arrived ${fmtWhen(r.attended_at)}` : 'Tick when this person arrives';
    } catch (err) {
        chk.checked = !want;
        $('cash-status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
    } finally {
        chk.disabled = false;
    }
}

// ---------- badges selected for printing (this browser only) ----------
const SEL_KEY = 'bgyf2026_print_sel';
const SEL = (() => { try { return new Set(JSON.parse(localStorage.getItem(SEL_KEY) || '[]')); } catch (e) { return new Set(); } })();
function saveSel() { try { localStorage.setItem(SEL_KEY, JSON.stringify([...SEL])); } catch (e) {} }
/** Who the ZIP and print sheet are for: the selection if any, otherwise everyone shown. Printed IDs are left out. */
function badgeTargets() {
    if (!DATA) return { list: [], printed: 0, selected: false };
    const known = new Set(DATA.registrants.map((r) => r.reg_code));
    [...SEL].forEach((c) => { if (!known.has(c)) SEL.delete(c); });   // drop deleted people
    const selected = SEL.size > 0;
    const pool = selected ? DATA.registrants.filter((r) => SEL.has(r.reg_code)) : shown();
    const list = pool.filter((r) => !r.id_printed);
    return { list, printed: pool.length - list.length, selected };
}
function updateBulkBar() {
    const t = badgeTargets();
    const n = t.list.length;
    $('bulk-title').textContent = t.selected ? `Badges for the ${SEL.size} selected` : 'Badges for the registrants shown below';
    $('bulk-sub').textContent = (t.selected ? 'Selected rows are at the top of the list. ' : 'Tick "Print" on rows to print only those. ') + (t.printed ? `${t.printed} already printed, left out.` : '');
    $('zip-btn').textContent = `Download ${n} as ZIP`;
    $('print-btn').textContent = `Print ${n} (4 per page)`;
    $('sel-printed').hidden = !t.selected;
    $('sel-printed').textContent = `Mark ${SEL.size} selected as printed`;
    $('sel-clear').hidden = !t.selected;
    const all = $('sel-all');
    const pickable = shown().filter((r) => !r.id_printed);
    all.checked = pickable.length > 0 && pickable.every((r) => SEL.has(r.reg_code));
    all.indeterminate = !all.checked && pickable.some((r) => SEL.has(r.reg_code));
}
$('sel-all').addEventListener('change', () => {
    const pickable = shown().filter((r) => !r.id_printed);
    if ($('sel-all').checked) pickable.forEach((r) => SEL.add(r.reg_code)); else pickable.forEach((r) => SEL.delete(r.reg_code));
    saveSel();
    renderTable();
});
$('sel-clear').addEventListener('click', () => { SEL.clear(); saveSel(); renderTable(); });
$('sel-printed').addEventListener('click', async () => {
    const codes = [...SEL];
    if (!codes.length) return;
    if (!confirm(`Mark ${codes.length} selected badge${codes.length === 1 ? '' : 's'} as printed? Only do this after they have come out of the printer.`)) return;
    const b = $('sel-printed');
    b.disabled = true;
    try {
        const out = await api({ op: 'printed_many', codes });
        if (!out.ok) throw new Error(out.error || 'failed');
        DATA.registrants.forEach((r) => { if (SEL.has(r.reg_code)) r.id_printed = true; });
        SEL.clear();
        saveSel();
        alertBulk(`${out.marked} badge${out.marked === 1 ? '' : 's'} marked as printed.`);
        updatePrintedCount();
        renderTable();
    } catch (err) {
        alertBulk(err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.');
    } finally {
        b.disabled = false;
    }
});

// ---------- evaluation results ----------
function renderEval() {
    const E = (DATA && DATA.evaluations) || [];
    $('nav-eval').textContent = E.length || '';
    $('eval-note').textContent = E.length ? `${E.length} answer${E.length === 1 ? '' : 's'}` : 'No answers yet.';
    const box = $('eval-ratings');
    box.replaceChildren();
    let group = '';
    EVAL_RATINGS.forEach((q) => {
        if (q.group !== group) { group = q.group; box.append(el('h3', 'eval-h3', group)); }
        const vals = E.map((e) => e.ratings[q.key]).filter((v) => v >= 1);
        const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        const row = el('div', 'eval-row');
        const bar = el('div', 'eval-bar');
        const fill = el('div', 'eval-fill');
        fill.style.width = (avg / 5 * 100) + '%';
        bar.append(fill);
        row.append(el('span', 'eval-label', q.label), bar, el('b', 'eval-avg', vals.length ? avg.toFixed(1) : '–'), el('span', 'eval-n', `(${vals.length})`));
        row.title = [5, 4, 3, 2, 1].map((n) => `${n}: ${vals.filter((v) => v === n).length}`).join('   ');
        box.append(row);
    });
    const ag = $('eval-again');
    ag.replaceChildren(el('h3', 'eval-h3', 'Would join again'));
    const answered = E.filter((e) => e.again);
    ['Yes', 'Maybe', 'No'].forEach((k) => {
        const n = answered.filter((e) => e.again === k).length;
        const row = el('div', 'eval-row');
        const bar = el('div', 'eval-bar');
        const fill = el('div', 'eval-fill ' + k.toLowerCase());
        fill.style.width = (answered.length ? n / answered.length * 100 : 0) + '%';
        bar.append(fill);
        row.append(el('span', 'eval-label', k), bar, el('b', 'eval-avg', String(n)), el('span', 'eval-n', answered.length ? `${Math.round(n / answered.length * 100)}%` : ''));
        ag.append(row);
    });
    const sel = $('eval-text');
    if (!sel.options.length) {
        EVAL_TEXTS.forEach((q) => sel.append(new Option(q.label, q.key)));
        sel.addEventListener('change', renderEvalComments);
    }
    renderEvalComments();
}
function renderEvalComments() {
    const key = $('eval-text').value;
    const list = $('eval-list');
    list.replaceChildren();
    const items = ((DATA && DATA.evaluations) || []).filter((e) => e.texts[key]).reverse();
    if (!items.length) { list.append(el('li', 'muted', 'No comments yet.')); return; }
    items.forEach((e) => {
        const li = el('li');
        li.append(el('p', '', e.texts[key]));
        const d = new Date(e.at);
        li.append(el('span', 'eval-meta', [e.role || 'Role not given', isNaN(d) ? '' : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }), e.ratings.overall ? `overall ${e.ratings.overall}/5` : ''].filter(Boolean).join(' · ')));
        list.append(li);
    });
}

// ---------- possible double registrations ----------
// Registration already blocks the exact same name + church, so this looks for near misses.
const DUP_KEY = 'bgyf2026_not_doubles';   // groups marked "Not a double" (this browser only)
function loadNotDup() { try { return new Set(JSON.parse(localStorage.getItem(DUP_KEY) || '[]')); } catch (e) { return new Set(); } }
function saveNotDup(set) { try { localStorage.setItem(DUP_KEY, JSON.stringify([...set])); } catch (e) {} }

/** Name words, lowercased, without accents, punctuation or titles. */
function nameWords(name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[.,'’\-_()]/g, ' ').split(/\s+/).filter(Boolean)
        .filter((w) => !['jr', 'sr', 'ii', 'iii', 'iv', 'ptr', 'pastor', 'bro', 'sis', 'mr', 'ms', 'mrs'].includes(w));
}
const churchKey = (c) => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = cur;
    }
    return prev[b.length];
}
/** Why two registrations may be one person, or '' if they look different. */
function dupReason(a, b) {
    const wa = nameWords(a.full_name), wb = nameWords(b.full_name);
    if (!wa.length || !wb.length) return '';
    const sameChurch = churchKey(a.local_church) === churchKey(b.local_church);
    const full = (w) => w.filter((x) => x.length > 1);               // drop middle initials
    const sorted = (w) => full(w).slice().sort().join(' ');
    const where = sameChurch ? 'same church' : 'different churches';
    if (wa.join('') === wb.join('')) return `Same name, ${where}`;
    if (sorted(wa) === sorted(wb)) return `Same name (different order or initials), ${where}`;
    const fa = full(wa), fb = full(wb);
    const firstLast = fa.length >= 2 && fb.length >= 2 && fa[0] === fb[0] && fa[fa.length - 1] === fb[fb.length - 1];
    if (firstLast) return `Same first and last name, ${where}`;
    const ca = fa.join(''), cb = fb.join('');
    if (sameChurch && ca.length >= 8 && editDistance(ca, cb) <= (ca.length >= 14 ? 2 : 1)) return 'Very similar name, same church';
    if (sameChurch && a.email && a.email.toLowerCase() === String(b.email || '').toLowerCase() && a.age === b.age && a.sex === b.sex && fa[0] === fb[0])
        return 'Same first name, email, age and gender, same church';
    return '';
}
function findDoubles(R) {
    const parent = R.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const reasons = new Map();
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
        const why = dupReason(R[i], R[j]);
        if (!why) continue;
        const a = find(i), b = find(j);
        if (a !== b) parent[b] = a;
        const k = find(i);
        reasons.set(k, new Set([...(reasons.get(a) || []), ...(reasons.get(b) || []), why]));
    }
    const groups = new Map();
    R.forEach((r, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    return [...groups.entries()].filter(([, m]) => m.length > 1).map(([k, members]) => ({
        members: members.sort((x, y) => String(x.registered_at).localeCompare(String(y.registered_at))),
        reasons: [...(reasons.get(k) || [])],
        key: members.map((m) => m.reg_code).sort().join('+'),
    }));
}
function renderDoubles(R) {
    const notDup = loadNotDup();
    const all = findDoubles(R);
    const groups = all.filter((g) => !notDup.has(g.key));
    const hidden = all.length - groups.length;
    $('nav-dup').textContent = groups.length || '';
    $('dup-note').textContent = groups.length
        ? `${groups.length} group${groups.length === 1 ? '' : 's'} to check (${groups.reduce((a, g) => a + g.members.length, 0)} registrations)`
        : 'No possible doubles found.';
    const reset = $('dup-reset');
    reset.hidden = !hidden;
    reset.textContent = `Show ${hidden} group${hidden === 1 ? '' : 's'} marked "Not a double"`;
    reset.onclick = () => { const s = loadNotDup(); all.forEach((g) => s.delete(g.key)); saveNotDup(s); renderDoubles(DATA.registrants); };

    const list = $('dup-list');
    list.replaceChildren();
    groups.forEach((g) => {
        const card = el('div', 'dup-group');
        const head = el('div', 'dup-head');
        const why = el('div', 'dup-why');
        g.reasons.forEach((x) => why.append(el('span', 'pill warn', x)));
        const ok = el('button', 'mini undo', 'Not a double');
        ok.type = 'button';
        ok.title = 'They are different people. Hide this group.';
        ok.addEventListener('click', () => { const s = loadNotDup(); s.add(g.key); saveNotDup(s); renderDoubles(DATA.registrants); });
        head.append(why, ok);
        const wrap = el('div', 'table-wrap');
        const t = el('table', 'dup-table');
        t.innerHTML = '<thead><tr><th>Code</th><th>Name</th><th>Church</th><th>Role</th><th>Age · Gender</th><th>Email</th><th>Registered</th><th>Payment</th><th>Photo</th><th></th></tr></thead>';
        const tb = el('tbody');
        g.members.forEach((r) => {
            const tr = el('tr');
            const d = new Date(r.registered_at);
            const when = isNaN(d) ? '' : d.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
            [[r.reg_code, 'mono'], [r.full_name, ''], [r.local_church, ''], [r.role, ''], [`${r.age || '?'} · ${r.sex || '?'}`, ''], [r.email || '—', 'dim'], [when, 'dim']]
                .forEach(([v, c]) => tr.append(el('td', c, String(v))));
            const payTd = el('td');
            payTd.append(el('span', 'pill ' + (r.payment === 'Verified' ? 'good' : r.payment === 'Pending' ? 'warn' : r.payment === 'Rejected' ? 'bad' : r.payment === 'Over the counter' ? 'otc' : !paysFee(r.role) ? 'nofee' : 'muted'), payLabel(r.payment, r.role)));
            tr.append(payTd, el('td', r.has_photo ? 'good-text' : 'dim', r.has_photo ? 'Yes' : 'No'));
            const act = el('td');
            const del = el('button', 'mini reject', 'Delete');
            del.type = 'button';
            del.addEventListener('click', () => deleteRegistrant(r, del, 'dup-status'));
            act.append(del);
            tr.append(act);
            tb.append(tr);
        });
        t.append(tb);
        wrap.append(t);
        card.append(head, wrap);
        list.append(card);
    });
}

// ---------- delete a registrant ----------
async function deleteRegistrant(r, btn, statusId = 'cash-status') {
    const paid = r.payment === 'Verified' ? '\n\nThey have a VERIFIED payment. Their payment record stays in the Payments tab; refund them separately if needed.'
        : r.payment === 'Pending' ? '\n\nThey have a GCash payment waiting for verification. It stays in the Payments tab with a note.' : '';
    if (!confirm(`Delete ${r.full_name} (${r.reg_code}, ${r.local_church})?\n\nThis removes them from the Sheet and moves their ID photo to Drive's trash. They will no longer be able to log in. This cannot be undone here.${paid}`)) return;
    btn.disabled = true;
    btn.textContent = 'Deleting…';
    try {
        const out = await api({ op: 'delete', reg_code: r.reg_code });
        if (!out.ok) throw new Error(out.error || 'failed');
        DATA = Object.assign(DATA, out);
        photoCache.delete(r.reg_code);
        render();
        $(statusId).textContent = `${out.deleted.full_name} (${out.deleted.reg_code}) was deleted.`;
    } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Delete';
        $(statusId).textContent = err.message && err.message !== 'failed' ? err.message : 'Could not delete. Check your internet connection and try again.';
    }
}

// ---------- cash paid over the counter ----------
function canMarkCash(r) {
    if (!paysFee(r.role)) return false;   // only Youth Delegates and 1st/2nd-year Bible Students pay
    return !r.payment || r.payment === 'Over the counter' || r.payment === 'Rejected';
}

async function cashOp(payload, btn, busy, done) {
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = busy;
    try {
        const out = await api(payload);
        if (!out.ok) throw new Error(out.error || 'failed');
        DATA = Object.assign(DATA, out);
        render();
        $('cash-status').textContent = done(out);
    } catch (err) {
        btn.disabled = false;
        btn.textContent = label;
        $('cash-status').textContent = err.message && err.message !== 'failed' ? err.message : 'Could not save. Check your internet connection and try again.';
    }
}

function markCash(list, btn) {
    const names = list.length === 1 ? list[0].full_name : `${list.length} registrants`;
    if (list.length > 1 && !confirm(`Record ${peso(DATA.fee * list.length)} cash paid for ${names}?`)) return;
    cashOp({ op: 'cash_paid', codes: list.map((r) => r.reg_code) }, btn, 'Saving…',
        (out) => `${out.marked} registrant${out.marked === 1 ? '' : 's'} marked as paid in cash (${peso(DATA.fee * out.marked)}).`);
}

function undoCash(r, btn) {
    if (!confirm(`Undo the cash payment for ${r.full_name}? They will show as Not paid again.`)) return;
    cashOp({ op: 'cash_undo', reg_code: r.reg_code }, btn, 'Undoing…', () => `${r.full_name}'s cash payment was undone.`);
}

$('cash-all').addEventListener('click', () => {
    const list = shown().filter(canMarkCash);
    if (!list.length) { $('cash-status').textContent = 'No unpaid registrants in this list.'; return; }
    markCash(list, $('cash-all'));
});

['f-q', 'f-role', 'f-church', 'f-pay', 'f-team', 'f-comp', 'f-photo', 'f-printed', 'f-attend'].forEach((id) => $(id).addEventListener('input', renderTable));
$('use-sample').addEventListener('change', renderTable);

// ---------- badges ----------
function loadImg(src) {
    return new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('decode'));
        im.src = src;
    });
}

async function photoFor(r) {
    if (photoCache.has(r.reg_code)) return photoCache.get(r.reg_code);
    let im = null;
    if (r.has_photo) {
        const out = await api({ op: 'photo', reg_code: r.reg_code });
        if (out.ok) im = await loadImg(`data:${out.type};base64,${out.data}`).catch(() => null);
    }
    if (!im && $('use-sample').checked && SAMPLE_PHOTOS[r.sex]) im = await loadImg(SAMPLE_PHOTOS[r.sex]);
    if (im && r.has_photo) photoCache.set(r.reg_code, im);
    return im;
}

let fontsReady = null;
function fonts() {
    if (!fontsReady) {
        fontsReady = document.fonts
            ? Promise.all(['800 40px Outfit', '600 20px Outfit', '500 20px Outfit'].map((f) => document.fonts.load(f))).catch(() => {})
            : Promise.resolve();
    }
    return fontsReady;
}

async function badgeBlob(r) {
    await fonts();
    const photo = await photoFor(r);
    if (!photo) return null;
    const canvas = drawBadge(r, photo);
    return new Promise((res) => canvas.toBlob(res, 'image/png'));
}

const fileName = (r) => `${String(r.full_name).replace(/[\\/:*?"<>|]+/g, '').trim()} - ${r.reg_code} badge.png`;

let modalUrl = null;
async function oneBadge(r, btn) {
    btn.disabled = true;
    btn.textContent = 'Making…';
    try {
        const blob = await badgeBlob(r);
        if (!blob) throw new Error('nophoto');
        if (modalUrl) URL.revokeObjectURL(modalUrl);
        modalUrl = URL.createObjectURL(blob);
        $('modal-img').src = modalUrl;
        $('modal-img').alt = `Event badge for ${r.full_name}`;
        $('modal-dl').href = modalUrl;
        $('modal-dl').download = fileName(r);
        $('modal-h').textContent = 'Event badge';
        $('modal-dl').textContent = 'Download PNG';
        $('modal').classList.remove('receipt');
        $('modal').hidden = false;
        $('modal-close').focus();
    } catch (err) {
        alertBulk(err.message === 'nophoto' ? `${r.full_name} has no photo to use.` : 'Could not make the badge. Check your internet connection.');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Badge';
    }
}

$('modal-close').addEventListener('click', () => { $('modal').hidden = true; });
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) $('modal').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('modal').hidden = true; });

function alertBulk(msg) { $('bulk-status').textContent = msg; }

/** Makes badges for the shown registrants, 3 at a time, reporting progress. */
async function makeMany(onEach) {
    const t = badgeTargets();
    const list = t.list.filter((r) => r.has_photo || $('use-sample').checked);
    const skipped = t.list.length - list.length;
    if (!list.length) {
        alertBulk(skipped ? `None of the ${skipped} badges have a photo yet. Tick the box to use the sample photo.`
            : t.printed ? `All ${t.printed} ${t.selected ? 'selected' : 'shown'} are already marked as printed. Untick "ID printed" to print one again.`
            : 'No registrants shown.');
        return null;
    }
    let done = 0;
    let failed = 0;
    const queue = list.slice();
    const worker = async () => {
        while (queue.length) {
            const r = queue.shift();
            try {
                const blob = await badgeBlob(r);
                if (blob) await onEach(r, blob); else failed += 1;
            } catch (e) {
                failed += 1;
            }
            done += 1;
            alertBulk(`Making badges… ${done} of ${list.length}`);
        }
    };
    await Promise.all([worker(), worker(), worker()]);
    return { made: done - failed, failed, skipped, printed: t.printed };
}

function bulkBusy(on) {
    $('zip-btn').disabled = on;
    $('print-btn').disabled = on;
}

$('zip-btn').addEventListener('click', async () => {
    if (typeof JSZip === 'undefined') return alertBulk('The ZIP tool did not load. Check your internet connection and refresh.');
    bulkBusy(true);
    try {
        const zip = new JSZip();
        const used = new Set();
        const res = await makeMany(async (r, blob) => {
            let name = fileName(r);
            for (let i = 2; used.has(name); i++) name = fileName(r).replace(' badge.png', ` badge (${i}).png`);
            used.add(name);
            zip.file(name, blob);
        });
        if (!res) return;
        alertBulk('Packing the ZIP…');
        const out = await zip.generateAsync({ type: 'blob' });
        const a = el('a');
        a.href = URL.createObjectURL(out);
        a.download = `BGYF 2026 badges (${res.made}).zip`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        alertBulk(summary(res, 'in the ZIP'));
    } finally {
        bulkBusy(false);
    }
});

$('print-btn').addEventListener('click', async () => {
    bulkBusy(true);
    const sheet = $('print-sheet');
    sheet.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src));
    sheet.replaceChildren();
    try {
        const urls = [];
        const res = await makeMany(async (r, blob) => { urls.push({ name: r.full_name, url: URL.createObjectURL(blob) }); });
        if (!res) return;
        urls.sort((a, b) => a.name.localeCompare(b.name));
        let page = null;
        urls.forEach((u, i) => {
            if (i % 4 === 0) { page = el('div', 'print-page'); sheet.append(page); }
            const im = el('img');
            im.src = u.url;
            im.alt = '';
            page.append(im);
        });
        await Promise.all([...sheet.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; }))));
        alertBulk(summary(res, 'on the print sheet') + ' Print at 100% scale (no "fit to page") on A4 paper.');
        window.print();
    } finally {
        bulkBusy(false);
    }
});

function summary(res, where) {
    let msg = `${res.made} badge${res.made === 1 ? '' : 's'} ${where}.`;
    if (res.skipped) msg += ` ${res.skipped} skipped (no photo).`;
    if (res.printed) msg += ` ${res.printed} already printed, left out.`;
    if (res.failed) msg += ` ${res.failed} could not be made; try again.`;
    return msg;
}

// ---------- section menu: highlight the section on screen ----------
(() => {
    const links = [...document.querySelectorAll('.adm-nav a')];
    const secs = links.map((a) => document.querySelector(a.getAttribute('href')));
    const mark = () => {
        let cur = 0;
        secs.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top < 120) cur = i; });
        if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) cur = secs.length - 1;
        links.forEach((a, i) => a.classList.toggle('on', i === cur));
    };
    window.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', mark);
    links.forEach((a) => a.addEventListener('click', () => setTimeout(mark, 400)));
    setTimeout(mark, 0);
})();

// ---------- start ----------
password = loadPw();
if (password) load($('login-btn'));
