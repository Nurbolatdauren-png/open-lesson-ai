"use client";

import { useState } from "react";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { useApp } from "@/components/app-provider";

interface SourceMaterialInputProps {
  text: string;
  sourceName: string;
  onTextChange: (value: string) => void;
  onSourceNameChange: (value: string) => void;
  label?: string;
}

export default function SourceMaterialInput({
  text,
  sourceName,
  onTextChange,
  onSourceNameChange,
  label = "Оқу материалы",
}: SourceMaterialInputProps) {
  const { notify } = useApp();
  const [loading, setLoading] = useState(false);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024 || file.size === 0) {
      notify("Файл бос немесе өлшемі 4 МБ-тан үлкен.");
      return;
    }
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      notify("DOCX немесе PDF пішіміндегі файлды таңдаңыз.");
      return;
    }
    setLoading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch("/api/material/extract", { method: "POST", body: data });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !("text" in result) || typeof result.text !== "string") {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Файлды оқу мүмкін болмады.";
        throw new Error(message);
      }
      onTextChange(result.text);
      onSourceNameChange("name" in result && typeof result.name === "string" ? result.name : file.name);
      notify("Оқу материалы оқылды.");
      if ("truncated" in result && result.truncated === true) {
        notify("Материал оқылды, бірақ 50 000 таңбадан асқан бөлігі қысқартылды.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Файлды оқу кезінде қате пайда болды.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="block text-sm font-bold text-slate-800">{label}</span>
          <p className="mt-1 text-xs leading-5 text-slate-500">DOCX/PDF жүктеңіз немесе мәтінді енгізіңіз. Жоспардағы нақты дерек осы материалдан алынады.</p>
        </div>
        <FileText size={18} className="mt-0.5 shrink-0 text-emerald-700" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
          {loading ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}
          {loading ? "Оқылып жатыр..." : "DOCX / PDF жүктеу"}
          <input
            id="source-material"
            type="file"
            accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={loading}
            className="sr-only"
            onChange={(event) => {
              void handleUpload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {sourceName && <span className="max-w-full truncate text-xs text-slate-500">{sourceName}</span>}
      </div>
      <textarea
        aria-label={label}
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        maxLength={50_000}
        rows={5}
        placeholder="Мұғалім таңдаған оқулықтан немесе оқу материалынан мәтінді осында енгізіңіз..."
        className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-700 outline-none placeholder:text-slate-400 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
      />
      <p className="text-right text-[11px] text-slate-400">{text.length.toLocaleString("kk-KZ")} / 50 000 таңба</p>
    </div>
  );
}
