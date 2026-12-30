// Short tooltips for the registration site (index.html) and the admin pages (admin.html, standings.html).
// Hover or keyboard focus shows the tip; on phones, tap the small (i) buttons by the headings.
(function () {
    // [CSS selector, tip]. Rows that are drawn later (tables, logs) are picked up automatically.
    let HEADS_PUB = [];
    const TIPS = [
        // header
        ['#refresh', 'Load the latest data from the Sheet'],
        ['a[href="standings.html"]', 'Open the team scores page'],
        ['a[href="admin.html"]', 'Back to the main dashboard'],
        ['#logout', 'Log out of this browser'],
        // payments
        ['button.mini.reject', 'Reject: the person can pay again'],
        // registrants list
        ['#f-role', 'Show only one role'],
        ['#f-church', 'Show only one church'],
        ['#f-pay', 'Filter by payment status'],
        ['#f-team', 'Filter by team'],
        ['#f-comp', 'Show who joined a competition'],
        ['#f-photo', 'Filter by ID photo'],
        ['#f-printed', 'Filter by printed ID'],
        ['#f-attend', 'Filter by arrival'],
        ['#cash-all', 'Mark everyone shown as paid in cash'],
        ['#zip-btn', 'Download the badges as PNG files'],
        ['#print-btn', 'Open a print sheet, 4 badges per A4 page'],
        ['#sel-printed', 'Tick "ID printed" for all selected'],
        ['#sel-clear', 'Untick all Print boxes'],
        ['#use-sample', 'Use a sample photo if none was uploaded'],
        ['#sel-all', 'Select everyone shown who is not printed yet'],
        ['.sel-check', 'Select this badge for printing'],
        ['.printed-check:not(.attend-check)', 'Tick once this ID is printed'],
        ['.attend-check', 'Tick when this person arrives'],
        ['.team-select', 'Move this person to another team'],
        ['.del-btn', 'Delete this registration for good'],
        // doubles, teams, evaluation
        ['button.mini.undo', 'Undo this'],
        ['#assign-new', 'Put new delegates into teams, evenly'],
        ['#teams-visible', 'Let delegates see their team on their pass'],
        ['#eval-text', 'Choose which comments to read'],
        // standings page
        ['#present', 'Show the graph full screen for the projector'],
        ['.md-form.merit .md-team', 'Team that gets the points'],
        ['.md-form.demerit .md-team', 'Team that loses the points'],
        ['.md-pts input', 'Whole number, 1 or more'],
        ['.md-why input', 'Optional, shows in the log'],
        ['.md-form.merit .md-btn', 'Add these points now'],
        ['.md-form.demerit .md-btn', 'Take these points away now'],
        ['.md-undo', 'Reverse this entry'],
        ['.st-input input', 'Team total. Press Save to share'],
        ['#save', 'Save the totals for everyone'],
        ['#undo', 'Go back to the last saved totals'],
    ];
    // Registration site (index.html)
    TIPS.push(
        ['#t-register', 'Sign up for the camp'],
        ['#t-check', 'Log in to see your pass and team'],
        ['#t-photo', 'Upload your photo and get your badge'],
        ['#t-pay', 'Pay the ₱400 fee by GCash or cash'],
        ['#t-prog', 'See the 4-day schedule'],
        ['#eval-cta', '2 minutes, no name asked'],
        ['#form [name=full_name]', 'First and last name, as on your ID'],
        ['#form [name=age]', 'Your age on Dec 27, 2026'],
        ['#form label:has(> input[name=sex])', 'Used for your sample photo and room'],
        ['#form [name=email]', 'Optional. Can be shared'],
        ['#church', 'Your home church'],
        ['#form label:has(> input[name=role][value="Youth Delegate"])', 'Pays ₱400 · joins a team'],
        ['#form label:has(> input[name=role][value="Bible Student 1st/2nd Year"])', 'Pays ₱400 · joins a team'],
        ['#form label:has(> input[name=role][value="Bible Student 3rd/4th Year"])', 'No fee'],
        ['#form label:has(> input[name=role][value="Pastor"])', 'No fee'],
        ['#form label:has(> input[name=role][value="BGYF Officer"])', 'No fee'],
        ['#form label:has(> input[name=role][value="Worker"])', 'No fee'],
        ['#form label:has(> input[name=role][value="Church Member/Volunteer"])', 'No fee'],
        ['#comp-join', 'Tick to choose competitions now'],
        ['#submit', 'Send your registration'],
        ['#lookup [name=full_name]', 'The name you registered with'],
        ['#l-church', 'The church you registered with'],
        ['#l-submit', 'Show your pass card'],
        ['#logout', 'Forget this login on this phone'],
        ['#comp-save', 'Save your competition choices'],
        ['#e-submit', 'Save your changes'],
        ['label[for=photo]', 'Selfie or photo, up to 5 MB'],
        ['#ph-submit', 'Upload this photo for your badge'],
        ['#badge-make', 'Make your badge with your photo'],
        ['#badge-dl', 'Save the badge to your phone'],
        ['label:has(> input[name=pay_method][value=gcash])', 'Scan the QR, then upload the receipt'],
        ['label:has(> input[name=pay_method][value=otc])', 'Pay at the registration desk'],
        ['label:has(> input[name=pay_type][value=single])', 'Paying for yourself only'],
        ['label:has(> input[name=pay_type][value=multiple])', 'Paying for a group'],
        ['#pay-count', 'How many people you are paying for'],
        ['#pay-codes', '6-digit code from each pass card'],
        ['label[for=pay-receipt]', 'Screenshot of your GCash receipt'],
        ['#pay-ref', '13-digit Ref. No. on the receipt'],
        ['#pay-submit', 'Send for checking'],
        ['#pay-again', 'Pay for someone else'],
        ['#daytabs button', 'Show this day'],
    );
    HEADS_PUB = [
        ['comp-h', 'Join or leave competitions any time'],
    ];

    // Buttons that share a style: matched by their label. [selector, label, tip]
    const BY_TEXT = [
        ['.linkbtn', 'Badge', 'Make and download this badge'],
        ['.linkbtn', 'View', 'See the receipt picture'],
        ['.linkbtn', 'Show in list', 'Filter the list to this competition'],
        ['button.mini', 'Mark paid (cash)', 'Mark as paid in cash'],
        ['button.mini', 'Verify', 'Receipt checked: mark as paid'],
    ];
    // Tap-friendly (i) buttons next to section headings: [heading id, tip]
    const HEADS = [
        ['verify-h', 'Check each GCash receipt, then Verify or Reject'],
        ['list-h', 'Everyone registered. Use the filters to narrow it down'],
        ['dup-h', 'Names that look alike. Keep one, delete the other'],
        ['teams-h', 'Teams for Youth Delegates and 1st/2nd-year Bible Students'],
        ['eval-h', 'Anonymous answers from the evaluation form'],
        ['chart-h', 'Live scores. Updates every 30 seconds'],
        ['md-h', 'Add or take away points. Each entry can be undone'],
        ['edit-h', 'Only for fixing a total. Merits and demerits update it for you'],
    ];

    const tip = document.createElement('div');
    tip.className = 'tip-bubble';
    tip.setAttribute('role', 'tooltip');
    tip.id = 'tip-bubble';
    tip.hidden = true;
    document.addEventListener('DOMContentLoaded', () => document.body.append(tip));

    let current = null;
    let shownAt = 0;
    function show(target) {
        const text = target.getAttribute('data-tip');
        if (!text) return;
        if (current !== target) shownAt = Date.now();
        current = target;
        tip.textContent = text;
        tip.hidden = false;
        const r = target.getBoundingClientRect();
        const t = tip.getBoundingClientRect();
        let x = r.left + r.width / 2 - t.width / 2;
        x = Math.max(8, Math.min(x, window.innerWidth - t.width - 8));
        let y = r.top - t.height - 8;
        if (y < 8) y = r.bottom + 8;                 // no room above: show below
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
        target.setAttribute('aria-describedby', 'tip-bubble');
    }
    function hide() {
        if (current) current.removeAttribute('aria-describedby');
        current = null;
        tip.hidden = true;
    }
    const find = (e) => e.target.closest && e.target.closest('[data-tip]');
    document.addEventListener('mouseover', (e) => { const t = find(e); if (t && t !== current) show(t); else if (!t && current && !current.classList.contains('tip-i')) hide(); });
    document.addEventListener('focusin', (e) => { const t = find(e); if (t) show(t); });
    document.addEventListener('focusout', hide);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    document.addEventListener('click', (e) => {
        const t = e.target.closest && e.target.closest('.tip-i');
        if (t) { e.preventDefault(); if (current === t && Date.now() - shownAt > 400) hide(); else show(t); }
        else if (current && current.classList.contains('tip-i')) hide();
    });

    function apply() {
        TIPS.forEach(([sel, text]) => {
            let nodes = [];
            try { nodes = document.querySelectorAll(sel); } catch (e) { return; }   // older browsers without :has()
            nodes.forEach((n) => {
                if (!n.hasAttribute('data-tip')) n.setAttribute('data-tip', text);
                if (n.hasAttribute('title')) n.removeAttribute('title');   // one tip, not two
            });
        });
        BY_TEXT.forEach(([sel, label, text]) => document.querySelectorAll(sel).forEach((n) => {
            if (n.textContent.trim() === label) n.setAttribute('data-tip', text);
        }));
        HEADS.concat(HEADS_PUB).forEach(([id, text]) => {
            const h = document.getElementById(id);
            if (!h || h.querySelector('.tip-i')) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'tip-i';
            b.setAttribute('data-tip', text);
            b.setAttribute('aria-label', 'Help: ' + text);
            b.textContent = 'i';
            h.append(' ', b);
        });
    }
    let queued = false;
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; apply(); }); } };
    document.addEventListener('DOMContentLoaded', () => {
        apply();
        new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    });
})();
