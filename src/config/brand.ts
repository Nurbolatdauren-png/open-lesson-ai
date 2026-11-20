/**
 * Централизованная конфигурация бренда UstazLab.
 * Единственный источник названия, слоганов, описаний и URL сайта.
 * Не дублируйте эти значения в компонентах — импортируйте отсюда.
 *
 * Проект ранее назывался Open Lesson AI. Текущее название продукта — UstazLab.
 * Технические идентификаторы (package name, ключи localStorage, enum AI-режимов,
 * маршрут /open-lesson, имена миграций) намеренно сохранены для совместимости.
 */

export const BRAND_NAME = "UstazLab";

export const BRAND_TAGLINE_KZ = "Ұстазға арналған ақылды құралдар";

export const BRAND_TAGLINE_RU = "Умные инструменты для учителя";

/** Публичный URL сайта. Задаётся через NEXT_PUBLIC_SITE_URL; домен не хардкодится. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");

/**
 * Адрес поддержки. В проекте подтверждённого адреса нет, поэтому значение
 * берётся из окружения и остаётся пустым, пока владелец его не задаст.
 */
export const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "").trim();

export const BRAND_DESCRIPTION_KZ =
  "UstazLab — мұғалімдерге арналған ақылды құралдар платформасы. ҚМЖ, ашық сабақ, презентациялар, тапсырмалар және басқа оқу материалдарын дайындаңыз.";

export const BRAND_DESCRIPTION_RU =
  "UstazLab — платформа умных инструментов для учителей. Создавайте КСП, открытые уроки, презентации, задания и другие учебные материалы.";

/**
 * Объект совместимости с существующими импортами (`brand.name`, `brand.shortName`, …).
 * Значения производные от констант выше — дублирования нет.
 */
export const brand = {
  name: BRAND_NAME,
  shortName: BRAND_NAME,
  taglineKk: BRAND_TAGLINE_KZ,
  taglineRu: BRAND_TAGLINE_RU,
  descriptionKk: BRAND_DESCRIPTION_KZ,
  descriptionRu: BRAND_DESCRIPTION_RU,
  seoTitle: `${BRAND_NAME} — ${BRAND_TAGLINE_KZ}`,
  siteUrl: SITE_URL,
  supportEmail: SUPPORT_EMAIL,
} as const;

export type Brand = typeof brand;
