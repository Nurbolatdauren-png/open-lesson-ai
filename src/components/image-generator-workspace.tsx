"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Download, ImagePlus, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { z } from "zod";
import { saveBlob } from "@/lib/document-export";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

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
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<(typeof styles)[number]>(styles[0]);
  const [aspectRatio, setAspectRatio] = useState<(typeof aspectRatios)[number]>("16:9");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [busy, setBusy] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [imageGenerationConfigured, setImageGenerationConfigured] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const loadAssets = useCallback(async () => {
    const response = await fetch("/api/ai/images", { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok) throw new Error(readError(result, "Суреттер тізімін алу мүмкін болмады."));
    const parsed = assetListSchema.safeParse(result);
    if (!parsed.success) throw new Error("Суреттер тізімі жарамсыз құрылымда қайтарылды.");
    setAssets(parsed.data.assets);
  }, []);

  useEffect(() => {
    let active = true;
    if (supabase) {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!active) return;
        if (error) setErrorMessage("Мұғалім аккаунтын тексеру мүмкін болмады.");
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
          if (!response.ok || !parsed.success) throw new Error("AI конфигурациясының күйін анықтау мүмкін болмады.");
          setAiConfigured(parsed.data.aiConfigured);
          setImageGenerationConfigured(parsed.data.imageGenerationConfigured);
          setSupabaseConfigured(parsed.data.supabaseConfigured);
        })
        .catch((error: unknown) => {
          if (active) setErrorMessage(error instanceof Error ? error.message : "AI күйін тексеру мүмкін болмады.");
        });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }
    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    if (!userEmail) return;
    let active = true;
    void fetch("/api/ai/images", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) throw new Error(readError(result, "Суреттер тізімін алу мүмкін болмады."));
        const parsed = assetListSchema.safeParse(result);
        if (!parsed.success) throw new Error("Суреттер тізімі жарамсыз құрылымда қайтарылды.");
        if (active) setAssets(parsed.data.assets);
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(error instanceof Error ? error.message : "Суреттер тізімін алу мүмкін болмады.");
      });
    return () => {
      active = false;
    };
  }, [loadAssets, userEmail]);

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
      if (!response.ok) throw new Error(readError(result, "Сурет генерациясы орындалмады."));
      const parsed = generateResultSchema.safeParse(result);
      if (!parsed.success) throw new Error("Генерация нәтижесі жарамсыз құрылымда қайтарылды.");
      setAssets((current) => [parsed.data.asset, ...current.filter((asset) => asset.id !== parsed.data.asset.id)]);
      setMessage("Сурет жасалып, жеке жобаңызға сақталды.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Сурет генерациясы сәтсіз аяқталды.");
    } finally {
      setBusy(false);
    }
  }

  async function download(asset: Asset) {
    try {
      const response = await fetch(asset.url);
      if (!response.ok) throw new Error("Суретті жүктеу мүмкін болмады.");
      const blob = await response.blob();
      const mimeType = typeof asset.metadata.mimeType === "string" ? asset.metadata.mimeType : "image/png";
      saveBlob(blob, `open-lesson-${asset.id}.${mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1]}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Суретті жүктеу мүмкін болмады.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#56704f]">OPEN LESSON AI сурет студиясы</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">Оқу суретін жасау</h1>
        <p className="max-w-3xl text-sm leading-6 text-slate-600">
          Сабаққа арналған көрнекілікті сипаттап, стиль мен пішімді таңдаңыз. Дайын сурет жеке Supabase қоймасында сақталады.
        </p>
      </header>

      {errorMessage && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMessage}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form onSubmit={generate} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block space-y-2">
            <span className="text-sm font-semibold text-slate-700">Суретті сипаттаңыз</span>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              minLength={20}
              maxLength={3000}
              required
              rows={5}
              placeholder="Мысалы: 7-сынып биологиясына арналған өсімдік жасушасының қазақша белгілері жоқ анық ғылыми схемасы..."
              className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#73906a] focus:ring-4 focus:ring-[#eaf0e7]"
            />
            <span className="block text-right text-xs text-slate-400">{prompt.length}/3000</span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">Стиль</span>
              <select value={style} onChange={(event) => {
                const next = styles.find((item) => item === event.target.value);
                if (next) setStyle(next);
              }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
                {styles.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">Кадр пішімі</span>
              <select value={aspectRatio} onChange={(event) => {
                const next = aspectRatios.find((item) => item === event.target.value);
                if (next) setAspectRatio(next);
              }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
                {aspectRatios.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>

          {!userEmail && (
            <p className="rounded-xl bg-[#f5f7f3] px-4 py-3 text-sm text-slate-600">
              Сурет жасау үшін <Link href="/ai-chat" className="font-bold text-[#244b36] underline">мұғалім аккаунтына кіріңіз</Link>.
            </p>
          )}
          {userEmail && !aiConfigured && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Сервердегі Lareper API конфигурациясы толық емес. Құпия кілтті браузерге енгізбеңіз.
            </p>
          )}
          {userEmail && aiConfigured && !imageGenerationConfigured && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Сурет жасау үшін Lareper қолдайтыны расталған OPENAI_IMAGE_MODEL мәнін серверге енгізіңіз. Бұл API бағытының жұмысын Баптаулардан тексеруге болады.
            </p>
          )}
          {userEmail && !supabaseConfigured && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Supabase конфигурациясы жоқ; суреттерді жеке қоймаға сақтау мүмкін емес.
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !userEmail || !aiConfigured || !imageGenerationConfigured || !supabaseConfigured}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#244b36] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3c2a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <LoaderCircle className="animate-spin" size={18} /> : <Sparkles size={18} />}
            {busy ? "Сурет жасалып жатыр..." : "OPEN LESSON AI арқылы сурет жасау"}
          </button>
        </form>

        <aside className="rounded-3xl border border-slate-200 bg-[#f6f7f3] p-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#44634a] shadow-sm">
            <ImagePlus size={23} />
          </div>
          <h2 className="font-bold text-navy">Қауіпсіз сақтау</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Lareper API кілті тек серверде қолданылады. Жасалған файлдар жеке қоймада сақталып, сілтемелері бір сағаттан соң жаңартылады.
          </p>
          <div className="mt-5 space-y-2 text-xs text-slate-500">
            <p>Пайдаланушы: {userEmail || "аккаунтқа кірмеген"}</p>
            <p>Максимал файл өлшемі: 10 MB</p>
            <p>Үлгі: {assets.length} сақталған сурет</p>
          </div>
        </aside>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-navy">Соңғы суреттер</h2>
            <p className="mt-1 text-sm text-slate-500">Әр сурет жобаңызға автоматты түрде сақталады.</p>
          </div>
          {userEmail && (
            <button type="button" onClick={() => void loadAssets().catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : "Суреттерді жаңарту мүмкін болмады."))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              <RefreshCw size={15} /> Жаңарту
            </button>
          )}
        </div>
        {assets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
            {userEmail ? "Әзірге сақталған сурет жоқ." : "Сақталған суреттерді көру үшін мұғалім аккаунтына кіріңіз."}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {assets.map((asset) => (
              <article key={asset.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <Image src={asset.url} alt={asset.title} width={640} height={400} unoptimized className="aspect-video w-full object-cover" />
                <div className="space-y-3 p-4">
                  <p className="line-clamp-2 text-sm font-semibold text-slate-800">{asset.title}</p>
                  <p className="text-xs text-slate-500">{new Date(asset.created_at).toLocaleString("kk-KZ")}</p>
                  <button type="button" onClick={() => void download(asset)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                    <Download size={14} /> Жүктеу
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
