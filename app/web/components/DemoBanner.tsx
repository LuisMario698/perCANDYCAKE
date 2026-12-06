"use client";

import { useLang } from "./LangProvider";

export function DemoBanner() {
  const { t } = useLang();
  return (
    <p className="demo-banner" role="note">
      {t("banner")}
    </p>
  );
}
