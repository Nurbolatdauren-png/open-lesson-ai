"use client";

import { useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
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
  label,
}: SourceMaterialInputProps) {
  const { notify, locale } = useApp();
  const isRu = locale === "ru";
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState(false);

  const t = isRu
    ? {
      label: label || "Учебный материал",
      hint: "Загрузите DOCX/PDF или вставьте текст. Точные данные в плане берутся из этого материала.",
      upload: "Загрузить DOCX / PDF",
      reading: "Читаем...",
      wrongFormat: "Выберите файл в формате DOCX или PDF.",
      readFailed: "Не удалось прочитать файл.",
      readOk: "Учебный материал прочитан.",
      truncated: "Материал прочитан, но часть свыше 50 000 символов сокращена.",
      readError: "Ошибка при чтении файла.",
      placeholder: "Вставьте текст из учебника или учебного материала...",
      chars: "символов",
    }
    : {
      label: label || "Оқу материалы",
      hint: "DOCX/PDF жүктеңіз немесе мәтінді енгізіңіз. Жоспардағы нақты дерек осы материалдан алынады.",
      upload: "DOCX / PDF жүктеу",
      reading: "Оқылып жатыр...",
      wrongFormat: "DOCX немесе PDF пішіміндегі файлды таңдаңыз.",
      readFailed: "Файлды оқу мүмкін болмады.",
      readOk: "Оқу материалы оқылды.",
      truncated: "Материал оқылды, бірақ 50 000 таңбадан асқан бөлігі қысқартылды.",
      readError: "Файлды оқу кезінде қате пайда болды.",
      placeholder: "Оқулықтан немесе оқу материалынан мәтінді осында енгізіңіз...",
      chars: "таңба",
    };

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      notify(t.wrongFormat);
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
          : t.readFailed;
        throw new Error(message);
      }
      onTextChange(result.text);
      onSourceNameChange("name" in result && typeof result.name === "string" ? result.name : file.name);
      notify(t.readOk);
      if ("truncated" in result && result.truncated === true) notify(t.truncated);
    } catch (error) {
      notify(error instanceof Error ? error.message : t.readError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[12px] border p-4" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)" }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="ui-label" style={{ marginBottom: 4 }}>{t.label}</p>
          <p className="text-[12px] leading-5" style={{ color: "var(--color-fg-subtle)" }}>{t.hint}</p>
        </div>
        <FileText size={18} className="mt-0.5 shrink-0" style={{ color: "var(--color-accent)" }} aria-hidden />
      </div>

      <label
        className="ui-upload"
        data-drag={drag}
        onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDrag(false);
          void handleUpload(event.dataTransfer.files?.[0]);
        }}
      >
        {loading ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <Upload size={20} aria-hidden />}
        <span className="text-[13px] font-semibold">{loading ? t.reading : t.upload}</span>
        {sourceName && <span className="max-w-full truncate text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>{sourceName}</span>}
        <input
          type="file"
          accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={loading}
          className="sr-only"
          aria-label={t.upload}
          onChange={(event) => {
            void handleUpload(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>

      <textarea
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        maxLength={50_000}
        rows={5}
        placeholder={t.placeholder}
        aria-label={t.label}
        className="ui-textarea"
      />
      <p className="text-right text-[11px]" style={{ color: "var(--color-fg-subtle)" }}>
        {text.length.toLocaleString(isRu ? "ru-RU" : "kk-KZ")} / 50 000 {t.chars}
      </p>
    </div>
  );
}
