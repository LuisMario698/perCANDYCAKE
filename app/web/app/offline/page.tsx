"use client";

import Link from "next/link";
import { IconUtensils } from "@/components/Icons";
import { useLang } from "@/components/LangProvider";
import { PageHeader } from "@/components/PageHeader";

export default function Offline() {
  const { t } = useLang();
  return (
    <>
      <PageHeader current="other" />
      <main className="offline-wrap">
        <div className="offline-card glass-surface-card">
          <h1 className="h-display">{t("offline.title")}</h1>
          <p className="lead">{t("offline.body")}</p>
          <Link className="btn btn-primary btn-lg" href="/">
            <IconUtensils size={18} />
            <span>{t("offline.cta")}</span>
          </Link>
        </div>
      </main>
    </>
  );
}
