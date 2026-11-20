"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Download, ImagePlus, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { z } from "zod";
import { saveBlob } from "@/lib/document-export";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useApp } from "@/components/app-provider";
import GeneratorShell from "@/components/generator-shell";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Skeleton } from "@/components/ui/feedback";

const imageStatusSchema = z.object({
  aiConfigured: z.boolean(),
  imageGenerationConfigured: z.boolean(),
  supabaseConfigured: z.boolean(),
});
const assetSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  prompt: z.string(),
  storage_path: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  url: z.url(),
});
const assetListSchema = z.object({ assets: z.array(assetSchema) });
const generateResultSchema = z.object({ asset: assetSchema });

type Asset = z.infer<typeof assetSchema>;

const styles = ["Қазақы ою-өрнек", "Минималистік инфографика", "Акварель", "Реалистік", "Ғылыми иллюстрация"] as const;
const aspectRatios = ["1:1", "4:3", "16:9", "9:16"] as const;

function readError(value: unknown, fallback: string) {
  if (value && typeof value === "object" && "error" in value && typeof value.error === "string") {
    return value.error;
  }
  return fallback;
}

export default function ImageGeneratorWorkspace() {
  const { locale } = useApp();
  const isRu = locale === "ru";
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<(typeof styles)[number]>(styles[0]);
  const [aspectRatio, setAspectRatio] = useState<(typeof aspectRatios)[number]>("16:9");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [imageGenerationConfigured, setImageGenerationConfigured] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const t = isRu
    ? {
      title: "Создать учебное изображение",
      desc: "Опишите наглядность для урока, выберите стиль и формат. Готовое изображение сохраняется в личном хранилище Supabase.",
      promptLabel: "Опишите изображение",
      promptPh: "Например: понятная научная схема растительной клетки для 7 класса по биологии, без подписей...",
      style: "Стиль",
      ratio: "Формат кадра",
      signIn: "Чтобы создавать изображения, войдите в аккаунт учителя.",
      signInLink: "Войти",
      noAi: "Конфигурация Lareper API на сервере неполная. Не вводите секретный ключ в браузер.",
      noImageModel: "Для генерации изображений задайте на сервере подтверждённое значение OPENAI_IMAGE_MODEL. Работу направления можно проверить в Настройках.",
      noSupabase: "Supabase не настроен; сохранение изображений в личное хранилище недоступно.",
      generate: "Создать изображение",
      generating: "Создаём изображение...",
      generated: "Изображение создано и сохранено в ваш проект.",
      generateFailed: "Не удалось создать изображение.",
      invalidResult: "Результат генерации возвращён в некорректной структуре.",
      safeTitle: "Безопасное хранение",
      safeBody: "API-ключ Lareper используется только на сервере. Созданные файлы хранятся в личном хранилище, ссылки обновляются через час.",
      user: "Пользователь",
      noAccount: "не вошли",
      maxSize: "Максимальный размер файла: 10 MB",
      saved: "сохранённых изображений",
      recent: "Последние изображения",
      recentHint: "Каждое изображение автоматически сохраняется в ваш проект.",
      refresh: "Обновить",
      empty: "Сохранённых изображений пока нет.",
      emptyGuest: "Войдите в аккаунт учителя, чтобы видеть сохранённые изображения.",
      download: "Скачать",
      downloadFailed: "Не удалось скачать изображение.",
      listFailed: "Не удалось получить список изображений.",
      listInvalid: "Список изображений возвращён в некорректной структуре.",
      statusFailed: "Не удалось определить состояние конфигурации AI.",
      accountFailed: "Не удалось проверить аккаунт учителя.",
      refreshFailed: "Не удалось обновить изображения.",
      sessionCheck: "Проверка аккаунта...",
    }
    : {
      title: "Оқу суретін жасау",
      desc: "Сабаққа арналған көрнекілікті сипаттап, стиль мен пішімді таңдаңыз. Дайын сурет жеке Supabase қоймасында сақталады.",
      promptLabel: "Суретті сипаттаңыз",
      promptPh: "Мысалы: 7-сынып биологиясына арналған өсімдік жасушасының анық ғылыми схемасы...",
      style: "Стиль",
      ratio: "Кадр пішімі",
      signIn: "Сурет жасау үшін мұғалім аккаунтына кіріңіз.",
      signInLink: "Кіру",
      noAi: "Сервердегі Lareper API конфигурациясы толық емес. Құпия кілтті браузерге енгізбеңіз.",
      noImageModel: "Сурет жасау үшін расталған OPENAI_IMAGE_MODEL мәнін серверге енгізіңіз. Бағыттың жұмысын Баптаулардан тексеруге болады.",
      noSupabase: "Supabase конфигурациясы жоқ; суреттерді жеке қоймаға сақтау мүмкін емес.",
      generate: "Сурет жасау",
      generating: "Сурет жасалып жатыр...",
      generated: "Сурет жасалып, жеке жобаңызға сақталды.",
      generateFailed: "Сурет генерациясы орындалмады.",
      invalidResult: "Генерация нәтижесі жарамсыз құрылымда қайтарылды.",
      safeTitle: "Қауіпсіз сақтау",
      safeBody: "Lareper API кілті тек серверде қолданылады. Жасалған файлдар жеке қоймада сақталып, сілтемелері бір сағаттан соң жаңартылады.",
      user: "Пайдаланушы",
      noAccount: "аккаунтқа кірмеген",
      maxSize: "Максимал файл өлшемі: 10 MB",
      saved: "сақталған сурет",
      recent: "Соңғы суреттер",
      recentHint: "Әр сурет жобаңызға автоматты түрде сақталады.",
      refresh: "Жаңарту",
      empty: "Әзірге сақталған сурет жоқ.",
      emptyGuest: "Сақталған суреттерді көру үшін мұғалім аккаунтына кіріңіз.",
      download: "Жүктеу",
      downloadFailed: "Суретті жүктеу мүмкін болмады.",
      listFailed: "Суреттер тізімін алу мүмкін болмады.",
      listInvalid: "Суреттер тізімі жарамсыз құрылымда қайтарылды.",
      statusFailed: "AI конфигурациясының күйін анықтау мүмкін болмады.",
      accountFailed: "Мұғалім аккаунтын тексеру мүмкін болмады.",
      refreshFailed: "Суреттерді жаңарту мүмкін болмады.",
      sessionCheck: "Аккаунт тексерілуде...",
    };

  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);
    try {
      const response = await fetch("/api/ai/images", { cache: "no-store" });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, t.listFailed));
      const parsed = assetListSchema.safeParse(result);
      if (!parsed.success) throw new Error(t.listInvalid);
      setAssets(parsed.data.assets);
    } finally {
      setLoadingAssets(false);
    }
  }, [t.listFailed, t.listInvalid]);

  useEffect(() => {
    let active = true;
    if (supabase) {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!active) return;
        if (error) setErrorMessage(t.accountFailed);
        setUserEmail(data.session?.user.email || null);
      });
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (active) {
          setUserEmail(session?.user.email || null);
          if (!session) setAssets([]);
        }
      });
      void fetch("/api/ai/status", { cache: "no-store" })
        .then(async (response) => {
          const parsed = imageStatusSchema.safeParse(await response.json());
          if (!active) return;
          if (!response.ok || !parsed.success) throw new Error(t.statusFailed);
          setAiConfigured(parsed.data.aiConfigured);
          setImageGenerationConfigured(parsed.data.imageGenerationConfigured);
          setSupabaseConfigured(parsed.data.supabaseConfigured);
        })
        .catch((error: unknown) => {
          if (active) setErrorMessage(error instanceof Error ? error.message : t.statusFailed);
        });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }
    return () => { active = false; };
  }, [supabase, t.accountFailed, t.statusFailed]);

  useEffect(() => {
    if (!userEmail) return;
    let active = true;
    void fetch("/api/ai/images", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) throw new Error(readError(result, t.listFailed));
        const parsed = assetListSchema.safeParse(result);
        if (!parsed.success) throw new Error(t.listInvalid);
        if (active) setAssets(parsed.data.assets);
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(error instanceof Error ? error.message : t.listFailed);
      });
    return () => { active = false; };
  }, [userEmail, t.listFailed, t.listInvalid]);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setMessage("");
    try {
      const response = await fetch("/api/ai/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, style, aspectRatio }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, t.generateFailed));
      const parsed = generateResultSchema.safeParse(result);
      if (!parsed.success) throw new Error(t.invalidResult);
      setAssets((current) => [parsed.data.asset, ...current.filter((asset) => asset.id !== parsed.data.asset.id)]);
      setMessage(t.generated);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.generateFailed);
    } finally {
      setBusy(false);
    }
  }

  async function download(asset: Asset) {
    try {
      const response = await fetch(asset.url);
      if (!response.ok) throw new Error(t.downloadFailed);
      const blob = await response.blob();
      const mimeType = typeof asset.metadata.mimeType === "string" ? asset.metadata.mimeType : "image/png";
      saveBlob(blob, `ustazlab-${asset.id}.${mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1]}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.downloadFailed);
    }
  }

  const canGenerate = Boolean(userEmail) && aiConfigured && imageGenerationConfigured && supabaseConfigured;

  const notices = [
    !userEmail ? { tone: "info" as const, body: t.signIn, link: true } : null,
    userEmail && !aiConfigured ? { tone: "warning" as const, body: t.noAi } : null,
    userEmail && aiConfigured && !imageGenerationConfigured ? { tone: "warning" as const, body: t.noImageModel } : null,
    userEmail && !supabaseConfigured ? { tone: "warning" as const, body: t.noSupabase } : null,
  ].filter(Boolean) as { tone: "info" | "warning"; body: string; link?: boolean }[];

  const formPanel = (
    <Card className="p-5 sm:p-6">
      <form onSubmit={generate} className="space-y-4">
        <Textarea
          label={t.promptLabel}
          required
          minLength={20}
          maxLength={3000}
          rows={5}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t.promptPh}
          hint={`${prompt.length}/3000`}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t.style}
            value={style}
            onChange={(event) => {
              const next = styles.find((item) => item === event.target.value);
              if (next) setStyle(next);
            }}
          >
            {styles.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
          <Select
            label={t.ratio}
            value={aspectRatio}
            onChange={(event) => {
              const next = aspectRatios.find((item) => item === event.target.value);
              if (next) setAspectRatio(next);
            }}
          >
            {aspectRatios.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </div>

        {notices.map((notice) => (
          <div
            key={notice.body}
            className="rounded-[10px] border p-3 text-[13px] leading-5"
            style={{
              borderColor: notice.tone === "warning" ? "var(--color-warning)" : "var(--color-border)",
              background: notice.tone === "warning" ? "var(--color-warning-soft)" : "var(--color-surface-2)",
              color: notice.tone === "warning" ? "var(--color-warning)" : "var(--color-fg-muted)",
            }}
            role={notice.tone === "warning" ? "alert" : undefined}
          >
            {notice.body}
            {notice.link && (
              <> <Link href="/login" className="font-bold underline" style={{ color: "var(--color-accent)" }}>{t.signInLink}</Link></>
            )}
          </div>
        ))}

        <Button type="submit" block size="lg" loading={busy} disabled={!canGenerate} icon={<Sparkles size={17} />}>
          {busy ? t.generating : t.generate}
        </Button>
      </form>

      <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <ShieldCheck size={17} style={{ color: "var(--color-success)" }} aria-hidden />
          <h3 className="text-[14px] font-bold" style={{ color: "var(--color-fg)" }}>{t.safeTitle}</h3>
        </div>
        <p className="mt-2 text-[12px] leading-5" style={{ color: "var(--color-fg-muted)" }}>{t.safeBody}</p>
        <dl className="mt-3 space-y-1 text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>
          <div className="flex gap-1.5"><dt>{t.user}:</dt><dd className="truncate">{userEmail || t.noAccount}</dd></div>
          <div>{t.maxSize}</div>
          <div>{assets.length} {t.saved}</div>
        </dl>
      </div>
    </Card>
  );

  const resultPanel = (
    <div className="space-y-4">
      {errorMessage && (
        <div className="rounded-[10px] border p-3 text-[13px] leading-5" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)", color: "var(--color-danger)" }} role="alert">
          {errorMessage}
        </div>
      )}
      {message && (
        <div className="rounded-[10px] border p-3 text-[13px] leading-5" style={{ borderColor: "var(--color-success)", background: "var(--color-success-soft)", color: "var(--color-success)" }} role="status">
          {message}
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{t.recent}</h2>
            <p className="mt-1 text-[12px]" style={{ color: "var(--color-fg-subtle)" }}>{t.recentHint}</p>
          </div>
          {userEmail && (
            <Button
              variant="outline"
              size="sm"
              loading={loadingAssets}
              icon={<RefreshCw size={14} />}
              onClick={() => void loadAssets().catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : t.refreshFailed))}
            >
              {t.refresh}
            </Button>
          )}
        </div>

        {busy && (
          <div className="mt-4">
            <Skeleton className="aspect-video w-full" />
          </div>
        )}

        {assets.length === 0 && !busy ? (
          <EmptyState
            icon={ImagePlus}
            title={userEmail ? t.empty : t.emptyGuest}
            ornament
            action={!userEmail ? <Link href="/login"><Button size="sm">{t.signInLink}</Button></Link> : undefined}
          />
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {assets.map((asset) => (
              <article key={asset.id} className="ui-card overflow-hidden">
                <Image src={asset.url} alt={asset.title} width={640} height={400} unoptimized className="aspect-video w-full object-cover" />
                <div className="space-y-2.5 p-3.5">
                  <p className="line-clamp-2 text-[13px] font-semibold" style={{ color: "var(--color-fg)" }}>{asset.title}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>
                      {new Date(asset.created_at).toLocaleString(isRu ? "ru-RU" : "kk-KZ")}
                    </span>
                    <Button variant="outline" size="sm" icon={<Download size={13} />} onClick={() => void download(asset)}>
                      {t.download}
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  return (
    <GeneratorShell
      icon={ImagePlus}
      title={t.title}
      description={t.desc}
      form={formPanel}
      result={resultPanel}
    />
  );
}
