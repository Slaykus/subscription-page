import { createContext, useContext } from "react";

const EN = {
  // the card, as the cabinet words it
  cardLeft: "Left",
  noExpiry: "No end date",
  days_one: "{{count}} day",
  days_other: "{{count}} days",
  hours_one: "{{count}} hour",
  hours_other: "{{count}} hours",
  minutes_one: "{{count}} minute",
  minutes_other: "{{count}} minutes",
  trafficUsed: "{{value}} used",
  trafficUnlimited: "unlimited on main nodes",
  wlTitle: "Whitelist bypass",
  wlLeftOf: "{{left}} of {{limit}}",
  wlExhausted: "quota exhausted",
  wlHint: "Separate allowance for bypass nodes only; main traffic is unlimited.",
  trafficLeftOf: "left of {{limit}}",
  noticeDisabled: "Subscription disabled",
  noticeExpiredTraffic: "Time and traffic have run out",
  noticeExpired: "Subscription expired on {{date}}",
  noticeTrafficOut: "Traffic ran out",
  noticeBothSoon: "Time and traffic are running out",
  noticeDaysSoon_one: "Subscription ends in {{count}} day",
  noticeDaysSoon_other: "Subscription ends in {{count}} days",
  noticeHoursSoon_one: "Subscription ends in {{count}} hour",
  noticeHoursSoon_other: "Subscription ends in {{count}} hours",
  noticeMinutesSoon_one: "Subscription ends in {{count}} minute",
  noticeMinutesSoon_other: "Subscription ends in {{count}} minutes",
  noticeTrafficSoon: "Traffic is running out",
  hintKeepUntil: "Renew by {{date}} to keep access",
  hintKeep: "Renew to keep access",
  hintBack: "Renew to get access back",
  hintDisabled: "Access is paused, contact support",

  subscription: "Subscription",
  setupOn: "Connect {{device}}",
  setupHint: "Setup takes a couple of minutes",
  startHere: "Connect this device",
  otherDevice: "Connect another device",
  otherTitle: "Connect another device",
  otherHint: "Pick the platform of the device to connect",
  morePlatforms: "Other platforms",
  hint_ios: "iPhone and iPad",
  hint_android: "Phone and tablet",
  hint_macos: "MacBook and iMac",
  hint_windows: "PC and laptop",
  hint_linux: "Computer",
  hint_androidTV: "TV and set-top box",
  hint_appleTV: "Apple set-top box",
  connecting: "Connect",
  appHintOther: "Open this link on the device you're connecting and install {{app}}",
  next: "Next",
  stepOf: "Step {{n}} of {{total}}",
  recommended: "Recommended",
  app: "App",
  change: "Change",
  pickApp: "Choose an app",
  pickAppHint: "The VPN will run through it.",
  pickAppHintRecommended: "The VPN will run through it. Not sure which one? Take the recommended one.",
  otherApps: "Other apps",
  addTitle: "Subscription",
  addHint: "Tap “Add” and {{app}} opens with your subscription",
  addHintCopy: "Copy the subscription link and paste it into {{app}}",
  addHintOther: "Scan the code with {{app}} or paste the link into it",
  doneTitle: "Turn the VPN on",
  doneHint: "Pick a server and tap the round power button in {{app}}",
  addTo: "Add to {{app}}",
  copyLink: "Copy link",
  copied: "Copied",
  finish: "Done",
  allSteps: "Full guide",
  setupHere: "Connect this device",
  noApps: "No apps for this device yet",
  expiredTitle: "Your subscription has ended",
  expiredHint: "Renew it and the VPN works again with the same settings — nothing to reinstall",
  limitedTitle: "Traffic is used up",
  limitedHint: "Renew or top up and the VPN works again",
  disabledTitle: "Subscription disabled",
  disabledHint: "Contact support to find out why",
  renew: "Renew",
  cardRenew: "Renew",
  cabinet: "Cabinet",
  bot: "Bot",
  myAccount: "My account",
  openBot: "Open the bot",
  support: "Support",
  language: "Language",
  notFound: "Subscription not found",
  notFoundHint: "Check the link or ask support for help",
  scanTitle: "Scan from a phone",
  scanHint: "This page opens with the step-by-step setup. Or scan the QR code in a VPN app, and the subscription is added automatically",
  pickTitle: "Connect a device",
  howToRenew: "How to renew",
  whatToDo: "What to do",
  renewUnavailable: "Renewing isn't available right now",
  stepOpen: "Open the cabinet or the bot, wherever you bought it",
  stepRenew_there: "Renew your subscription",
  stepTopUp_there: "Renew your subscription or top up the traffic",
  stepGoBelow: "Follow the “{{button}}” button below",
  stepWorks: "If the VPN isn't back within a minute, reconnect in the app",
  stepSupport: "Write to support: they'll tell you why",
  stepRestored: "Once access is back, the VPN works on its own",
  pickHint: "Pick the platform: setup takes a couple of minutes",
  yourLink: "Your subscription link",
  loadError: "Couldn't load the setup guide. Reload the page.",
};

type Key = keyof typeof EN;

// Russian has more plural forms than English: _few, _many
const RU: Record<Key, string> & Record<string, string> = {
  cardLeft: "Осталось",
  noExpiry: "Бессрочно",
  days_one: "{{count}} день",
  days_few: "{{count}} дня",
  days_many: "{{count}} дней",
  days_other: "{{count}} дня",
  hours_one: "{{count}} час",
  hours_few: "{{count}} часа",
  hours_many: "{{count}} часов",
  hours_other: "{{count}} часа",
  minutes_one: "{{count}} минута",
  minutes_few: "{{count}} минуты",
  minutes_many: "{{count}} минут",
  minutes_other: "{{count}} минуты",
  trafficUsed: "израсходовано {{value}}",
  trafficUnlimited: "безлимит на основных нодах",
  wlTitle: "Обход белых списков",
  wlLeftOf: "{{left}} из {{limit}}",
  wlExhausted: "квота исчерпана",
  wlHint: "Отдельная квота только для нод обхода; основной трафик — безлимит.",
  trafficLeftOf: "осталось из {{limit}}",
  noticeDisabled: "Подписка отключена",
  noticeExpiredTraffic: "Закончились срок и трафик",
  noticeExpired: "Подписка истекла {{date}}",
  noticeTrafficOut: "Трафик закончился",
  noticeBothSoon: "Заканчиваются срок и трафик",
  noticeDaysSoon_one: "Подписка закончится через {{count}} день",
  noticeDaysSoon_few: "Подписка закончится через {{count}} дня",
  noticeDaysSoon_many: "Подписка закончится через {{count}} дней",
  noticeDaysSoon_other: "Подписка закончится через {{count}} дня",
  noticeHoursSoon_one: "Подписка закончится через {{count}} час",
  noticeHoursSoon_few: "Подписка закончится через {{count}} часа",
  noticeHoursSoon_many: "Подписка закончится через {{count}} часов",
  noticeHoursSoon_other: "Подписка закончится через {{count}} часа",
  noticeMinutesSoon_one: "Подписка закончится через {{count}} минуту",
  noticeMinutesSoon_few: "Подписка закончится через {{count}} минуты",
  noticeMinutesSoon_many: "Подписка закончится через {{count}} минут",
  noticeMinutesSoon_other: "Подписка закончится через {{count}} минуты",
  noticeTrafficSoon: "Заканчивается трафик",
  hintKeepUntil: "Продлите до {{date}}, чтобы не потерять доступ",
  hintKeep: "Продлите подписку, чтобы не потерять доступ",
  hintBack: "Продлите подписку, чтобы вернуть доступ",
  hintDisabled: "Доступ приостановлен, напишите в поддержку",

  subscription: "Подписка",
  setupOn: "Подключить {{device}}",
  setupHint: "Настройка займёт пару минут",
  startHere: "Подключить это устройство",
  otherDevice: "Подключить другое устройство",
  otherTitle: "Подключить другое устройство",
  otherHint: "Выберите платформу для подключения",
  morePlatforms: "Другие платформы",
  hint_ios: "iPhone и iPad",
  hint_android: "Телефон и планшет",
  hint_macos: "MacBook и iMac",
  hint_windows: "ПК и ноутбук",
  hint_linux: "Компьютер",
  hint_androidTV: "Телевизор и приставка",
  hint_appleTV: "Приставка Apple",
  connecting: "Подключение",
  appHintOther: "Откройте ссылку на устройстве, которое подключаете, и установите {{app}}",
  next: "Дальше",
  stepOf: "Шаг {{n}} из {{total}}",
  recommended: "Рекомендуем",
  app: "Приложение",
  change: "Сменить",
  pickApp: "Выберите приложение",
  pickAppHint: "Через него будет работать VPN.",
  pickAppHintRecommended: "Через него будет работать VPN. Не знаете, что выбрать? Берите рекомендуемое.",
  otherApps: "Другие приложения",
  addTitle: "Подписка",
  addHint: "Нажмите «Добавить» — {{app}} откроется с вашей подпиской",
  addHintCopy: "Скопируйте ссылку на подписку и вставьте её в {{app}}",
  addHintOther: "Отсканируйте код в {{app}} или вставьте в него ссылку",
  doneTitle: "Включите VPN",
  doneHint: "Выберите сервер и нажмите на круглую кнопку включения в приложении {{app}}",
  addTo: "Добавить в {{app}}",
  copyLink: "Скопировать ссылку",
  copied: "Скопировано",
  finish: "Готово",
  allSteps: "Вся инструкция",
  setupHere: "Подключить это устройство",
  noApps: "Для этого устройства пока нет приложений",
  expiredTitle: "Подписка закончилась",
  expiredHint: "Продлите её, и VPN заработает с теми же настройками — ничего переустанавливать не нужно",
  limitedTitle: "Трафик закончился",
  limitedHint: "Продлите подписку или докупите трафик, и VPN снова заработает",
  disabledTitle: "Подписка отключена",
  disabledHint: "Напишите в поддержку, чтобы узнать причину",
  renew: "Продлить подписку",
  cardRenew: "Продлить",
  cabinet: "Кабинет",
  bot: "Бот",
  myAccount: "Личный кабинет",
  openBot: "Открыть бота",
  support: "Поддержка",
  language: "Язык",
  notFound: "Подписка не найдена",
  notFoundHint: "Проверьте ссылку или попросите помощи в поддержке",
  scanTitle: "Сканируйте с телефона",
  scanHint: "Откроется эта страница с пошаговой настройкой. Или отсканируйте QR-код в VPN-приложении — подписка добавится автоматически",
  pickTitle: "Подключить устройство",
  howToRenew: "Как продлить",
  whatToDo: "Что сделать",
  renewUnavailable: "Продление сейчас недоступно",
  stepOpen: "Откройте кабинет или бота — там, где покупали",
  stepRenew_there: "Продлите свою подписку",
  stepTopUp_there: "Продлите подписку или докупите трафик",
  stepGoBelow: "Перейдите по кнопке «{{button}}» ниже",
  stepWorks: "Если VPN не заработал через минуту — переподключитесь в приложении",
  stepSupport: "Напишите в поддержку — там подскажут причину",
  stepRestored: "Когда доступ вернут, VPN заработает сам",
  pickHint: "Выберите платформу — настройка займёт пару минут",
  yourLink: "Ваша ссылка на подписку",
  loadError: "Не удалось загрузить инструкцию. Обновите страницу.",
};

const DICTS: Record<string, Record<string, string>> = { en: EN, ru: RU };

export const OWN_LOCALES = Object.keys(DICTS);

/** Our own words: Russian or English (the config's texts cover its own locales). */
export function translator(lang: string) {
  const dict = DICTS[lang] ?? EN;
  return (key: Key, vars: Record<string, string | number> = {}) =>
    fill(dict[key], vars);
}

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(vars[name] ?? ""));

type PluralBase = { [K in Key]: K extends `${infer B}_other` ? B : never }[Key];

/** A count's words: `days` → days_one, days_few… by the language's plural rules, `{{count}}` filled. */
export function pluralTranslator(lang: string) {
  const dict = DICTS[lang] ?? EN;
  const rules = new Intl.PluralRules(lang);
  return (base: PluralBase, count: number, vars: Record<string, string | number> = {}) =>
    fill(dict[`${base}_${rules.select(count)}`] ?? dict[`${base}_other`], { ...vars, count });
}

export type T = ReturnType<typeof translator>;
export type TN = ReturnType<typeof pluralTranslator>;

export const LangContext = createContext<{ lang: string; t: T; tn: TN }>({ lang: "en", t: translator("en"), tn: pluralTranslator("en") });
export const useLang = () => useContext(LangContext);

/** The saved choice, else the browser's, else the config's first, among the config's locales. */
export function initialLang(locales: string[]): string {
  const saved = (() => {
    try {
      return localStorage.getItem("subpage_lang");
    } catch {
      return null;
    }
  })();
  const browser = navigator.languages.map((l) => l.slice(0, 2));
  return [saved, ...browser].find((l): l is string => !!l && locales.includes(l)) ?? locales[0] ?? "en";
}

export function saveLang(lang: string) {
  try {
    localStorage.setItem("subpage_lang", lang);
  } catch {
    // private mode: the choice lasts this visit
  }
}

/** A language's own name, capitalized: Русский, English. */
export function languageName(lang: string): string {
  let name = lang;
  try {
    name = new Intl.DisplayNames([lang], { type: "language" }).of(lang) ?? lang;
  } catch {
    // an unknown code: shown as it is
  }
  return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
}
