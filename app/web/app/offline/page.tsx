"use client";

import Link from "next/link";
import { useLang } from "@/components/LangProvider";

export default function Offline() {
  const { t } = useLang();
  return (
    <main className="page narrow center-block">
      <h1 className="h-display">{t("offline.title")}</h1>
      <p className="lead">{t("offline.body")}</p>
      <Link className="btn btn-primary" href="/">
        {t("offline.cta")}
      </Link>
    </main>
  );
}
