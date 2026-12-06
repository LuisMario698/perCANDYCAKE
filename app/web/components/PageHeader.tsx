"use client";

import Link from "next/link";
import { LangToggle, useLang } from "./LangProvider";

export function PageHeader() {
  const { t } = useLang();
  return (
    <header className="page-header">
      <Link href="/" className="back-link">
        <img src="/img/logo.png" alt="Candy Cake" width={800} height={143} className="logo logo-sm" />
        <span className="sr-only">{t("page.back")}</span>
      </Link>
      <LangToggle />
    </header>
  );
}
