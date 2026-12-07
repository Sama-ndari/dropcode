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
      page_title: "Dropcode: pick up a link with a 4-digit code",
      meta_description:
        "Dropcode: hand a link from one browser to another with a 4-digit code. Peer-to-peer, no account, no server, nothing stored.",
      eyebrow: "Ephemeral handoff",
      tagline: "Drop a link or a note. Hand it over with a 4-digit code.",
      theme_toggle: "Toggle dark mode",
      lang_toggle: "Passer en français",
      lang_label: "FR",

      tabs_label: "Send or receive",
      tab_send: "Send",
      tab_read: "Receive",
      drop_label: "Text or link to drop",
      drop_placeholder: "https://samandari.dev",
      spec_code: "4-digit code",
      spec_ttl: "15 min",
      spec_burn: "Nothing stored",
      drop_action: "Create code",
      drop_result_hint:
        "Read this code out to the other device. Keep this tab open until it lands.",
      timer_label: "Code valid for",
      copy_code: "Copy code",
      drop_another: "Drop another",

      pick_hint: "Enter the code shown on the other device.",
      code_group_label: "4-digit code",
      digit_1: "First digit",
      digit_2: "Second digit",
      digit_3: "Third digit",
      digit_4: "Fourth digit",
      pick_action: "Open message",
      pick_result_hint:
        "Message received. It travelled straight from the other browser.",
      copy_message: "Copy",
      open_link: "Open link",

      foot_storage:
        "Peer-to-peer: the message goes straight from one browser to the other, encrypted. No server stores it, ever.",
      foot_ttl:
        "Both tabs must be open at the same time. The code dies when the sending tab closes.",

      msg_empty: "Nothing to drop: the field is empty.",
      msg_pool_full: "Every code is in use right now. Wait for one to expire.",
      msg_code_incomplete: "Enter all 4 digits.",
      label_expired: "expired",
      msg_opening: "Opening a handover…",
      msg_connecting: "Connecting to the other device…",
      msg_waiting_peer: "Waiting for the other device…",
      msg_delivered: "Delivered. This code is dead.",
      msg_code_expired: "Expired. Nobody picked it up.",
      msg_nobody_waiting:
        "Nothing on that code. Either it was already read, or the other tab is closed.",
      msg_code_busy: "Someone else is already picking up that code.",
      msg_handoff_failed:
        "The direct connection failed. A firewall may be blocking it.",
      msg_relay_unreachable:
        "Could not reach the rendezvous. Check your connection.",
      msg_copied: "Copied to clipboard.",
      msg_copy_failed: "Copy failed: select the text manually.",
    },

    fr: {
      page_title: "Dropcode : récupérez un lien avec un code à 4 chiffres",
      meta_description:
        "Dropcode : passez un lien d'un navigateur à l'autre avec un code à 4 chiffres. Pair-à-pair, sans compte, sans serveur, rien n'est stocké.",
      eyebrow: "Transfert éphémère",
      tagline:
        "Déposez un lien ou une note. Passez-le avec un code à 4 chiffres.",
      theme_toggle: "Basculer le mode sombre",
      lang_toggle: "Switch to English",
      lang_label: "EN",

      tabs_label: "Envoyer ou recevoir",
      tab_send: "Envoyer",
      tab_read: "Recevoir",
      drop_label: "Texte ou lien à déposer",
      drop_placeholder: "https://samandari.dev",
      spec_code: "Code à 4 chiffres",
      spec_ttl: "15 min",
      spec_burn: "Rien n'est stocké",
      drop_action: "Générer le code",
      drop_result_hint:
        "Dictez ce code à l'autre appareil. Gardez cet onglet ouvert jusqu'à la remise.",
      timer_label: "Code valable encore",
      copy_code: "Copier le code",
      drop_another: "Déposer autre chose",

      pick_hint: "Saisissez le code affiché sur l'autre appareil.",
      code_group_label: "Code à 4 chiffres",
      digit_1: "Premier chiffre",
      digit_2: "Deuxième chiffre",
      digit_3: "Troisième chiffre",
      digit_4: "Quatrième chiffre",
      pick_action: "Afficher le message",
      pick_result_hint:
        "Message reçu. Il est passé directement depuis l'autre navigateur.",
      copy_message: "Copier",
      open_link: "Ouvrir le lien",

      foot_storage:
        "Pair-à-pair : le message passe directement d'un navigateur à l'autre, chiffré. Aucun serveur ne le stocke, jamais.",
      foot_ttl:
        "Les deux onglets doivent être ouverts en même temps. Le code meurt quand l'onglet expéditeur se ferme.",

      msg_empty: "Rien à déposer : le champ est vide.",
      msg_pool_full:
        "Tous les codes sont utilisés. Attendez qu'un message expire.",
      msg_code_incomplete: "Saisissez les 4 chiffres.",
      label_expired: "expiré",
      msg_opening: "Ouverture du transfert…",
      msg_connecting: "Connexion à l'autre appareil…",
      msg_waiting_peer: "En attente de l'autre appareil…",
      msg_delivered: "Remis. Ce code est mort.",
      msg_code_expired: "Expiré. Personne ne l'a récupéré.",
      msg_nobody_waiting:
        "Rien sur ce code. Soit il a déjà été lu, soit l'autre onglet est fermé.",
      msg_code_busy: "Quelqu'un d'autre récupère déjà ce code.",
      msg_handoff_failed:
        "La connexion directe a échoué. Un pare-feu la bloque peut-être.",
      msg_relay_unreachable:
        "Point de rendez-vous injoignable. Vérifiez votre connexion.",
      msg_copied: "Copié dans le presse-papiers.",
      msg_copy_failed: "Copie impossible : sélectionnez le texte manuellement.",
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
