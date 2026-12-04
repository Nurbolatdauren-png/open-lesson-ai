export const brand = {
  name: "UstazLab",
  slogan: {
    kk: "Ұстазға арналған ақылды құралдар.",
    ru: "Умные инструменты для учителя.",
  },
  description: {
    kk: "Қазақстан мұғалімдеріне арналған сабақ жоспарлары, тапсырмалар, презентациялар және интерактивті тесттер.",
    ru: "Планы уроков, задания, презентации и интерактивные тесты для учителей Казахстана.",
  },
} as const;

export function getSiteUrl(): URL | undefined {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return undefined;
    return new URL(url.origin);
  } catch {
    return undefined;
  }
}
