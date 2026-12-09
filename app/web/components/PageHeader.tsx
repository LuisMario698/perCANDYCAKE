"use client";

import Link from "next/link";
import { IconArrowLeft } from "./Icons";
import { LangToggle, useLang } from "./LangProvider";

export function PageHeader() {
  const { t } = useLang();
  return (
    <header className="page-header-wrap">
      <div className="page-header">
        <Link href="/" className="back-link">
          <span className="back-pill" aria-hidden="true">
            <IconArrowLeft size={16} />
          </span>
          <img src="/img/logo.png" alt="Candy Cake" width={800} height={143} className="logo logo-sm" />
          <span className="sr-only">{t("page.back")}</span>
        </Link>
        <LangToggle className="lang-pill-light" />
      </div>
    </header>
  );
}
