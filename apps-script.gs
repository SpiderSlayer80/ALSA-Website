/**
 * ALSA Website — Apps Script (complete handler)
 *
 * Handles three kinds of POST requests from the website:
 *   1. Membership sign-ups  → appends a row to the Members sheet + sends a
 *      confirmation email to the new member.
 *   2. Contact-form messages (formType: 'contact') → appends a row to the Contact
 *      sheet and emails the committee (REPLY_TO), with the sender as reply-to.
 *   3. Event notify blasts  → emails all opted-in members about a new event.
 *
 * SETUP (one-time)
 * ────────────────
 * 1. script.google.com → open the project bound to your Members sheet.
 * 2. Replace ALL code in Code.gs with this file.
 * 3. Deploy → New deployment → Web app
 *      Execute as: Me
 *      Who has access: Anyone
 *    Copy the /exec URL and paste it into SITE.sheetsUrl in src/data/site.js.
 * 4. Run `setupOnce` from the Apps Script editor, signed in as the same Google account that deploys the web
 *    app. It grants the OAuth permissions, remembers which spreadsheet to use (Script Property SHEET_ID) and
 *    creates two triggers:
 *      reconcilePayments  every morning: compares Stripe with the Members sheet
 *      hourlyChores       every hour: sends welcome emails that had to wait, and carries on unfinished blasts
 *    Run it again after pasting a new copy of this file.
 * 5. SECURITY — protect the notify route: Project Settings → Script Properties →
 *    add property NOTIFY_TOKEN with a long random value (e.g. 40+ chars).
 *    Put the same value in .env.local (project root) as NOTIFY_TOKEN=... so
 *    `npm run notify` can authenticate. Without this property set, all notify
 *    requests are rejected — sign-ups still work normally.
 * 6. SECURITY — verify payments: add a second Script Property STRIPE_SECRET_KEY. Use a
 *    Stripe *restricted* key that can only READ PaymentIntents (Stripe Dashboard →
 *    Developers → API keys → Create restricted key; give it "Read" on PaymentIntents and on Charges, so the
 *    daily check can also see refunds and disputes). A Full sign-up is only marked
 *    "Paid" after this script has asked Stripe itself whether the payment succeeded.
 *    Without the property, Full sign-ups are still saved, but as "Unverified" and the
 *    committee is emailed to check them by hand.
 * 7. After every redeploy, open the /exec URL in a browser. It prints the script version
 *    (SCRIPT_VERSION below); `npm run verify-script` compares it with this file.
 *
 * 8. ONCE, when upgrading from a version before 2026-12-23: run `checkPaidRows` from the editor. Older copies
 *    believed the browser about payments; this emails the committee a list of "Paid" rows Stripe does not confirm.
 *
 * Sheet layout (auto-created if missing, or add columns manually):
 *   Timestamp | First Name | Last Name | Email | At UoA | UPI | Student ID (UoA) |
 *   Field (UoA) | Year (UoA) | Continuing Next Year | Paid (UoA) |
 *   University (Other) | Student ID (Other) | Field (Other) | Year (Other) | Paid (Other) |
 *   Phone | Membership | Promo Opt-In | Payment Status | Stripe PI | Graduation Year | Membership Year |
 *   Submission ID | Welcome Email
 *
 * Payment Status is Free, Paid, Unverified, Paid (recovered), Part refunded, Refunded or Disputed.
 * Submission ID lets the script recognise a retry of the same sign-up, so it never makes a second row.
 * Welcome Email is Sent, Waiting (the hourly run will send it), Failed (look at the address) or blank (none due).
 *
 * Promo Opt-In is "Pending" until the person clicks the link in their welcome email, then "Yes". Only "Yes"
 * rows get event emails. People who use an unsubscribe link are listed on the Unsubscribed sheet.
 * The "Payments seen" sheet holds only payment ids. It lets you delete a member's row for good: the daily
 * check will not add it back.
 *
 * Also set the project's time zone to Pacific/Auckland (Project Settings), because the
 * "resume tomorrow morning" trigger (NEXT_DAY_HOUR_NZ) runs in the script's time zone.
 */

// ── Configuration ────────────────────────────────────────────────────────────
var MEMBERS_SHEET_NAME    = 'Form responses 1';   // change if your members tab is named differently
var NOTIFICATIONS_SHEET   = 'Notifications';      // auto-created on first run
var CONTACT_SHEET         = 'Contact';            // auto-created on first contact-form message
var FROM_NAME             = 'ALSA Auckland';
var REPLY_TO              = 'uoa.alsa2020@gmail.com';
var SITE_URL              = 'https://alsa-website-chi.vercel.app';   // used for links and the logo in emails
// This script's own /exec address (same as SITE.sheetsUrl in src/data/site.js); used in confirm/unsubscribe links.
var WEB_APP_URL           = 'https://script.google.com/macros/s/AKfycbxKThZaBCGeq5E6BxbIqo5DotExV4JqXub_TW2Nqgn52vGF6hZb4LpYXwWVGt_Ewp6s/exec';
var UNSUBSCRIBED_SHEET    = 'Unsubscribed';
var QUEUE_SHEET           = 'Notification queue';   // one row per person still to be emailed
var PAYMENTS_SEEN_SHEET   = 'Payments seen';      // payment ids the daily check has already dealt with
var QUOTA_HEADROOM        = 5;                    // leave this many MailApp sends free for non-blast use
var NEXT_DAY_HOUR_NZ      = 9;                    // hour of day to resume sends (24h, script runs in script timezone)

// Bump this whenever the file changes. The live URL prints it, so you can tell which copy is deployed.
var SCRIPT_VERSION        = '2026-12-23.2';

// What a Full membership costs. Must match api/create-payment-intent.js; a payment for any other amount is refused.
var MEMBERSHIP_AMOUNT_CENTS = 1000;
var MEMBERSHIP_CURRENCY     = 'nzd';

// Send-limits that protect the daily email quota (and strangers' inboxes) from a script that spams the form.
var CONFIRMATION_EMAILS_PER_HOUR = 40;   // Social members only; beyond this the sign-up is saved and its email waits
var SOCIAL_QUOTA_RESERVE         = 30;   // Social welcome emails leave this much daily quota for paid members and alerts
var WELCOME_BATCH                = 20;   // waiting welcome emails sent per run
var CONTACT_MESSAGES_PER_HOUR    = 20;
var BLAST_CHECKPOINT_EVERY       = 5;    // a blast saves its progress after this many emails
var BLAST_MAX_RUN_MS             = 4.5 * 60 * 1000; // Apps Script stops a run at 6 minutes; stop cleanly before that

// Sheet column order — must match the header row in MEMBERS_SHEET_NAME.
// If your sheet already has different headers, reorder this array to match.
var SIGNUP_COLUMNS = [
  'Timestamp', 'First Name', 'Last Name', 'Email', 'At UoA',
  'UPI', 'Student ID (UoA)', 'Field (UoA)', 'Year (UoA)', 'Continuing Next Year', 'Paid (UoA)',
  'University (Other)', 'Student ID (Other)', 'Field (Other)', 'Year (Other)', 'Paid (Other)',
  'Phone', 'Membership', 'Promo Opt-In', 'Payment Status', 'Stripe PI', 'Graduation Year', 'Membership Year',
  'Submission ID', 'Welcome Email',
];


// ── One-time setup helper (run from editor to grant permissions, remember the sheet and create the triggers) ──
function setupOnce() {
  // Touch services to trigger OAuth consent so first real notify runs cleanly.
  MailApp.getRemainingDailyQuota();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', book().getId());
  checkLastColumns(getOrCreateMembersSheet());
  if (!hasTrigger('reconcilePayments')) ScriptApp.newTrigger('reconcilePayments').timeBased().everyDays(1).atHour(8).create();
  if (!hasTrigger('hourlyChores')) ScriptApp.newTrigger('hourlyChores').timeBased().everyHours(1).create();
  Logger.log('Permissions granted, daily payment check and hourly chores scheduled.');
}
// If the committee added columns of its own at the end of the sheet, sign-ups would be written into them.
function checkLastColumns(sheet) {
  var headers = sheet.getRange(1, 1, 1, SIGNUP_COLUMNS.length).getValues()[0];
  for (var i = SIGNUP_COLUMNS.length - 4; i < SIGNUP_COLUMNS.length; i++) {
    if (headerKey(headers[i]) !== headerKey(SIGNUP_COLUMNS[i])) {
      throw new Error('Do not deploy yet. Column ' + (i + 1) + ' of "' + MEMBERS_SHEET_NAME + '" is called "' + headers[i] +
        '" but the script needs it for "' + SIGNUP_COLUMNS[i] + '". Move your own columns further right, then run setupOnce again.');
    }
  }
}
function hasTrigger(name) {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === name; });
}

// The spreadsheet. A web app run can have no "active" one, so fall back to the id setupOnce stored.
function book() {
  var active = SpreadsheetApp.getActive();
  if (active) return active;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('No spreadsheet found. Add its id as the Script Property SHEET_ID.');
  return SpreadsheetApp.openById(id);
}

// Runs every hour. A blast is also carried on here, in daytime only, in case its own resume run died or
// found another one busy.
function hourlyChores() {
  try {
    sendWaitingWelcomes();
  } finally {
    var hour = Number(Utilities.formatDate(new Date(), 'Pacific/Auckland', 'H'));
    if (hour >= 9 && hour < 20) resumeNotifications();
  }
}


// ── Main entry point ─────────────────────────────────────────────────────────
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (!body || typeof body !== 'object') throw new SyntaxError('not a JSON object');

    // Route event-blast notify requests separately.
    // The web app URL is public (it ships inside the website bundle), so the
    // blast route MUST be authenticated — otherwise anyone could email every
    // opted-in member. Token lives in Script Properties, never in the repo.
    if (body.action === 'notify') {
      var expected = PropertiesService.getScriptProperties().getProperty('NOTIFY_TOKEN');
      if (!expected || body.token !== expected) {
        Logger.log('Rejected notify request (bad or missing token).');
        return jsonOut({ ok: false, error: 'Unauthorized.' });
      }
      return jsonOut(handleNotify(body.event));
    }

    if (body.formType === 'contact') {
      return jsonOut(withLock('sheet', function () { return handleContact(body); }));
    }
    return jsonOut(handleSignup(body));   // takes the lock itself, only around the sheet work
  } catch (err) {
    // Log the detail here; never echo internals back to the caller.
    Logger.log('doPost error: ' + err);
    // Junk that is not JSON will never work, so there is no point in retrying it.
    if (err instanceof SyntaxError) return jsonOut({ ok: false, error: 'Something went wrong.' });
    // Tell the committee, but never more than 3 times an hour.
    try {
      if (underCap('script-error', 3)) {
        alertCommittee('ALSA: the website script hit an error', String(err && err.stack || err));
      }
    } catch (alertErr) { Logger.log('Could not report the error: ' + alertErr); }
    // Probably a passing Google problem. The website treats a failure without `retry` as final.
    return jsonOut({ ok: false, retry: true, error: 'Something went wrong.' });
  }
}

// Run fn while holding a lock. 'sheet' guards the sheets, 'blast' guards event blasts. They must be two different
// locks: a blast runs for minutes and must not block sign-ups. The web app and its triggers all run as the owner,
// so the user lock is shared by every run. (The document lock is no use here: it can be null in a web app.)
function withLock(kind, fn) {
  var lock = kind === 'blast' ? LockService.getUserLock() : LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, retry: true, error: 'Busy, please try again in a moment.' };
  try { return fn(); } finally { lock.releaseLock(); }
}

// ── Membership sign-up ─────────────────────────────────────────────────────────
// clean(): coerce to string + cap length so a hostile client can't dump megabytes of junk (or non-string
// types) into the sheet. cell() additionally defuses spreadsheet formulas (a value starting with = + - @).
// The browser is never believed about money: "Paid" is only written after Stripe confirms the payment.
// Asking Stripe and sending email happen outside the lock, so a sign-up rush does not queue up behind them.
function handleSignup(body) {
  // Honeypot: a field people never see. Bots that fill it are told it worked and nothing is saved.
  // Not when there is a payment id: a browser's autofill may have filled it for someone who has paid.
  var piId = clean(body.stripePaymentIntentId, 60);
  if (clean(body.website, 200) && !piId) return { ok: true };

  var member = {
    firstName:  oneLine(body.firstName, 100),
    lastName:   oneLine(body.lastName, 100),
    email:      clean(body.email, 254),
    membership: clean(body.membership, 40),
  };
  if (!member.firstName || !isValidEmail(member.email)) {
    return { ok: false, error: 'Missing name or email.' };
  }

  var isFull = member.membership.toLowerCase().indexOf('full') >= 0;
  // Set when the person corrected their email after paying: the payment still carries the old address.
  var paidEmail = clean(body.paidEmail, 254).toLowerCase();
  if (!isValidEmail(paidEmail) || paidEmail === member.email.toLowerCase()) paidEmail = '';
  var unconfirmed = body.unconfirmed === true;   // sent before the browser knew whether the charge worked
  var paymentStatus = isFull ? 'Unverified' : 'Free';
  var check = null;

  if (isFull) {
    check = verifyStripePayment(piId, paidEmail || member.email);
    // An unconfirmed sign-up whose charge failed is normal, not something to bother the committee with.
    // Still being confirmed (a bank check open in another tab, say): keep it on the device and ask again later.
    if (unconfirmed && check.pending) return { ok: false, retry: true, error: 'The payment is not finished yet.' };
    if (unconfirmed && check.unpaid) return { ok: false, error: 'The payment did not go through.' };
    if (unconfirmed && check.status === 'unavailable') {
      return { ok: false, retry: true, error: 'The payment could not be checked yet.' };
    }
    if (check.status === 'rejected') {
      Logger.log('Full sign-up refused (' + check.reason + ') for ' + member.email);
      // Tell the committee. A flood of fakes is capped at 10 alerts an hour. If REAL members trigger it, Vercel's
      // STRIPE_SECRET_KEY and this script's are probably in different modes.
      if (underCap('refusal-alert', 10)) {
        alertCommittee('ALSA: a Full sign-up was refused',
          ['Refused: ' + check.reason, 'Name: ' + member.firstName + ' ' + member.lastName, 'Email: ' + member.email, 'Payment: ' + piId, '',
           'If this person really paid, check the payment in Stripe and add them to the sheet by hand. If several real members ' +
           'are refused, the STRIPE_SECRET_KEY in Vercel and in this script are probably one test and one live.'].join('\n'));
      }
      return { ok: false, error: 'Payment could not be verified.' };
    }
    if (check.status === 'verified') paymentStatus = 'Paid';
  }

  var wantsPromo = clean(body.promoOptIn, 5) === 'Yes';
  // The website sends the same id again when it retries, so a retry never makes a second row. Pages without one
  // get an id here, so that the row can always be found again.
  var submissionId = clean(body.submissionId, 60) || Utilities.getUuid();

  var saved = withLock('sheet', function () {
    var sheet = getOrCreateMembersSheet();
    var replaceRow = 0;
    // A Full sign-up is recognised by its payment (someone may go from Social to Full on the same page, with the
    // same submission id), a Social one by its submission id.
    var existing = findMemberRow(sheet, isFull ? piId : '', submissionId);
    if (existing && !isFull) return { ok: true, duplicate: true };
    if (existing) {
      var corrected = !!paidEmail && existing.email === paidEmail;
      // The daily payment check may have added a bare row before the member's details arrived: fill it in.
      var recovered = existing.status === 'Paid (recovered)';
      // They fixed their email after the first copy was saved: put the right details on the same row.
      var fixable = corrected && (existing.status === 'Paid' || existing.status === 'Unverified');
      if (check.status === 'verified' && (recovered || fixable)) {
        replaceRow = existing.row;
      } else if (check.status === 'unavailable' && (recovered || corrected)) {
        return { ok: false, retry: true, error: 'The payment could not be checked yet.' };   // else the new details are lost
      } else if (existing.email === member.email.toLowerCase()) {
        return { ok: true, duplicate: true };
      } else {
        Logger.log('Full sign-up refused: payment ' + piId + ' was already used.');
        return { ok: false, error: 'This payment has already been used.' };
      }
    }

    // Only confirmed members get the "you're in" email. "Sent" is written before sending, so that no other run
    // can send it as well.
    var welcome = isFull && paymentStatus !== 'Paid' ? '' : welcomeStatus(member.email, isFull);
    var row = buildMemberRow(body, member, {
      isFull: isFull, paymentStatus: paymentStatus, piId: piId, paidAt: check && check.created,
      paidEmail: paidEmail, promo: wantsPromo ? 'Pending' : 'No', submissionId: submissionId, welcome: welcome,
    });
    if (replaceRow) sheet.getRange(replaceRow, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
    return { ok: true, mayEmail: welcome === 'Sent' };
  });

  if (!saved.ok || saved.duplicate) return saved.duplicate ? { ok: true } : saved;

  // Stripe could not be asked (no key yet, outage). The member is saved and marked; tell the committee.
  if (isFull && paymentStatus !== 'Paid') {
    Logger.log('Could not verify payment ' + piId + ': ' + check.reason);
    if (underCap('unverified-alert', 5)) {
      alertCommittee('ALSA: check a Full membership payment by hand',
        member.firstName + ' ' + member.lastName + ' <' + member.email + '> signed up as a Full member with payment ' +
        piId + ', but the script could not confirm it with Stripe (' + check.reason + '). Check it in the Stripe dashboard. ' +
        'There may be more: look for "Unverified" in the Payment Status column.');
    }
  }
  if (saved.mayEmail) {
    sendWelcome(Object.assign({}, body, member, { promoPending: wantsPromo, year: nzYear(check && check.created) }),
      { piId: isFull ? piId : '', submissionId: submissionId }, function () { return 'Waiting'; });
  }
  return { ok: true };
}

// ── Welcome emails ────────────────────────────────────────────────────────────
// What to write in Welcome Email for a new row (call while holding the sheet lock). Paid members only need quota.
// Social sign-ups are free to make, so they are limited: one email per address per 10 minutes, an hourly cap and
// a bigger quota reserve. That way the form cannot flood somebody's inbox or burn the daily quota.
function welcomeStatus(email, isPaid) {
  var quota = MailApp.getRemainingDailyQuota();
  if (isPaid) return quota > QUOTA_HEADROOM ? 'Sent' : 'Waiting';
  if (!claim('confirm:' + email.toLowerCase(), 600)) return '';
  return quota > SOCIAL_QUOTA_RESERVE && underCap('confirm', CONFIRMATION_EMAILS_PER_HOUR) ? 'Sent' : 'Waiting';
}

// Send one welcome email whose row already says "Sent" (call without the lock). If sending throws, the row gets
// statusAfterError() instead. The row is looked up again, because rows may have moved in the meantime.
function sendWelcome(member, ids, statusAfterError) {
  try {
    sendConfirmationEmail(member);
  } catch (mailErr) {
    Logger.log('Confirmation email failed: ' + mailErr);
    try {
      withLock('sheet', function () {
        var sheet = getOrCreateMembersSheet();
        var found = findMemberRow(sheet, ids.piId, ids.submissionId);
        if (found) sheet.getRange(found.row, SIGNUP_COLUMNS.indexOf('Welcome Email') + 1).setValue(statusAfterError());
        return { ok: true };
      });
    } catch (err) { Logger.log('Could not mark the unsent welcome email: ' + err); }
  }
}

// Send welcome emails that had to wait for the hourly cap or the daily quota, paid members first.
function sendWaitingWelcomes() {
  var picked = [];
  withLock('sheet', function () {
    var sheet = getOrCreateMembersSheet();
    var waiting = sheet.getDataRange().getValues().map(function (values, i) { return memberFromRow(values, i + 1); })
      .filter(function (m) { return m.welcome === 'Waiting' && (m.status === 'Paid' || m.status === 'Free'); });
    var isPaid = function (m) { return m.status === 'Paid'; };
    waiting = waiting.filter(isPaid).concat(waiting.filter(function (m) { return !isPaid(m); }));
    var quota = MailApp.getRemainingDailyQuota();
    for (var i = 0; i < waiting.length && picked.length < WELCOME_BATCH; i++) {
      var left = quota - picked.length;
      if (left <= (isPaid(waiting[i]) ? QUOTA_HEADROOM : SOCIAL_QUOTA_RESERVE)) break;
      if (!isPaid(waiting[i])) {
        if (!claim('confirm:' + waiting[i].email, 600)) continue;   // this address just got one
        if (!underCap('confirm', CONFIRMATION_EMAILS_PER_HOUR)) break;
      }
      sheet.getRange(waiting[i].row, SIGNUP_COLUMNS.indexOf('Welcome Email') + 1).setValue('Sent');
      picked.push(waiting[i]);
    }
    return { ok: true };
  });
  picked.forEach(function (m) {
    sendWelcome({
      firstName: m.firstName, lastName: m.lastName, email: m.email, membership: m.membership, promoPending: m.promo === 'Pending', year: m.year,
    }, m, function () {
      // Out of quota is nobody's fault: try again later. Anything else is most likely a bad address.
      return MailApp.getRemainingDailyQuota() <= 0 ? 'Waiting' : 'Failed';
    });
  });
}

var PAID_WITH = ', paid with ';
// One row in SIGNUP_COLUMNS order. The server sets the time, the payment columns and the membership year.
function buildMemberRow(body, member, opts) {
  var paidLabel = !opts.isFull ? 'Social (Free)' : (/^Paid/.test(opts.paymentStatus) ? 'Yes (via website)'
    // keep the address they paid with, so the daily check can still match the payment to this row
    : 'Unverified' + (opts.paidEmail ? PAID_WITH + opts.paidEmail : ''));
  var atUoA = clean(body.atUoA, 10) === 'Yes';
  var now = nzTimestamp();
  return [
    now,
    cell(member.firstName),
    cell(member.lastName),
    cell(member.email),
    cell(clean(body.atUoA, 10)),
    cell(clean(body.upi, 30)),
    cell(clean(body.universityId, 30)),
    cell(clean(body.fieldUoA, 80)),
    cell(clean(body.yearUoA, 30)),
    cell(clean(body.continuingNextYear || body.continuing2027, 10)),   // old name kept for pages cached before the rename
    atUoA ? paidLabel : '',               // the server decides this, whatever the browser said
    cell(clean(body.universityOther, 100)),
    cell(clean(body.universityIdOther, 30)),
    cell(clean(body.fieldOther, 80)),
    cell(clean(body.yearOther, 30)),
    atUoA ? '' : paidLabel,
    cell(clean(body.phone, 30)),
    cell(member.membership),
    opts.promo,
    opts.paymentStatus,
    opts.isFull ? cell(opts.piId) : '',
    cell(clean(body.gradYear, 10)),       // UoA students
    nzYear(opts.paidAt),                  // the year the membership was bought
    cell(opts.submissionId || ''),
    opts.welcome || '',
  ];
}

// The New Zealand year of a Stripe time (seconds), or this year when there is none. A payment made on
// 31 December counts for that year even if the details arrive in January.
function nzYear(seconds) {
  return Utilities.formatDate(seconds ? new Date(seconds * 1000) : new Date(), 'Pacific/Auckland', 'yyyy');
}

// Ask Stripe (not the browser) whether this payment really happened. Returns
//   { status: 'verified', created }         paid, right amount, made for this email; created = when (seconds)
//   { status: 'rejected', reason, unpaid }  fake, unpaid (unpaid: true), wrong amount, or paid for someone else;
//                                           pending: true while the payment could still go through
//   { status: 'unavailable', reason }       Stripe could not be asked; the caller keeps the row but marks it
function verifyStripePayment(piId, email) {
  if (!/^pi_[A-Za-z0-9_]{8,}$/.test(piId)) return { status: 'rejected', reason: 'no valid payment id' };
  var key = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET_KEY');
  if (!key) return { status: 'unavailable', reason: 'STRIPE_SECRET_KEY script property is not set' };

  var res;
  try {
    res = UrlFetchApp.fetch('https://api.stripe.com/v1/payment_intents/' + encodeURIComponent(piId), {
      method: 'get', headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true,
    });
  } catch (err) {
    return { status: 'unavailable', reason: 'could not reach Stripe' };
  }
  var code = res.getResponseCode();
  if (code === 404) return { status: 'rejected', reason: 'Stripe has no such payment' };
  if (code !== 200) return { status: 'unavailable', reason: 'Stripe answered HTTP ' + code };

  var pi;
  try { pi = JSON.parse(res.getContentText()); } catch (err) { return { status: 'unavailable', reason: 'unreadable Stripe reply' }; }
  if (pi.status !== 'succeeded') return { status: 'rejected', reason: 'payment status is ' + pi.status, unpaid: true, pending: !/^(requires_payment_method|canceled)$/.test(pi.status) };
  if (pi.currency !== MEMBERSHIP_CURRENCY || pi.amount_received !== MEMBERSHIP_AMOUNT_CENTS) {
    return { status: 'rejected', reason: 'wrong amount or currency' };
  }
  if (!pi.metadata || pi.metadata.product !== 'full-membership') return { status: 'rejected', reason: 'not a membership payment' };
  var paidFor = String(pi.metadata.email || '').toLowerCase();
  if (paidFor && paidFor !== email.toLowerCase()) return { status: 'rejected', reason: 'payment was made for another email' };
  return { status: 'verified', created: pi.created };
}

// A Members row as an object. Sheets may hand back numbers, and older rows may show the protecting apostrophe.
function memberFromRow(values, rowNumber) {
  function get(name) { return String(values[SIGNUP_COLUMNS.indexOf(name)]).replace(/^'/, ''); }
  return {
    row: rowNumber,
    firstName: get('First Name'), lastName: get('Last Name'), email: get('Email').trim().toLowerCase(),
    membership: get('Membership'), promo: get('Promo Opt-In'), status: get('Payment Status'), piId: get('Stripe PI'),
    year: get('Membership Year'), submissionId: get('Submission ID'), welcome: get('Welcome Email'),
    paidColumn: get('At UoA') === 'Yes' ? 'Paid (UoA)' : 'Paid (Other)',
    paidLabel: get(get('At UoA') === 'Yes' ? 'Paid (UoA)' : 'Paid (Other)'),
  };
}

// Find a member's row by payment id, or by submission id when there is no payment. One payment buys one
// membership, so a payment id is on one row at most.
function findMemberRow(sheet, piId, submissionId) {
  if (!piId && !submissionId) return null;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var member = memberFromRow(data[i], i + 1);
    if (piId ? member.piId === piId : (!member.piId && member.submissionId === submissionId)) return member;
  }
  return null;
}

// ── Small send-limit helpers ──
// claim(): true the first time a key is seen within `seconds`, false after that.
function claim(key, seconds) {
  var cache = CacheService.getScriptCache();
  if (cache.get(key)) return false;
  cache.put(key, '1', seconds);
  return true;
}
// underCap(): counts uses per clock hour; false once `cap` is reached. Kept in Script Properties because Google
// may empty the cache at any time. Each cap has one property ("hour:count") that is overwritten, so they never pile up.
function underCap(name, cap) {
  var props = PropertiesService.getScriptProperties();
  var hour = String(Math.floor(Date.now() / 3600000));
  var saved = String(props.getProperty('CAP_' + name) || '').split(':');
  var used = saved[0] === hour ? Number(saved[1]) || 0 : 0;
  if (used >= cap) return false;
  props.setProperty('CAP_' + name, hour + ':' + (used + 1));
  return true;
}

function alertCommittee(subject, text) {
  try {
    MailApp.sendEmail({ to: REPLY_TO, subject: subject, body: text, name: FROM_NAME });
  } catch (err) {
    Logger.log('Committee alert failed: ' + err);
  }
}

// Coerce any incoming value to a trimmed, length-capped string.
function clean(value, maxLen) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLen);
}

// Like clean(), for values that end up in an email subject or a single cell: line breaks become spaces.
function oneLine(value, maxLen) {
  return clean(String(value == null ? '' : value).replace(/[\r\n]+/g, ' '), maxLen);
}

// A value starting with = + - @ (or a tab / carriage return) is read by Sheets as a formula. Prefixing an
// apostrophe stores it as plain text instead. The same goes for a leading zero (phone numbers, student IDs),
// which Sheets would drop by turning the value into a number. Use for every text cell that comes from the browser.
function cell(value) {
  return /^([=+\-@\t\r]|0\d)/.test(value) ? "'" + value : value;
}

// No comma or semicolon: MailApp's `to` accepts a list, so "a@b.co,c@d.co" must not pass.
function isValidEmail(email) {
  return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(email);
}

// "2026-06-05 15:04:05" in New Zealand time, regardless of the visitor's clock or the script's time zone.
function nzTimestamp() {
  return Utilities.formatDate(new Date(), 'Pacific/Auckland', 'yyyy-MM-dd HH:mm:ss');
}

// ── Contact form ──────────────────────────────────────────────────────────────
// Stores the message on its own sheet and forwards it to the committee inbox. The sender's address is
// the reply-to, so "Reply" answers them. Nothing is sent to the sender (no welcome email).
function handleContact(body) {
  if (clean(body.website, 200)) return { ok: true };   // honeypot, see handleSignup
  var name    = oneLine(body.name, 80);
  var email   = clean(body.email, 254);
  var message = clean(body.message, 2000);
  if (!name || !message || !isValidEmail(email)) return { ok: false, error: 'Missing name, email or message.' };
  // one message a minute per sender and a global hourly cap: the committee inbox is not a free relay
  if (!claim('contact:' + email.toLowerCase(), 60) || !underCap('contact', CONTACT_MESSAGES_PER_HOUR)) {
    return { ok: false, error: 'Too many messages. Please try again later.' };
  }

  try {
    getOrCreateSheet(CONTACT_SHEET, ['Timestamp', 'Name', 'Email', 'Message'])
      .appendRow([nzTimestamp(), cell(name), cell(email), cell(message)]);
  } catch (err) {
    CacheService.getScriptCache().remove('contact:' + email.toLowerCase());   // the website will retry: let it through
    throw err;
  }

  try {
    MailApp.sendEmail({
      to: REPLY_TO,
      replyTo: email,
      name: FROM_NAME,
      subject: 'Website message from ' + name,
      body: message + '\n\n- ' + name + ' <' + email + '>',
    });
  } catch (mailErr) {
    Logger.log('Contact email failed: ' + mailErr);
  }
  return { ok: true };
}

// ── GET: the version line, plus the confirm and unsubscribe links in emails ────────
// A plain visit shows which version of this file is deployed (see `npm run verify-script`).
// Links carry a signature so nobody can confirm or unsubscribe an address they did not receive the email for.
// The first visit only shows a button: mail scanners open links, and must not change anything by doing so.
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.a !== 'confirm' && p.a !== 'unsubscribe') {
    return ContentService.createTextOutput('ALSA Apps Script is running. Version ' + SCRIPT_VERSION);
  }
  var email = String(p.e || '').trim().toLowerCase();
  if (!isValidEmail(email) || p.s !== signature(p.a, email)) {
    return page('That link did not work', 'Reply to any ALSA email and we will sort it out.');
  }
  if (p.go !== '1') {
    var label = p.a === 'confirm' ? 'Yes, email me about events' : 'Unsubscribe me';
    return page(p.a === 'confirm' ? 'Confirm event emails' : 'Stop event emails', escapeHtml(email),
      '<a target="_top" href="' + escapeHtml(emailLink(p.a, email) + '&go=1') + '" ' +
      'style="display:inline-block;padding:14px 28px;background:#f5b800;color:#0d2660;border-radius:12px;font-weight:700;text-decoration:none">' +
      label + '</a>');
  }
  var done = withLock('sheet', function () {
    if (p.a === 'confirm') { confirmPromo(email); return { ok: true }; }
    unsubscribe(email);
    return { ok: true };
  });
  if (!done.ok) return page('Busy', 'Please open the link again in a minute.');
  return p.a === 'confirm'
    ? page('You are on the list', 'We will email you when a new event is announced.')
    : page('You are unsubscribed', 'You will not get any more event emails.');
}

function page(title, text, extraHtml) {
  return HtmlService.createHtmlOutput(
    '<div style="font-family:Helvetica,Arial,sans-serif;color:#0d2660;max-width:420px;margin:60px auto;padding:0 20px;text-align:center">' +
    '<h2>' + title + '</h2><p>' + text + '</p>' + (extraHtml || '') + '</div>')
    .setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// A secret only this script knows, made the first time it is needed.
function linkSecret() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('LINK_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('LINK_SECRET', secret);
  }
  return secret;
}
function signature(action, email) {
  return Utilities.computeHmacSha256Signature(action + '|' + email.toLowerCase(), linkSecret())
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 32);
}
function emailLink(action, email) {
  var address = String(email).trim().toLowerCase();
  return WEB_APP_URL + '?a=' + action + '&e=' + encodeURIComponent(address) + '&s=' + signature(action, address);
}

// Set Promo Opt-In on every row for this address.
function setPromo(email, value) {
  var sheet = book().getSheetByName(MEMBERS_SHEET_NAME);
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();
  var headers = data[0].map(headerKey);
  var emailCol = headers.indexOf('email');
  var optCol = headers.indexOf('promooptin');
  if (emailCol < 0 || optCol < 0) return;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][emailCol]).trim().toLowerCase() === email) {
      sheet.getRange(i + 1, optCol + 1).setValue(value);
    }
  }
}
// The link is signed, so this really is the person: "Yes" replaces any value, also after unsubscribing.
function confirmPromo(email) {
  setPromo(email, 'Yes');
  var sheet = book().getSheetByName(UNSUBSCRIBED_SHEET);
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]).trim().toLowerCase() === email) sheet.deleteRows(i + 1, 1);
  }
}
function unsubscribe(email) {
  setPromo(email, 'No');
  var sheet = getOrCreateSheet(UNSUBSCRIBED_SHEET, ['Email', 'When']);
  if (!unsubscribedEmails()[email]) sheet.appendRow([cell(email), nzTimestamp()]);
}
function unsubscribedEmails() {
  var sheet = book().getSheetByName(UNSUBSCRIBED_SHEET);
  var out = {};
  if (!sheet) return out;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) out[String(data[i][0]).replace(/^'/, '').trim().toLowerCase()] = true;
  return out;
}
function headerKey(h) { return String(h).toLowerCase().replace(/[^a-z0-9]/g, ''); }

function getOrCreateSheet(name, headers) {
  var ss = book();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    growGrid(sheet, 1, headers.length);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}


// ── Daily payment check ───────────────────────────────────────────────────────
// Compares Stripe with the Members sheet, so money and members cannot drift apart:
//   • a payment with no row (the page was closed before the details arrived) gets a row, marked "Paid (recovered)",
//     unless the committee deleted its row or the same person already paid this year (then: one note to refund it)
//   • an "Unverified" row whose payment really succeeded becomes "Paid" and gets its welcome email
//   • a refunded, part refunded or disputed payment is marked on its row
// setupOnce() schedules it every morning. It needs the STRIPE_SECRET_KEY property.
var RECONCILE_DAYS = 60;

function reconcilePayments() {
  var key = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET_KEY');
  if (!key) { Logger.log('reconcilePayments: no STRIPE_SECRET_KEY'); return; }
  var payments;
  try {
    payments = listPayments(key);
  } catch (err) {
    alertCommittee('ALSA: the daily payment check could not read Stripe',
      String(err) + '\n\nThe restricted key needs "Read" on PaymentIntents and Charges.');
    return;
  }
  var notes = [];
  var result = withLock('sheet', function () {
    var sheet = getOrCreateMembersSheet();
    // Read once: a read per payment would hold the lock long enough to block sign-ups.
    var members = sheet.getDataRange().getValues().slice(1).map(function (values, i) { return memberFromRow(values, i + 2); });
    var byPayment = {};
    members.forEach(function (m) { if (m.piId) byPayment[m.piId] = m; });
    var seenSheet = getOrCreateSheet(PAYMENTS_SEEN_SHEET, ['Payment ID']);
    var seen = {};
    seenSheet.getDataRange().getValues().forEach(function (r) { seen[r[0]] = true; });
    var newIds = [];
    function markSeen(id) { if (!seen[id]) { seen[id] = true; newIds.push([id]); } }

    // Payments that have a row go first, so the others are compared with up-to-date rows.
    payments.forEach(function (pi) {
      if (!byPayment[pi.id]) return;
      updatePaidRow(sheet, byPayment[pi.id], pi, notes);
      markSeen(pi.id);
    });
    payments.forEach(function (pi) {
      if (byPayment[pi.id] || seen[pi.id]) return;   // seen but no row: the committee deleted it on purpose
      if (addMissingRow(sheet, members, pi, notes)) markSeen(pi.id);
    });
    if (newIds.length) {
      var start = seenSheet.getLastRow() + 1;
      growGrid(seenSheet, start + newIds.length - 1, 1);
      seenSheet.getRange(start, 1, newIds.length, 1).setValues(newIds);
    }
    return { ok: true };
  });
  if (!result.ok) return;
  if (notes.length) alertCommittee('ALSA: payment check found ' + notes.length + ' thing(s) to look at', notes.join('\n'));
  sendWaitingWelcomes();
}

function listPayments(key) {
  var since = Math.floor(Date.now() / 1000) - RECONCILE_DAYS * 86400;
  var all = [];
  var after = '';
  for (var pageNo = 0; pageNo < 20; pageNo++) {
    var res = UrlFetchApp.fetch('https://api.stripe.com/v1/payment_intents?limit=100&created%5Bgte%5D=' + since +   // UrlFetchApp refuses [ ]
      '&expand%5B%5D=data.latest_charge' + (after ? '&starting_after=' + after : ''),
      { method: 'get', headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Stripe answered HTTP ' + res.getResponseCode());
    var body = JSON.parse(res.getContentText());
    all = all.concat(body.data || []);
    if (!body.has_more || !body.data.length) break;
    after = body.data[body.data.length - 1].id;
  }
  return all.filter(function (pi) {
    return pi.status === 'succeeded' && pi.currency === MEMBERSHIP_CURRENCY &&
      pi.amount_received === MEMBERSHIP_AMOUNT_CENTS && pi.metadata && pi.metadata.product === 'full-membership';
  });
}

function problemWith(pi) {
  var charge = pi.latest_charge || {};
  if (charge.disputed) return 'Disputed';
  if (charge.refunded) return 'Refunded';
  return charge.amount_refunded > 0 ? 'Part refunded' : '';
}

// Bring the row of a payment up to date with Stripe.
function updatePaidRow(sheet, member, pi, notes) {
  function set(column, value) { sheet.getRange(member.row, SIGNUP_COLUMNS.indexOf(column) + 1).setValue(value); }
  var bad = problemWith(pi);
  if (bad) {
    if (member.paidLabel !== bad) set(member.paidColumn, bad);
    if (member.status !== bad) {
      set('Payment Status', bad);
      notes.push(bad + ': ' + member.email + ' (' + pi.id + ', row ' + member.row + ')');
    }
    member.status = bad;
    return;
  }
  var paidFor = String(pi.metadata.email || '').toLowerCase();
  var paidWith = member.paidLabel.split(PAID_WITH)[1] || member.email;   // see buildMemberRow
  if (member.status === 'Unverified' && (!paidFor || paidFor === paidWith)) {
    set('Payment Status', 'Paid');
    set(member.paidColumn, 'Yes (via website)');
    set('Membership Year', nzYear(pi.created));
    set('Welcome Email', 'Waiting');   // sent by sendWaitingWelcomes at the end of the check
    member.status = 'Paid';
    member.year = nzYear(pi.created);
  }
}

// A payment with no row. Returns true once it has been dealt with.
function addMissingRow(sheet, members, pi, notes) {
  // Give the browser an hour to deliver the details itself before stepping in.
  if (problemWith(pi) || pi.created > Date.now() / 1000 - 3600) return false;
  var billing = (pi.latest_charge || {}).billing_details || {};
  var email = String(pi.metadata.email || billing.email || '').toLowerCase();
  var year = nzYear(pi.created);
  var who = (billing.name || '?') + ' <' + (email || '?') + '> (' + pi.id + ')';
  if (email && members.some(function (m) { return m.email === email && m.year === year && /^Paid/.test(m.status); })) {
    notes.push('Looks like a double payment to refund: ' + who + '. This person already has a paid row for ' + year + ', so no row was added.');
    return true;
  }
  var names = String(billing.name || '').trim().split(/\s+/);
  var member = { firstName: oneLine(names.shift(), 100), lastName: oneLine(names.join(' '), 100), email: email, membership: 'Full Member' };
  var newRow = buildMemberRow({}, member, { isFull: true, paymentStatus: 'Paid (recovered)', piId: pi.id, promo: 'No', paidAt: pi.created });
  sheet.appendRow(newRow);
  members.push(memberFromRow(newRow, 0));
  notes.push('Paid but never signed up: ' + who + '. A row was added; ask them for their other details.');
  return true;
}

// Run by hand, once, after upgrading from a version before 2026-12-23 (those believed the browser). Asks Stripe
// about every "Paid" row and emails the committee the ones it does not confirm. Changes nothing in the sheet.
function checkPaidRows() {
  var rows = getOrCreateMembersSheet().getDataRange().getValues();
  var problems = [];
  var checked = 0;
  for (var i = 1; i < rows.length; i++) {
    var member = memberFromRow(rows[i], i + 1);
    if (member.status !== 'Paid') continue;
    var check = verifyStripePayment(member.piId, member.email);
    if (check.status === 'unavailable') {
      throw new Error('Stopped at row ' + member.row + ', nothing was changed or emailed: ' + check.reason + '. Fix that and run checkPaidRows again.');
    }
    checked++;
    if (check.status === 'rejected') {
      problems.push('Row ' + member.row + ': ' + member.firstName + ' ' + member.lastName + ' <' + member.email + '> ' +
        (member.piId || '(no payment id)') + ': ' + check.reason);
    }
  }
  Logger.log('Checked ' + checked + ' Paid rows, ' + problems.length + ' not confirmed by Stripe.\n' + problems.join('\n'));
  if (problems.length) {
    alertCommittee('ALSA: ' + problems.length + ' "Paid" row(s) that Stripe does not confirm',
      problems.join('\n') + '\n\nNothing was changed. Look at each one before you act: a member added by hand, or whose email was ' +
      'corrected after paying, is also listed here.');
  }
}


// ── Members sheet ─────────────────────────────────────────────────────────────
function getOrCreateMembersSheet() {
  var sheet = getOrCreateSheet(MEMBERS_SHEET_NAME, SIGNUP_COLUMNS);
  // a sheet made by an older copy of this script: make room for the newer columns at the end and name them
  growGrid(sheet, 1, SIGNUP_COLUMNS.length);
  var first = SIGNUP_COLUMNS.length - 3;
  sheet.getRange(1, first, 1, 4).getValues()[0].forEach(function (name, i) {
    if (!name) sheet.getRange(1, first + i).setValue(SIGNUP_COLUMNS[first + i - 1]).setFontWeight('bold');
  });
  return sheet;
}

// getRange() fails outside the grid, so add rows or columns first when there are too few.
function growGrid(sheet, rows, columns) {
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  if (sheet.getMaxColumns() < columns) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns - sheet.getMaxColumns());
}


// ── Confirmation email ────────────────────────────────────────────────────────
function sendConfirmationEmail(data) {
  var firstName = data.firstName || 'there';
  var isFull    = (data.membership || '').toLowerCase().indexOf('full') >= 0;
  var subject   = "You're in, " + firstName + "! Welcome to ALSA \uD83E\uDD81";

  MailApp.sendEmail({
    to:       data.email,
    subject:  subject,
    htmlBody: renderConfirmationHtml(data, firstName, isFull),
    body:     renderConfirmationPlain(data, firstName, isFull),
    name:     FROM_NAME,
    replyTo:  REPLY_TO,
  });
}

// A Full membership runs from the day it was paid until 31 December of that year.
function membershipEnds(data) {
  return '31 December ' + (data.year || nzYear());
}

function renderConfirmationHtml(data, firstName, isFull) {
  var fullName      = escapeHtml((data.firstName || '') + ' ' + (data.lastName || ''));
  var logoUrl       = SITE_URL + '/logo-lion.png';
  var memberBadge   = isFull
    ? '<span style="display:inline-block;padding:4px 14px;background:linear-gradient(135deg,#ffd24a,#d99a00);color:#0d2660;border-radius:20px;font-size:12px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase">Full Member</span>'
    : '<span style="display:inline-block;padding:4px 14px;background:#e8edf8;color:#0d2660;border-radius:20px;font-size:12px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase">Social Member</span>';

  var paymentBlock = isFull
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0">' +
      '<tr><td style="background:#fffbea;border:1px solid #f5d800;border-radius:12px;padding:18px 22px">' +
      '<p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#8a6a00;text-transform:uppercase;letter-spacing:0.5px">Payment received</p>' +
      '<p style="margin:0;font-size:15px;color:#5a4500">Your NZD $10 membership fee has been processed through Stripe. A receipt from Stripe will arrive in your inbox separately. Your Full membership runs until ' + membershipEnds(data) + '.</p>' +
      '</td></tr></table>'
    : '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0">' +
      '<tr><td style="background:#f0f4ff;border:1px solid #c7d4f5;border-radius:12px;padding:18px 22px">' +
      '<p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#2a45a0;text-transform:uppercase;letter-spacing:0.5px">All good, no payment needed</p>' +
      '<p style="margin:0;font-size:15px;color:#2a45a0">Social Membership is completely free. You are officially part of the community.</p>' +
      '</td></tr></table>';

  return '<!DOCTYPE html>' +
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">' +
    '<title>Welcome to ALSA</title></head>' +
    '<body style="margin:0;padding:0;background:#edf0f8;font-family:Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">' +

    // Outer wrapper
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#edf0f8">' +
    '<tr><td align="center" style="padding:40px 16px 48px">' +

    // Email card
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%">' +

    // ── Logo strip (navy) ──────────────────────────────────────────────────
    '<tr><td align="center" style="background:#0d2660;padding:28px 40px;border-radius:16px 16px 0 0">' +
    '<table role="presentation" cellspacing="0" cellpadding="0"><tr>' +
    '<td valign="middle" style="padding-right:14px">' +
    '<img src="' + logoUrl + '" width="44" height="44" alt="ALSA Lion" style="display:block;border:0;width:44px;height:44px;object-fit:contain" />' +
    '</td>' +
    '<td valign="middle">' +
    '<div style="font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:#f5b800;line-height:1">ALSA Auckland</div>' +
    '<div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(255,255,255,0.5);margin-top:3px">Auckland Lankan Students Association</div>' +
    '</td>' +
    '</tr></table>' +
    '</td></tr>' +

    // ── Gold divider line ──────────────────────────────────────────────────
    '<tr><td style="background:linear-gradient(90deg,#f5b800 0%,#ffd24a 50%,#f5b800 100%);height:3px;font-size:0;line-height:0">&nbsp;</td></tr>' +

    // ── Hero section ───────────────────────────────────────────────────────
    '<tr><td style="background:linear-gradient(160deg,#0d2660 0%,#0f3080 60%,#1a4099 100%);padding:44px 40px 40px">' +
    '<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:rgba(245,184,0,0.75)">Membership Confirmed</p>' +
    '<h1 style="margin:0;font-family:Georgia,\'Times New Roman\',serif;font-size:34px;font-weight:700;line-height:1.2;color:#ffffff">You\'re officially part<br>of the family, ' + escapeHtml(firstName) + '.</h1>' +
    '</td></tr>' +

    // ── White body ─────────────────────────────────────────────────────────
    '<tr><td style="background:#ffffff;padding:40px 40px 8px">' +

    '<p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#1a2540">Hey ' + escapeHtml(firstName) + ',</p>' +
    '<p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#1a2540">Your membership is confirmed and we are genuinely stoked to have you with us. ALSA has been bringing Auckland\'s Sri Lankan students together since 2020 and this year is shaping up to be the best one yet. Glad you made it.</p>' +

    // Membership detail card
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:32px 0 0;border:1.5px solid #e2e8f0;border-radius:14px;overflow:hidden">' +
    '<tr><td style="background:#f8f9fc;padding:14px 20px;border-bottom:1.5px solid #e2e8f0">' +
    '<p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#8898aa">Your membership details</p>' +
    '</td></tr>' +
    '<tr><td style="padding:0 20px">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' +

    '<tr><td style="padding:16px 0;border-bottom:1px solid #f0f2f8;width:110px;font-size:13px;font-weight:700;color:#8898aa;text-transform:uppercase;letter-spacing:0.5px;vertical-align:top">Name</td>' +
    '<td style="padding:16px 0;border-bottom:1px solid #f0f2f8;font-size:15px;color:#1a2540;font-weight:600">' + fullName + '</td></tr>' +

    '<tr><td style="padding:16px 0;border-bottom:1px solid #f0f2f8;font-size:13px;font-weight:700;color:#8898aa;text-transform:uppercase;letter-spacing:0.5px;vertical-align:top">Email</td>' +
    '<td style="padding:16px 0;border-bottom:1px solid #f0f2f8;font-size:15px;color:#1a2540">' + escapeHtml(data.email || '') + '</td></tr>' +

    '<tr><td style="padding:16px 0;font-size:13px;font-weight:700;color:#8898aa;text-transform:uppercase;letter-spacing:0.5px;vertical-align:middle">Tier</td>' +
    '<td style="padding:16px 0;vertical-align:middle">' + memberBadge + '</td></tr>' +

    '</table></td></tr></table>' +

    paymentBlock +

    (data.promoPending
      ? '<p style="margin:0 0 12px;font-size:16px;line-height:1.7;color:#1a2540"><strong>One more step:</strong> you asked for event emails. ' +
        'Please confirm that this was you.</p><p style="margin:0 0 28px"><a href="' + escapeHtml(emailLink('confirm', data.email)) +
        '" style="display:inline-block;padding:12px 24px;background:#0d2660;color:#ffffff;border-radius:10px;font-weight:700;text-decoration:none">' +
        'Yes, email me about events</a></p>'
      : '') +

    '<p style="margin:0 0 32px;font-size:16px;line-height:1.7;color:#1a2540">We have got a packed calendar this year with cultural events, sport, social nights and everything in between. Keep an eye on your inbox and on our Instagram for what is coming up next.</p>' +

    // CTA button
    '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 40px">' +
    '<tr><td align="center" style="border-radius:12px;background:linear-gradient(135deg,#ffd24a 0%,#f5b800 55%,#d99a00 100%)">' +
    '<a href="' + escapeHtml(SITE_URL) + '" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#0d2660;text-decoration:none;letter-spacing:0.3px;border-radius:12px">See what\'s coming up \u2192</a>' +
    '</td></tr></table>' +

    '</td></tr>' +

    // ── Footer ─────────────────────────────────────────────────────────────
    '<tr><td style="background:#f8f9fc;padding:28px 40px 32px;border-top:1.5px solid #e2e8f0;border-radius:0 0 16px 16px">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>' +
    '<td style="font-size:13px;color:#8898aa;line-height:1.65">' +
    '<p style="margin:0 0 6px">Any questions at all, just hit reply. We actually read them.</p>' +
    '<p style="margin:0 0 16px">See you at the next event!</p>' +
    '<p style="margin:0;font-weight:700;color:#4a5568">The ALSA Team</p>' +
    '</td>' +
    '<td align="right" valign="top">' +
    '<img src="' + logoUrl + '" width="36" height="36" alt="ALSA" style="display:block;border:0;opacity:0.35" />' +
    '</td>' +
    '</tr></table>' +
    '<p style="margin:20px 0 0;font-size:11px;color:#b0bcd0;line-height:1.6">' +
    'You received this because you signed up through <a href="' + escapeHtml(SITE_URL) + '" style="color:#b0bcd0">' + SITE_URL + '</a>. ' +
    '<a href="' + escapeHtml(emailLink('unsubscribe', data.email)) + '" style="color:#b0bcd0">Stop event emails</a>.' +
    '</p>' +
    '</td></tr>' +

    '</table>' + // email card
    '</td></tr></table>' + // outer wrapper
    '</body></html>';
}

function renderConfirmationPlain(data, firstName, isFull) {
  var fullName = (data.firstName || '') + ' ' + (data.lastName || '');
  var lines = [
    "You're in, " + firstName + "! Welcome to ALSA.",
    '',
    'Hey ' + firstName + ',',
    '',
    'Your membership is confirmed and we are genuinely stoked to have you with us. ALSA has been bringing Auckland\'s Sri Lankan students together since 2020 and this year is shaping up to be the best one yet.',
    '',
    'YOUR MEMBERSHIP DETAILS',
    'Name:       ' + fullName,
    'Email:      ' + (data.email || ''),
    'Membership: ' + (isFull ? 'Full Member (NZD $10, until ' + membershipEnds(data) + ')' : 'Social Member (Free)'),
    '',
    isFull
      ? 'Your NZD $10 membership fee has been processed through Stripe. A receipt from Stripe will arrive in your inbox separately.'
      : 'Social Membership is completely free. You are officially part of the community.',
    '',
    data.promoPending ? 'You asked for event emails. Confirm that this was you: ' + emailLink('confirm', data.email) + '\n' : '',
    'We have got a packed calendar this year with cultural events, sport, social nights and everything in between. Keep an eye on your inbox.',
    '',
    'See what\'s coming up: ' + SITE_URL,
    '',
    'Any questions, just hit reply. We actually read them.',
    'See you at the next event!',
    '',
    'The ALSA Team',
    SITE_URL,
    '',
    'You received this because you signed up at ' + SITE_URL + '.',
    'Stop event emails: ' + emailLink('unsubscribe', data.email),
  ];
  return lines.join('\n');
}


// ── Notify entry point ──────────────────────────────────────────────────────
// Only one blast can run at a time (the 'blast' lock). The people to email are written to the queue sheet first
// (a single cell cannot hold a long list), and progress is saved every BLAST_CHECKPOINT_EVERY emails, so a
// crash or timeout does not make the next run start again, and addresses that bounce are recorded.
function handleNotify(event) {
  if (!event || !event.id) return { ok: false, error: 'event.id required' };
  return withLock('blast', function () { return runNotify(event); });
}

function runNotify(event) {
  var sheet = getOrCreateNotificationsSheet();
  var existing = findNotificationRow(sheet, event.id);

  if (existing && existing.status === 'complete') {
    return { ok: true, status: 'duplicate', eventId: event.id, message: 'Already sent for this event id.',
             failed: parseList(existing.failedJson) };
  }

  var queue;
  var next = 0;
  var total;
  var alreadySent = 0;
  var startedAt = new Date();
  var failed = [];

  if (existing && existing.status === 'partial') {
    var parsed = JSON.parse(existing.queueJson);
    total = existing.total;
    alreadySent = existing.sent;
    startedAt = existing.startedAt || startedAt;
    failed = parseList(existing.failedJson);
    if (parsed.recipients) {
      // left behind by an older copy of this script, which kept the list in the cell
      enqueue(event.id, parsed.recipients);
      queue = parsed.recipients;
    } else {
      queue = readQueue(event.id);
      next = parsed.next || 0;
    }
  } else {
    queue = readQueue(event.id);       // a run that died before saving its first progress
    if (!queue.length) {
      queue = getOptedInMembers();
      enqueue(event.id, queue);
    }
    total = queue.length;
    if (queue.length === 0) {
      writeNotificationRow(sheet, event.id, {
        title: event.title || '', total: 0, sent: 0, status: 'complete',
        queueJson: '', startedAt: startedAt, completedAt: new Date(), failedJson: '[]',
      });
      return { ok: true, status: 'complete', sent: 0, total: 0, message: 'No opted-in members.' };
    }
  }

  var sentThisRun = 0;
  function save(status, position) {
    writeNotificationRow(sheet, event.id, {
      title: event.title || '', total: total, sent: alreadySent + sentThisRun, status: status,
      queueJson: status === 'complete' ? '' : JSON.stringify({ event: event, next: position }),
      startedAt: startedAt, completedAt: status === 'complete' ? new Date() : '',
      failedJson: JSON.stringify(failed.slice(-500)),   // keeps the cell under its size limit
    });
    SpreadsheetApp.flush();   // write it now: a run that is killed loses changes that are still waiting
  }
  save('partial', next);

  var canSend = Math.max(0, MailApp.getRemainingDailyQuota() - QUOTA_HEADROOM);
  var stopAt = Math.min(queue.length, next + canSend);
  var skip = unsubscribedEmails();   // someone may have unsubscribed since the list was made
  var runStarted = Date.now();
  var i = next;
  for (; i < stopAt; i++) {
    if (Date.now() - runStarted > BLAST_MAX_RUN_MS) break;   // out of time: save and resume later
    if (!skip[queue[i].email]) {
      try {
        sendEventEmail(queue[i], event);
        sentThisRun++;
      } catch (err) {
        Logger.log('Failed to send to ' + queue[i].email + ': ' + err);
        if (MailApp.getRemainingDailyQuota() <= 0) break;   // out of quota, not a bad address: this person is first next time
        failed.push(queue[i].email);
      }
    }
    if ((i + 1 - next) % BLAST_CHECKPOINT_EVERY === 0) {
      save('partial', i + 1);
      skip = unsubscribedEmails();
    }
  }

  var remaining = queue.length - i;
  if (remaining > 0) {
    save('partial', i);
    scheduleResumeTrigger();
    return {
      ok: true, status: 'partial', eventId: event.id,
      sentThisRun: sentThisRun,
      sentTotal: alreadySent + sentThisRun,
      remaining: remaining,
      total: total,
      failed: failed,
      message: 'Sent ' + sentThisRun + ' now, ' + remaining + ' queued. The script carries on by itself between 9:00 and 20:00 (NZ time).',
    };
  }

  save('complete', i);
  clearQueue(event.id);
  return {
    ok: true, status: 'complete', eventId: event.id,
    sent: alreadySent + sentThisRun, total: total, failed: failed,
  };
}

var QUEUE_HEADERS = ['eventId', 'email', 'firstName'];
function enqueue(eventId, people) {
  if (!people.length) return;
  var sheet = getOrCreateSheet(QUEUE_SHEET, QUEUE_HEADERS);
  var rows = people.map(function (p) { return [eventId, cell(p.email), cell(p.firstName || '')]; });
  var start = sheet.getLastRow() + 1;
  growGrid(sheet, start + rows.length - 1, QUEUE_HEADERS.length);
  sheet.getRange(start, 1, rows.length, QUEUE_HEADERS.length).setValues(rows);
}
function readQueue(eventId) {
  var sheet = book().getSheetByName(QUEUE_SHEET);
  if (!sheet) return [];
  return sheet.getDataRange().getValues()
    .filter(function (r, i) { return i > 0 && r[0] === eventId; })
    .map(function (r) { return { email: String(r[1]).replace(/^'/, ''), firstName: String(r[2]).replace(/^'/, '') }; });
}
// An event's rows were written in one block, so they are emptied in one block. Emptied, not deleted: Sheets
// refuses to delete every row below the header. Blank rows left between two events match no event id.
function clearQueue(eventId) {
  var sheet = book().getSheetByName(QUEUE_SHEET);
  if (!sheet) return;
  var ids = sheet.getDataRange().getValues().map(function (r) { return r[0]; });
  var first = ids.indexOf(eventId);
  if (first > 0) sheet.getRange(first + 1, 1, ids.lastIndexOf(eventId) - first + 1, QUEUE_HEADERS.length).clearContent();
}

function parseList(json) {
  try { var v = JSON.parse(json || '[]'); return Array.isArray(v) ? v : []; } catch (err) { return []; }
}


// ── Resume trigger (drains partial notifications next morning; hourlyChores is the safety net) ───────────────
function scheduleResumeTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'resumeNotifications') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  var next = new Date();
  next.setDate(next.getDate() + 1);
  next.setHours(NEXT_DAY_HOUR_NZ, 0, 0, 0);
  ScriptApp.newTrigger('resumeNotifications').timeBased().at(next).create();
}

function resumeNotifications() {
  var sheet = getOrCreateNotificationsSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][NOTIF_COLS.status] === 'partial') {
      try {
        var parsed = JSON.parse(data[i][NOTIF_COLS.queueJson]);
        handleNotify(parsed.event);
      } catch (err) {
        Logger.log('resumeNotifications: row ' + (i + 1) + ' failed — ' + err);
      }
    }
  }
}


// ── Members lookup ───────────────────────────────────────────────────────────
function getOptedInMembers() {
  var sheet = book().getSheetByName(MEMBERS_SHEET_NAME);
  if (!sheet) {
    Logger.log('Members sheet "' + MEMBERS_SHEET_NAME + '" not found.');
    return [];
  }
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  // compare headers without case, spaces or dashes: 'Promo Opt-In', 'promoOptIn' and 'promooptin' all match
  var headers = data[0].map(headerKey);
  var emailCol = headers.indexOf('email');
  var optInCol = headers.indexOf('promooptin');
  var firstNameCol = headers.indexOf('firstname');
  if (emailCol < 0) {
    Logger.log('No "email" header found on members sheet.');
    return [];
  }
  if (optInCol < 0) {
    Logger.log('No "Promo Opt-In" header found on the members sheet.');
    return [];
  }

  var seen = unsubscribedEmails();
  var recipients = [];
  for (var i = 1; i < data.length; i++) {
    var email = String(data[i][emailCol] || '').trim().toLowerCase();
    if (!email || email.indexOf('@') < 0) continue;
    if (seen[email]) continue;
    var optIn = String(data[i][optInCol] || '').trim().toLowerCase();
    if (optIn !== 'yes' && optIn !== 'true') continue;
    seen[email] = true;
    recipients.push({
      email: email,
      firstName: firstNameCol >= 0 ? String(data[i][firstNameCol] || '').trim() : '',
    });
  }
  return recipients;
}


// ── Notifications sheet helpers ─────────────────────────────────────────────
var NOTIF_HEADERS = ['eventId', 'title', 'total', 'sent', 'status', 'queueJson', 'startedAt', 'completedAt', 'failedJson'];
var NOTIF_COLS = {
  eventId: 0, title: 1, total: 2, sent: 3, status: 4, queueJson: 5, startedAt: 6, completedAt: 7, failedJson: 8,
};

function getOrCreateNotificationsSheet() {
  var ss = book();
  var sheet = ss.getSheetByName(NOTIFICATIONS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(NOTIFICATIONS_SHEET);
    sheet.getRange(1, 1, 1, NOTIF_HEADERS.length).setValues([NOTIF_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, NOTIF_HEADERS.length).setFontWeight('bold');
  } else if (!sheet.getRange(1, NOTIF_HEADERS.length).getValue()) {
    // a sheet made by an older version of this script: add the new column's header
    sheet.getRange(1, NOTIF_HEADERS.length).setValue(NOTIF_HEADERS[NOTIF_HEADERS.length - 1]).setFontWeight('bold');
  }
  return sheet;
}

function findNotificationRow(sheet, eventId) {
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][NOTIF_COLS.eventId] === eventId) {
      return {
        row: i + 1,
        title: data[i][NOTIF_COLS.title],
        total: Number(data[i][NOTIF_COLS.total]) || 0,
        sent: Number(data[i][NOTIF_COLS.sent]) || 0,
        status: data[i][NOTIF_COLS.status],
        queueJson: data[i][NOTIF_COLS.queueJson],
        startedAt: data[i][NOTIF_COLS.startedAt],
        completedAt: data[i][NOTIF_COLS.completedAt],
        failedJson: data[i][NOTIF_COLS.failedJson],
      };
    }
  }
  return null;
}

function writeNotificationRow(sheet, eventId, fields) {
  var existing = findNotificationRow(sheet, eventId);
  var values = [
    eventId,
    fields.title || '',
    fields.total || 0,
    fields.sent || 0,
    fields.status || '',
    fields.queueJson || '',
    fields.startedAt || '',
    fields.completedAt || '',
    fields.failedJson || '[]',
  ];
  if (existing) {
    sheet.getRange(existing.row, 1, 1, values.length).setValues([values]);
  } else {
    sheet.appendRow(values);
  }
}


// ── Email rendering ─────────────────────────────────────────────────────────
function sendEventEmail(recipient, event) {
  var subject = 'New ALSA event: ' + (event.title || 'Update');
  MailApp.sendEmail({
    to: recipient.email,
    subject: subject,
    htmlBody: renderEventEmailHtml(recipient, event),
    body: renderEventEmailPlain(recipient, event),
    name: FROM_NAME,
    replyTo: REPLY_TO,
  });
}

function renderEventEmailHtml(recipient, event) {
  var greet = recipient.firstName ? escapeHtml(recipient.firstName) : 'there';
  var ticketed = !!event.eventbriteUrl;
  var ctaHtml = ticketed
    ? '<a href="' + escapeHtml(event.eventbriteUrl) + '" style="display:inline-block;padding:14px 30px;background:linear-gradient(135deg,#ffd24a 0%,#f5b800 50%,#d99a00 100%);color:#0d2660;text-decoration:none;border-radius:12px;font-family:Helvetica,Arial,sans-serif;font-weight:800;letter-spacing:0.4px;font-size:15px">🎟  Buy Tickets</a>'
    : '<a href="' + escapeHtml(SITE_URL + '/#events') + '" style="display:inline-block;padding:14px 30px;background:rgba(13,38,96,0.08);color:#0d2660;text-decoration:none;border-radius:12px;font-family:Helvetica,Arial,sans-serif;font-weight:800;letter-spacing:0.4px;font-size:15px;border:1px solid rgba(13,38,96,0.15)">View on website</a>';

  var ticketRow = '<tr><td style="padding:10px 0;font-size:14px;color:#4a5568;width:100px"><strong style="color:#0d2660">Entry</strong></td><td style="padding:10px 0;font-size:15px">' + (ticketed ? 'Ticketed via Eventbrite' : 'Free — no ticket required') + '</td></tr>';

  return '<!DOCTYPE html>' +
    '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;background:#f5f7fc;font-family:Helvetica,Arial,sans-serif;color:#0d2660">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fc;padding:40px 16px">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -20px rgba(13,38,96,0.25)">' +
    '<tr><td style="padding:36px 40px 26px;background:linear-gradient(135deg,#0d2660 0%,#1a4099 100%)">' +
    '<div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#ffd24a">ALSA Auckland · Event Announcement</div>' +
    '<div style="font-family:Georgia,serif;font-size:30px;font-weight:600;line-height:1.15;margin-top:12px;color:#ffffff">' + escapeHtml(event.title || 'New event') + '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:32px 40px 8px;font-size:16px;line-height:1.65;color:#1a2540">' +
    '<p style="margin:0 0 18px">Hi ' + greet + ',</p>' +
    '<p style="margin:0 0 22px">There\'s a new event on the ALSA calendar — here are the details:</p>' +
    '<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:0 0 24px;border-top:1px solid rgba(13,38,96,0.08)">' +
    '<tr><td style="padding:10px 0;font-size:14px;color:#4a5568;width:100px;border-bottom:1px solid rgba(13,38,96,0.08)"><strong style="color:#0d2660">Date</strong></td><td style="padding:10px 0;font-size:15px;border-bottom:1px solid rgba(13,38,96,0.08)">' + escapeHtml(event.date || '') + ' · ' + escapeHtml(event.time || '') + '</td></tr>' +
    '<tr><td style="padding:10px 0;font-size:14px;color:#4a5568;border-bottom:1px solid rgba(13,38,96,0.08)"><strong style="color:#0d2660">Where</strong></td><td style="padding:10px 0;font-size:15px;border-bottom:1px solid rgba(13,38,96,0.08)">' + escapeHtml(event.location || '') + '</td></tr>' +
    ticketRow +
    '</table>' +
    (event.description ? '<p style="margin:0 0 28px;color:#4a5568">' + escapeHtml(event.description) + '</p>' : '') +
    '<div style="text-align:center;margin:0 0 8px">' + ctaHtml + '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:24px 40px 36px;border-top:1px solid rgba(13,38,96,0.08);font-size:12px;color:#7a8499;line-height:1.6">' +
    '<p style="margin:0 0 8px">You\'re getting this because you opted in to ALSA event emails when signing up.</p>' +
    '<p style="margin:0">Don\'t want these anymore? <a href="' + escapeHtml(emailLink('unsubscribe', recipient.email)) + '" style="color:#7a8499">Unsubscribe</a>. Questions? Reply directly — real humans on the other end.</p>' +
    '</td></tr>' +
    '</table>' +
    '</td></tr></table></body></html>';
}

function renderEventEmailPlain(recipient, event) {
  var greet = recipient.firstName || 'there';
  var lines = [
    'Hi ' + greet + ',',
    '',
    'New ALSA event: ' + (event.title || ''),
    '',
    'Date:  ' + (event.date || '') + ' ' + (event.time || ''),
    'Where: ' + (event.location || ''),
    'Entry: ' + (event.eventbriteUrl ? 'Ticketed via Eventbrite' : 'Free — no ticket required'),
    '',
    event.description || '',
    '',
    event.eventbriteUrl ? ('Buy tickets: ' + event.eventbriteUrl) : ('More info: ' + SITE_URL + '/#events'),
    '',
    '--',
    "You're getting this because you opted in to ALSA event emails.",
    'Unsubscribe: ' + emailLink('unsubscribe', recipient.email),
  ];
  return lines.join('\n');
}


// ── Helpers ─────────────────────────────────────────────────────────────────
function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
