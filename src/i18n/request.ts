import { getRequestConfig } from "next-intl/server";

// English only for the MVP. Thai ("th") will be added later by
// creating messages/th.json and reading the locale from a cookie.
export const locales = ["en"] as const;
export const defaultLocale = "en";

export default getRequestConfig(async () => {
  const locale = defaultLocale;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
