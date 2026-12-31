(() => {
  const logoUrl = new URL("../img/enset-logo.png", document.currentScript.src);

  document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector('[data-page-id="login-login"] #kc-form-login');
    if (!form) return;

    const copy = document.documentElement.lang.startsWith("en")
      ? {
          subtitle: "Sign in to your academic workspace.",
          caption: "Your academic journey starts here.",
          language: "Sign-in language",
          languages: { en: "English", fr: "French" },
          loading: "Signing in…",
        }
      : {
          subtitle: "Connectez-vous à votre espace académique.",
          caption: "Votre parcours académique commence ici.",
          language: "Langue de connexion",
          languages: { en: "Anglais", fr: "Français" },
          loading: "Connexion en cours…",
        };

    const brand = document.createElement("div");
    brand.className = "mourchid-sign-in-brand";
    const logo = document.createElement("img");
    logo.src = logoUrl.href;
    logo.alt = "";
    logo.width = 104;
    logo.height = 52;
    const name = document.createElement("strong");
    name.textContent = "Mourchid";
    const campus = document.createElement("small");
    campus.textContent = "ENSET Mohammedia";
    const brandText = document.createElement("div");
    brandText.append(name, campus);
    brand.append(logo, brandText);

    const subtitle = document.createElement("p");
    subtitle.className = "mourchid-sign-in-subtitle";
    subtitle.textContent = copy.subtitle;
    const title = document.getElementById("kc-page-title");
    title.before(brand);
    title.after(subtitle);

    const caption = document.createElement("p");
    caption.className = "mourchid-sign-in-caption";
    caption.textContent = copy.caption;
    document.getElementById("kc-header").append(caption);

    const language = document.getElementById("login-select-toggle");
    if (language) {
      language.setAttribute("aria-label", copy.language);
      for (const option of language.options) {
        const locale = new URL(option.value, location.href).searchParams.get("kc_locale");
        option.textContent = copy.languages[locale] ?? option.textContent.trim();
      }
    }

    const submit = document.getElementById("kc-login");
    const idleLabel = submit.textContent.trim();
    const feedback = document.createElement("span");
    feedback.className = "pf-v5-screen-reader";
    feedback.setAttribute("role", "status");
    form.after(feedback);

    form.addEventListener("submit", () => {
      feedback.textContent = copy.loading;
      submit.textContent = copy.loading;
    });
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted || !feedback.textContent) return;
      feedback.textContent = "";
      submit.textContent = idleLabel;
      submit.disabled = false;
    });
  });
})();
