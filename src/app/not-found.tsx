"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Ornament } from "@/components/ui/feedback";
import Logo from "@/components/brand/Logo";

export default function NotFound() {
  const { locale } = useApp();
  const text = translations[locale];

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
      <Logo size={40} />
      <Ornament className="ui-ornament mt-8" width={140} />
      <span className="ui-state__icon mt-6"><Compass size={26} strokeWidth={1.8} /></span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight" style={{ color: "var(--color-fg)" }}>
        {text.common.notFoundTitle}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed" style={{ color: "var(--color-fg-muted)" }}>
        {text.common.notFoundBody}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Link href="/dashboard"><Button>{text.common.goDashboard}</Button></Link>
        <Link href="/"><Button variant="outline">{text.common.goHome}</Button></Link>
      </div>
    </div>
  );
}
