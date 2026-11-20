"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale } = useApp();
  const text = translations[locale];

  useEffect(() => {
    // Технические подробности — только в консоль, не пользователю.
    console.error("[app] route error", { digest: error.digest });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="ui-panel w-full max-w-md">
        <ErrorState
          title={text.common.error}
          body={text.common.errorBody}
          action={
            <Button onClick={reset} icon={<RotateCcw size={16} />}>
              {text.common.retry}
            </Button>
          }
        />
      </div>
    </div>
  );
}
