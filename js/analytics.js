import { checkScybudAge } from "./age-gate.js";

const CONSENT_KEY = "scybud-analytics-consent";
let analyticsLoaded = false;

function loadAnalytics() {
  if (analyticsLoaded) return;
  analyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", "G-5J3R5GPKQX");

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=G-5J3R5GPKQX";
  document.head.appendChild(script);
}

const overlay = document.getElementById("consentOverlay");
const stored = localStorage.getItem(CONSENT_KEY);

document.getElementById("cookieSettings").addEventListener("click", () => {
  overlay.hidden = false;
});

// Saved yes still needs the age check before GA loads.
if (stored === "granted") {
  checkScybudAge("analytics").then((result) => {
    if (result === "allowed") {
      loadAnalytics();
    } else if (result === "blocked" || result === "cancelled") {
      localStorage.setItem(CONSENT_KEY, "denied");
    }
  });
} else if (stored !== "denied") {
  overlay.hidden = false;
}

document.getElementById("consentAccept").addEventListener("click", async () => {
  const result = await checkScybudAge("analytics");
  if (result === "allowed") {
    localStorage.setItem(CONSENT_KEY, "granted");
    overlay.hidden = true;
    loadAnalytics();
  } else if (result === "blocked" || result === "cancelled") {
    localStorage.setItem(CONSENT_KEY, "denied");
    overlay.hidden = true;
  }
  // Waiting or failed keeps the overlay open to try again.
});

document.getElementById("consentDecline").addEventListener("click", () => {
  localStorage.setItem(CONSENT_KEY, "denied");
  overlay.hidden = true;
});

// Age check before any Formspree form leaves the page.
document.querySelectorAll('form[action*="formspree.io"]').forEach((form) => {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const result = await checkScybudAge("form");
    if (result === "allowed") {
      form.submit();
    } else if (result === "waiting") {
      alert(
        "We sent a confirmation link to your parent or guardian. After they confirm, send the form again.",
      );
    } else if (result === "blocked") {
      alert("This form needs a parent or guardian for under 13s.");
    } else if (result !== "cancelled") {
      alert(
        "The age check could not finish. The form was not sent, please try again.",
      );
    }
  });
});
