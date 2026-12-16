/* NearBuy website: EN/PT language switch, sticky header and copy-to-clipboard.
   Each page defines window.PAGE_T = { en: {...}, pt: {...} } before loading this file. */
(function () {
  var COMMON = {
    en: {
      navFeatures: "Features",
      navHow: "How it works",
      navFaq: "FAQ",
      navSupport: "Support",
      navPrivacy: "Privacy",
      skip: "Skip to content",
      footTag: "A shopping list for each shop that reminds you what to buy when you're nearby.",
      footApp: "App",
      footHelp: "Help",
      footSupport: "Support",
      footPrivacy: "Privacy Policy",
      footTerms: "Terms and Conditions",
      footContact: "Contact",
      footApple: "Apple, iPhone, iPad, Apple Maps and App Store are trademarks of Apple Inc., registered in the U.S. and other countries and regions. <a href=\"https://www.logo.dev\">Logos provided by Logo.dev</a>.",
      footMade: "<a href=\"/\">More apps by Carlos</a>",
      footSoon: "Coming soon to the App Store",
      copy: "Copy",
      copied: "Copied!"
    },
    pt: {
      navFeatures: "Recursos",
      navHow: "Como funciona",
      navFaq: "Dúvidas",
      navSupport: "Suporte",
      navPrivacy: "Privacidade",
      skip: "Pular para o conteúdo",
      footTag: "Uma lista de compras para cada loja, que avisa o que comprar quando você está por perto.",
      footApp: "App",
      footHelp: "Ajuda",
      footSupport: "Suporte",
      footPrivacy: "Política de Privacidade",
      footTerms: "Termos e Condições",
      footContact: "Contato",
      footApple: "Apple, iPhone, iPad, Apple Maps e App Store são marcas da Apple Inc., registradas nos EUA e em outros países e regiões. <a href=\"https://www.logo.dev\">Logos fornecidos pelo Logo.dev</a>.",
      footMade: "<a href=\"/\">Mais apps do Carlos</a>",
      footSoon: "Em breve na App Store",
      copy: "Copiar",
      copied: "Copiado!"
    }
  };

  var PAGE = window.PAGE_T || { en: {}, pt: {} };
  var current = "en";

  function dict(lang) {
    var t = {}, k;
    for (k in COMMON[lang]) t[k] = COMMON[lang][k];
    for (k in (PAGE[lang] || {})) t[k] = PAGE[lang][k];
    return t;
  }

  function setLang(lang, save) {
    if (lang !== "pt") lang = "en";
    current = lang;
    var t = dict(lang);
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
    if (t._title) document.title = t._title;
    var desc = document.querySelector('meta[name="description"]');
    if (desc && t._desc) desc.setAttribute("content", t._desc);

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = t[el.getAttribute("data-i18n")];
      if (v !== undefined) el.innerHTML = v;
    });
    document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
      var v = t[el.getAttribute("data-i18n-alt")];
      if (v !== undefined) el.setAttribute("alt", v);
    });
    document.querySelectorAll("[data-i18n-label]").forEach(function (el) {
      var v = t[el.getAttribute("data-i18n-label")];
      if (v !== undefined) el.setAttribute("aria-label", v);
    });
    // Carlos's age, from his birthday (12 March 1995), so it updates on its own.
    document.querySelectorAll("[data-age]").forEach(function (el) {
      var now = new Date(), age = now.getFullYear() - 1995;
      if (now.getMonth() < 2 || (now.getMonth() === 2 && now.getDate() < 12)) age--;
      el.textContent = age;
    });
    document.querySelectorAll("[data-lang-block]").forEach(function (el) {
      el.hidden = el.getAttribute("data-lang-block") !== lang;
    });
    document.querySelectorAll("[data-set-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-set-lang") === lang));
    });
    if (save) {
      try { localStorage.setItem("lang", lang); } catch (e) {}
    }
  }

  document.querySelectorAll("[data-set-lang]").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-set-lang"), true); });
  });

  // English is the default; remember if the visitor chose Portuguese (shared with carlosfilhou.github.io).
  var saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) {}
  setLang(saved === "pt" ? "pt" : "en", false);

  // Header border once the page scrolls.
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Copy buttons: show "Copied!" with a check for 2 seconds, like the app.
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    var timer = null;
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function () {
        var label = btn.querySelector("[data-copy-label]");
        if (!label) return;
        label.innerHTML = '<span class="ok" aria-hidden="true">✓</span> ' + dict(current).copied;
        clearTimeout(timer);
        timer = setTimeout(function () { label.textContent = dict(current).copy; }, 2000);
      };
      try {
        navigator.clipboard.writeText(text).then(done, function () {});
      } catch (e) {}
    });
  });

  // Footer year.
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
