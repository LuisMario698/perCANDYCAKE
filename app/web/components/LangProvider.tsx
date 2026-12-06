"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { detectLang, t as translate, type Key, type Lang } from "@/lib/i18n";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string };
const LangContext = createContext<Ctx>({ lang: "es", setLang: () => {}, t: (k) => translate("es", k) });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("es");
  useEffect(() => {
    setLangState(detectLang(localStorage.getItem("cc_lang"), navigator.language));
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "es-MX";
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem("cc_lang", l);
    setLangState(l);
  }, []);
  const t = useCallback((k: Key) => translate(lang, k), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  return (
    <button type="button" className={`lang-toggle ${className}`} onClick={() => setLang(lang === "es" ? "en" : "es")} lang={lang === "es" ? "en" : "es"}>
      {t("lang.switch")}
    </button>
  );
}
