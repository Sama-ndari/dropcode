"use strict";

/**
 * Translation catalogue and runtime language switch for Dropcode.
 * Exposes window.DropcodeI18n = { t, apply, setLanguage, getLanguage, onChange }.
 */
(function registerI18n(global) {
  const STORAGE_KEY = "dropcode:lang";
  const DEFAULT_LANGUAGE = "en";

  const TRANSLATIONS = {
    en: {
      page_title: "Dropcode — pick up a link with a 4-digit code",
      meta_description:
        "Dropcode: drop a link or a note, pick it up with a 4-digit code that expires in 15 minutes. No account, no server.",
      eyebrow: "Ephemeral handoff",
      tagline: "Drop a link or a note. Pick it up with a 4-digit code.",
      theme_toggle: "Toggle dark mode",
      lang_toggle: "Passer en français",
      lang_label: "FR",

      drop_title: "Drop something",
      drop_label: "Text or link to drop",
      drop_placeholder: "https://samandari.dev",
      spec_code: "4-digit code",
      spec_ttl: "15 min",
      spec_burn: "Burn after read",
      drop_action: "Create code",
      drop_result_hint: "Give this code to whoever is picking the message up.",
      timer_label: "Expires in",
      copy_code: "Copy code",
      drop_another: "Drop another",

      pick_title: "Pick it up",
      pick_hint: "Enter the 4-digit code you were given.",
      code_group_label: "4-digit code",
      digit_1: "First digit",
      digit_2: "Second digit",
      digit_3: "Third digit",
      digit_4: "Fourth digit",
      pick_action: "Open message",
      pick_result_hint: "Message retrieved — the code has been destroyed.",
      copy_message: "Copy",
      open_link: "Open link",

      foot_storage:
        "Local storage: readable only in this browser, on this device.",
      foot_ttl:
        "Valid for 15 minutes, then erased. The message is destroyed on first read.",

      msg_empty: "Nothing to drop — the field is empty.",
      msg_store_failed:
        "Could not save: browser storage is unavailable or full.",
      msg_pool_full: "Every code is in use right now. Wait for one to expire.",
      msg_code_incomplete: "Enter all 4 digits.",
      msg_not_found:
        "No message for that code. It expired, or it was already read.",
      msg_unreadable: "That entry could not be read and was discarded.",
      msg_dropped: "Code ready.",
      msg_copied: "Copied to clipboard.",
      msg_copy_failed: "Copy failed — select the text manually.",
      label_expired: "expired",
    },

    fr: {
      page_title: "Dropcode — récupérez un lien avec un code à 4 chiffres",
      meta_description:
        "Dropcode : déposez un lien ou une note, récupérez-la avec un code à 4 chiffres valable 15 minutes. Sans compte, sans serveur.",
      eyebrow: "Transfert éphémère",
      tagline:
        "Déposez un lien ou une note. Récupérez-la avec un code à 4 chiffres.",
      theme_toggle: "Basculer le mode sombre",
      lang_toggle: "Switch to English",
      lang_label: "EN",

      drop_title: "Déposer",
      drop_label: "Texte ou lien à déposer",
      drop_placeholder: "https://samandari.dev",
      spec_code: "Code à 4 chiffres",
      spec_ttl: "15 min",
      spec_burn: "Détruit après lecture",
      drop_action: "Générer le code",
      drop_result_hint:
        "Communiquez ce code à la personne qui récupère le message.",
      timer_label: "Expire dans",
      copy_code: "Copier le code",
      drop_another: "Déposer autre chose",

      pick_title: "Récupérer",
      pick_hint: "Saisissez le code à 4 chiffres qui vous a été communiqué.",
      code_group_label: "Code à 4 chiffres",
      digit_1: "Premier chiffre",
      digit_2: "Deuxième chiffre",
      digit_3: "Troisième chiffre",
      digit_4: "Quatrième chiffre",
      pick_action: "Afficher le message",
      pick_result_hint: "Message récupéré — le code a été détruit.",
      copy_message: "Copier",
      open_link: "Ouvrir le lien",

      foot_storage:
        "Stockage local : lisible uniquement dans ce navigateur, sur cet appareil.",
      foot_ttl:
        "Validité 15 minutes, puis effacement. Le message est détruit à la première lecture.",

      msg_empty: "Rien à déposer : le champ est vide.",
      msg_store_failed:
        "Enregistrement impossible : stockage du navigateur indisponible ou plein.",
      msg_pool_full:
        "Tous les codes sont utilisés. Attendez qu'un message expire.",
      msg_code_incomplete: "Saisissez les 4 chiffres.",
      msg_not_found:
        "Aucun message pour ce code. Il a expiré ou il a déjà été lu.",
      msg_unreadable: "Cette entrée est illisible et a été supprimée.",
      msg_dropped: "Code prêt.",
      msg_copied: "Copié dans le presse-papiers.",
      msg_copy_failed: "Copie impossible : sélectionnez le texte manuellement.",
      label_expired: "expiré",
    },
  };

  const ATTRIBUTE_BINDINGS = Object.freeze({
    "data-i18n-placeholder": "placeholder",
    "data-i18n-aria-label": "aria-label",
    "data-i18n-title": "title",
    "data-i18n-content": "content",
  });

  const listeners = [];
  let language = DEFAULT_LANGUAGE;

  function supported(candidate) {
    return Object.prototype.hasOwnProperty.call(TRANSLATIONS, candidate);
  }

  /** Returns the translated string for a key, falling back to English then the key. */
  function t(key) {
    return (
      TRANSLATIONS[language][key] ?? TRANSLATIONS[DEFAULT_LANGUAGE][key] ?? key
    );
  }

  function applyAttributeBindings(root) {
    Object.entries(ATTRIBUTE_BINDINGS).forEach(
      ([dataAttribute, targetAttribute]) => {
        root.querySelectorAll(`[${dataAttribute}]`).forEach((node) => {
          node.setAttribute(
            targetAttribute,
            t(node.getAttribute(dataAttribute)),
          );
        });
      },
    );
  }

  /** Writes every translated string into the DOM for the active language. */
  function apply(root = document) {
    root.querySelectorAll("[data-i18n]").forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    applyAttributeBindings(root);
    document.documentElement.lang = language;
    document.title = t("page_title");
  }

  function getLanguage() {
    return language;
  }

  function setLanguage(candidate, options = {}) {
    language = supported(candidate) ? candidate : DEFAULT_LANGUAGE;
    if (options.persist !== false) {
      try {
        localStorage.setItem(STORAGE_KEY, language);
      } catch (error) {
        console.error(
          "[dropcode] saving the language preference failed",
          error,
        );
      }
    }
    apply();
    listeners.forEach((listener) => listener(language));
  }

  function onChange(listener) {
    listeners.push(listener);
  }

  function detectLanguage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && supported(stored)) return stored;
    } catch (error) {
      console.error("[dropcode] reading the language preference failed", error);
    }
    const browserLanguage = (navigator.language || DEFAULT_LANGUAGE)
      .slice(0, 2)
      .toLowerCase();
    return supported(browserLanguage) ? browserLanguage : DEFAULT_LANGUAGE;
  }

  global.DropcodeI18n = Object.freeze({
    t,
    apply,
    setLanguage,
    getLanguage,
    onChange,
    languages: Object.keys(TRANSLATIONS),
    init: () => setLanguage(detectLanguage(), { persist: false }),
  });
})(window);
