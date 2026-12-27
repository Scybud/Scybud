// Scybud copy. Age gate for analytics and forms. Pages stay open.
const SCYBUD_AGE_ENDPOINT =
  "https://bujgkxwnskdewpaxmupa.supabase.co/functions/v1/age-consent";
const SCYBUD_AGE_BAND_KEY = "scybud_age_band";
const SCYBUD_AGE_PENDING_KEY = "scybud_age_consent_pending";

function scybudAgeStyles() {
  if (document.getElementById("scybudAgeStyles")) return;
  const style = document.createElement("style");
  style.id = "scybudAgeStyles";
  style.textContent = `
    .scybud-age-overlay{position:fixed;inset:0;z-index:2147483002;display:grid;place-items:center;padding:1rem;background:rgb(0 0 0 / 0.55)}
    .scybud-age-card{width:min(26rem,100%);padding:1.5rem;border-radius:var(--radius-lg,16px);background:var(--card-bg,#111);border:1px solid var(--border-primary,#333);color:var(--text-primary,#fff);font:inherit}
    .scybud-age-card h2{margin:0 0 var(--space-sm,8px)}
    .scybud-age-card p{color:var(--muted,#aaa)}
    .scybud-age-card input{width:100%;box-sizing:border-box;padding:0.75rem 1rem;margin-bottom:0.5rem;border:1px solid var(--border-primary,#333);border-radius:var(--radius-md,12px);background:transparent;color:inherit;font:inherit}
    .scybud-age-options{display:grid;gap:0.5rem;margin-top:1rem}
    .scybud-age-options button{padding:0.75rem 1rem;border:1px solid var(--border-primary,#333);border-radius:var(--radius-md,12px);background:transparent;color:inherit;font:inherit;cursor:pointer}
    .scybud-age-options button:hover{border-color:#358CFF}`;
  document.head.appendChild(style);
}

function scybudAgeBand() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SCYBUD_AGE_BAND_KEY) || "null",
    );
    if (!saved || !saved.band) return null;
    const days = (Date.now() - saved.at) / 86400000;
    if (saved.band === "under_13" && days > 30) return null;
    if ((saved.band === "13_15" || saved.band === "16_17") && days > 365)
      return null;
    return saved.band;
  } catch {
    return null;
  }
}

function scybudSaveBand(band) {
  localStorage.setItem(
    SCYBUD_AGE_BAND_KEY,
    JSON.stringify({ band, at: Date.now() }),
  );
}

function scybudAskBand(purpose) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "scybud-age-overlay";
    scybudAgeStyles();
    overlay.innerHTML = `
      <div class="scybud-age-card" role="dialog" aria-modal="true" aria-label="Your age">
        <h2>How old are you?</h2>
        <p>We ask before turning this on. The site works without it.</p>
        <div class="scybud-age-options">
          <button type="button" data-band="under_13">Under 13</button>
          <button type="button" data-band="13_15">13 to 15</button>
          <button type="button" data-band="16_17">16 or 17</button>
          <button type="button" data-band="18_plus">18 or older</button>
        </div>
      </div>`;
    overlay.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-band]");
      if (!btn) return;
      scybudSaveBand(btn.dataset.band);
      overlay.remove();
      resolve(btn.dataset.band);
    });
    document.body.appendChild(overlay);
  });
}

function scybudAskGuardian(purpose) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "scybud-age-overlay";
    scybudAgeStyles();
    overlay.innerHTML = `
      <div class="scybud-age-card" role="dialog" aria-modal="true" aria-label="Parent or guardian consent">
        <h2>Parent or guardian consent</h2>
        <p>This stays off until a parent or guardian agrees. Enter your email and theirs, and we will send them a confirmation link.</p>
        <input type="email" id="scybudAgeSubjectEmail" placeholder="Your email" autocomplete="email">
        <input type="email" id="scybudAgeGuardianEmail" placeholder="Parent or guardian email" autocomplete="email">
        <div class="scybud-age-options">
          <button type="button" id="scybudAgeSend">Send confirmation email</button>
          <button type="button" id="scybudAgeCancel">Keep them off</button>
        </div>
      </div>`;
    const close = (value) => {
      overlay.remove();
      resolve(value);
    };
    overlay.querySelector("#scybudAgeSend").addEventListener("click", () => {
      close({
        subject: overlay.querySelector("#scybudAgeSubjectEmail").value.trim(),
        guardian: overlay.querySelector("#scybudAgeGuardianEmail").value.trim(),
      });
    });
    overlay
      .querySelector("#scybudAgeCancel")
      .addEventListener("click", () => close(null));
    document.body.appendChild(overlay);
    overlay.querySelector("#scybudAgeSubjectEmail").focus();
  });
}

async function scybudAgePost(body) {
  try {
    const res = await fetch(SCYBUD_AGE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch {
    return { error: "Network error." };
  }
}

function scybudValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Only the consent id is stored, never an email.
function scybudPending() {
  try {
    const pending = JSON.parse(
      localStorage.getItem(SCYBUD_AGE_PENDING_KEY) || "null",
    );
    if (!pending || !pending.id) {
      if (pending) localStorage.removeItem(SCYBUD_AGE_PENDING_KEY);
      return null;
    }
    const clean = pending.confirmed
      ? { id: pending.id, confirmed: true }
      : { id: pending.id };
    if (pending.email)
      localStorage.setItem(SCYBUD_AGE_PENDING_KEY, JSON.stringify(clean));
    return clean;
  } catch {
    return null;
  }
}

// Call before analytics, ads or a form submit.
// Returns "allowed", "blocked", "waiting", "cancelled", "invalid", "same" or "failed".
async function checkScybudAge(purpose = "analytics") {
  const band = scybudAgeBand();
  if (band === "16_17" || band === "18_plus") return "allowed";
  if (band === "under_13") return "blocked";

  const pending = scybudPending();
  if (pending) {
    const data = await scybudAgePost({ action: "status", id: pending.id });
    if (data.status === "confirmed") {
      localStorage.setItem(
        SCYBUD_AGE_PENDING_KEY,
        JSON.stringify({ id: pending.id, confirmed: true }),
      );
      return "allowed";
    }
    if (data.status === "pending") return "waiting";
    if (data.error) return "failed";
    localStorage.removeItem(SCYBUD_AGE_PENDING_KEY);
  }

  const askedBand = band || (await scybudAskBand(purpose));
  if (askedBand === "under_13") return "blocked";
  if (askedBand === "16_17" || askedBand === "18_plus") return "allowed";

  const answer = await scybudAskGuardian(purpose);
  if (!answer) return "cancelled";
  if (!scybudValidEmail(answer.subject) || !scybudValidEmail(answer.guardian))
    return "invalid";
  if (answer.guardian.toLowerCase() === answer.subject.toLowerCase())
    return "same";

  const data = await scybudAgePost({
    action: "request",
    product: "scybud",
    purpose,
    ageBand: askedBand,
    subjectEmail: answer.subject,
    guardianEmail: answer.guardian,
  });
  if (!data.id) return "failed";
  localStorage.setItem(SCYBUD_AGE_PENDING_KEY, JSON.stringify({ id: data.id }));
  return "waiting";
}

export { scybudAgeBand, checkScybudAge };
