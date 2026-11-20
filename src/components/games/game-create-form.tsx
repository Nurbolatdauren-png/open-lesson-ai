"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy, Gamepad2, Link2, Loader2, Pencil, Play, Plus, RefreshCw, Save, Trash2, X,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { isKazakhGameWord, normalizeWord } from "@/lib/kazakh-letters";
import { GAME_CATEGORIES, GAME_WORD_COUNTS } from "@/lib/games/registry";
import type { GameCategory, GameWord, SavedGame } from "@/lib/games/types";
import EmojiPicker from "@/components/games/emoji-picker";

const CATEGORY_KEYS: Record<GameCategory, keyof typeof translations.kk.games.categories> = {
  "аралас": "mixed",
  "жануарлар": "animals",
  "жемістер мен көкөністер": "fruits",
  "мектеп": "school",
  "табиғат": "nature",
  "тағам": "food",
  "көлік": "transport",
  "үй мен отбасы": "home",
};

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fallback ниже
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function GameCreateForm() {
  const { locale, notify } = useApp();
  const router = useRouter();
  const text = translations[locale].games;

  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState(1);
  const [category, setCategory] = useState<GameCategory>("аралас");
  const [count, setCount] = useState(10);
  const [words, setWords] = useState<GameWord[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedGame, setSavedGame] = useState<SavedGame | null>(null);

  const [newWord, setNewWord] = useState("");
  const [newEmoji, setNewEmoji] = useState("❓");
  const [newWordError, setNewWordError] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");

  const [myGames, setMyGames] = useState<SavedGame[]>([]);
  const [myGamesStatus, setMyGamesStatus] = useState<"loading" | "ready" | "error" | "guest">("loading");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadMyGames = useCallback(async () => {
    try {
      const response = await fetch("/api/games", { cache: "no-store" });
      if (response.status === 401) {
        setMyGamesStatus("guest");
        return;
      }
      if (!response.ok) {
        setMyGamesStatus("error");
        return;
      }
      const result: unknown = await response.json();
      if (result && typeof result === "object" && "games" in result && Array.isArray(result.games)) {
        setMyGames(result.games as SavedGame[]);
        setMyGamesStatus("ready");
      } else {
        setMyGamesStatus("error");
      }
    } catch {
      setMyGamesStatus("error");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadMyGames(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadMyGames]);

  // Escape закрывает модальное подтверждение удаления.
  useEffect(() => {
    if (!confirmDeleteId) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmDeleteId(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirmDeleteId]);

  const prepareWords = useCallback(async () => {
    setPreparing(true);
    setSavedGame(null);
    try {
      const response = await fetch("/api/games/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "vowels-consonants", grade, category, count, exclude: [] }),
      });
      if (!response.ok) throw new Error("failed");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("words" in result) || !Array.isArray(result.words)) {
        throw new Error("bad-shape");
      }
      const fresh = (result.words as GameWord[]).filter((w) => w && typeof w.word === "string" && typeof w.emoji === "string");
      if (fresh.length === 0) throw new Error("empty");
      setWords(fresh);
      notify(text.wordsReady);
    } catch {
      notify(text.generateError);
    } finally {
      setPreparing(false);
    }
  }, [grade, category, count, notify, text]);

  const addWord = useCallback(() => {
    const word = normalizeWord(newWord.trim());
    if (!word || !isKazakhGameWord(word)) {
      setNewWordError(true);
      return;
    }
    if (words.length >= 20) {
      notify(text.maxWords);
      return;
    }
    if (words.some((w) => normalizeWord(w.word) === word)) {
      setNewWordError(true);
      return;
    }
    setWords((current) => [...current, { word, emoji: newEmoji || "❓" }]);
    setNewWord("");
    setNewEmoji("❓");
    setNewWordError(false);
    setSavedGame(null);
    notify(text.wordAdded);
  }, [newWord, newEmoji, words, notify, text]);

  const removeWord = useCallback((index: number) => {
    setWords((current) => current.filter((_, i) => i !== index));
    setSavedGame(null);
    notify(text.wordRemoved);
  }, [notify, text]);

  const replaceWord = useCallback(async (index: number) => {
    try {
      const response = await fetch("/api/games/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vowels-consonants", grade, category, count: 1,
          exclude: words.map((w) => w.word).slice(0, 50),
        }),
      });
      if (!response.ok) throw new Error("failed");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("words" in result) || !Array.isArray(result.words) || result.words.length === 0) {
        throw new Error("empty");
      }
      const replacement = result.words[0] as GameWord;
      setWords((current) => current.map((w, i) => (i === index ? replacement : w)));
      setSavedGame(null);
      notify(text.wordReplaced);
    } catch {
      notify(text.generateError);
    }
  }, [grade, category, words, notify, text]);

  const commitEdit = useCallback((index: number) => {
    const word = normalizeWord(editValue.trim());
    if (!word || !isKazakhGameWord(word) || words.some((w, i) => i !== index && normalizeWord(w.word) === word)) {
      notify(text.invalidWord);
      return;
    }
    setWords((current) => current.map((w, i) => (i === index ? { ...w, word } : w)));
    setEditingIndex(null);
    setSavedGame(null);
    notify(text.wordEdited);
  }, [editValue, words, notify, text]);

  const saveGame = useCallback(async () => {
    if (words.length === 0) return;
    setSaving(true);
    try {
      const response = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vowels-consonants",
          title: title.trim() || undefined,
          settings: { grade, category, count: words.length },
          words,
          isPublic: true,
        }),
      });
      if (response.status === 401) {
        notify(text.loginToSave);
        return;
      }
      if (!response.ok) throw new Error("failed");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("game" in result)) throw new Error("bad-shape");
      const game = result.game as SavedGame;
      setSavedGame(game);
      notify(text.saved);
      void loadMyGames();
    } catch {
      notify(text.saveError);
    } finally {
      setSaving(false);
    }
  }, [words, title, grade, category, notify, text, loadMyGames]);

  const copyLink = useCallback(async (id: string) => {
    const url = `${window.location.origin}/games/play/${id}`;
    const ok = await copyToClipboard(url);
    notify(ok ? text.linkCopied : text.copyFailed);
  }, [notify, text]);

  const deleteGame = useCallback(async (id: string) => {
    setDeletingId(id);
    try {
      const response = await fetch(`/api/games/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("failed");
      setMyGames((current) => current.filter((g) => g.id !== id));
      if (savedGame?.id === id) setSavedGame(null);
      setConfirmDeleteId(null);
    } catch {
      notify(text.deleteError);
    } finally {
      setDeletingId(null);
    }
  }, [savedGame, notify, text]);

  const playNow = useCallback(() => {
    if (savedGame) {
      router.push(`/games/play/${savedGame.id}`);
    } else {
      const params = new URLSearchParams({ grade: String(grade), category, count: String(count) });
      router.push(`/games/vowels-consonants?${params.toString()}`);
    }
  }, [savedGame, router, grade, category, count]);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="animate-slide-up">
        <Link href="/games" className="text-xs font-bold text-slate-400 transition hover:text-navy">
          ← {text.backToGames}
        </Link>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-navy sm:text-4xl">{text.createTitle}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">{text.createSubtitle}</p>
      </header>

      {/* Форма */}
      <section className="dashboard-card animate-slide-up mt-7 p-6 [animation-delay:60ms] sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-bold text-slate-500">{text.gameType}</span>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-semibold text-navy">
              <Gamepad2 size={16} className="text-[#244B36]" />
              {text.vowelsTitle}
            </div>
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-500">{text.gameName}</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={text.gameNamePlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-navy outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-500">{text.grade}</span>
            <select
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-navy outline-none"
            >
              {[1, 2, 3, 4].map((g) => (
                <option key={g} value={g}>
                  {text.grades[`grade${g}` as keyof typeof text.grades]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-500">{text.category}</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GameCategory)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-navy outline-none"
            >
              {GAME_CATEGORIES.map((c) => (
                <option key={c} value={c}>{text.categories[CATEGORY_KEYS[c]]}</option>
              ))}
            </select>
          </label>
          <div className="block sm:col-span-2">
            <span className="text-xs font-bold text-slate-500">{text.wordCount}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {GAME_WORD_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  aria-pressed={count === n}
                  className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${count === n ? "bg-[#244B36] text-white shadow-md" : "border border-slate-200 bg-white text-slate-600 hover:border-[#78866A]"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void prepareWords()}
          disabled={preparing}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#244B36] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#244B36]/15 transition hover:bg-[#1A3928] disabled:opacity-60"
        >
          {preparing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          {preparing ? text.preparingWords : text.prepareWords}
        </button>
      </section>

      {/* Предпросмотр */}
      {(words.length > 0 || preparing) && (
        <section className="dashboard-card animate-slide-up mt-6 p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-navy">{text.preview}</h2>
              <p className="mt-1 text-xs text-slate-400">{text.previewHint}</p>
            </div>
            <span className="rounded-full bg-[#EDF1E9] px-3 py-1 text-xs font-bold text-[#244B36]">
              {words.length} {text.wordsCount}
            </span>
          </div>

          {preparing && words.length === 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: count > 10 ? 10 : count }, (_, i) => (
                <div key={i} className="game-skeleton h-24" />
              ))}
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {words.map((item, index) => (
                <div key={`${item.word}-${index}`} className="group relative flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-[#78866A]/50 hover:shadow-md">
                  <span className="game-emoji text-3xl" aria-hidden>{item.emoji}</span>
                  {editingIndex === index ? (
                    <div className="flex w-full items-center gap-1">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") commitEdit(index); if (e.key === "Escape") setEditingIndex(null); }}
                        autoFocus
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-center text-sm font-bold text-navy outline-none"
                        aria-label={text.edit}
                      />
                      <button type="button" onClick={() => commitEdit(index)} className="rounded-lg p-1 text-[#16A34A] hover:bg-slate-100" aria-label={text.save}>
                        <Save size={14} />
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm font-extrabold text-navy">{item.word}</p>
                  )}
                  <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => { setEditingIndex(index); setEditValue(item.word); }}
                      className="rounded-lg p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-navy"
                      aria-label={`${text.edit}: ${item.word}`}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void replaceWord(index)}
                      className="rounded-lg p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#1E4ED8]"
                      aria-label={`${text.replace}: ${item.word}`}
                    >
                      <RefreshCw size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeWord(index)}
                      className="rounded-lg p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#C0314F]"
                      aria-label={`${text.remove}: ${item.word}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ручное добавление */}
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <EmojiPicker value={newEmoji} onChange={setNewEmoji} />
              <input
                type="text"
                value={newWord}
                onChange={(e) => { setNewWord(e.target.value); setNewWordError(false); }}
                onKeyDown={(e) => { if (e.key === "Enter") addWord(); }}
                placeholder={text.addWordPlaceholder}
                maxLength={24}
                className={`min-w-0 flex-1 rounded-xl border bg-white px-3.5 py-2.5 text-sm font-semibold text-navy outline-none ${newWordError ? "border-[#C0314F]" : "border-slate-200"}`}
                aria-label={text.addWord}
                aria-invalid={newWordError}
              />
              <button
                type="button"
                onClick={addWord}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#244B36] px-4 py-2.5 text-sm font-bold text-[#244B36] transition hover:bg-[#EDF1E9]"
              >
                <Plus size={15} /> {text.addWord}
              </button>
            </div>
            {newWordError && (
              <p className="mt-2 text-xs font-semibold text-[#C0314F]" role="alert">
                {text.invalidWord}. {text.invalidWordHint}
              </p>
            )}
          </div>

          {/* Действия */}
          {words.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void saveGame()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#244B36] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A3928] disabled:opacity-60"
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {text.save}
              </button>
              <button
                type="button"
                onClick={playNow}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1E4ED8] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1a44bd]"
              >
                <Play size={15} /> {text.play}
              </button>
              {savedGame && (
                <>
                  <button
                    type="button"
                    onClick={() => void copyLink(savedGame.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-navy transition hover:bg-slate-50"
                  >
                    <Link2 size={15} /> {text.copyLink}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(savedGame.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#C0314F]/40 bg-white px-5 py-2.5 text-sm font-bold text-[#C0314F] transition hover:bg-[#C0314F]/5"
                  >
                    <Trash2 size={15} /> {text.delete}
                  </button>
                </>
              )}
            </div>
          )}
          {myGamesStatus === "guest" && words.length > 0 && (
            <p className="mt-3 text-xs font-semibold text-slate-400">
              {text.loginToSaveHint}{" "}
              <Link href="/login" className="font-bold text-[#244B36] underline">{text.loginToSave}</Link>
            </p>
          )}
        </section>
      )}

      {/* Мои игры */}
      <section className="mt-9">
        <h2 className="text-xl font-extrabold tracking-tight text-navy">{text.myGames}</h2>
        {myGamesStatus === "loading" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="game-skeleton h-28" />
            <div className="game-skeleton h-28" />
          </div>
        )}
        {myGamesStatus === "error" && (
          <div className="dashboard-card mt-4 flex items-center justify-between gap-3 p-5">
            <p className="text-sm font-semibold text-slate-500">{text.loadError}</p>
            <button type="button" onClick={() => { setMyGamesStatus("loading"); void loadMyGames(); }} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-navy hover:bg-slate-50">
              {text.playAgain}
            </button>
          </div>
        )}
        {myGamesStatus === "guest" && (
          <div className="dashboard-card mt-4 p-6 text-center">
            <p className="text-sm font-semibold text-slate-500">{text.loginToSaveHint}</p>
            <Link href="/login" className="mt-3 inline-block rounded-xl bg-[#244B36] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A3928]">
              {text.loginToSave}
            </Link>
          </div>
        )}
        {myGamesStatus === "ready" && myGames.length === 0 && (
          <div className="dashboard-card mt-4 p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF1E9] text-[#244B36]">
              <Gamepad2 size={22} />
            </span>
            <p className="mt-3 text-sm font-bold text-navy">{text.myGamesEmpty}</p>
            <p className="mt-1 text-xs text-slate-400">{text.myGamesEmptyHint}</p>
          </div>
        )}
        {myGamesStatus === "ready" && myGames.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {myGames.map((game) => (
              <article key={game.id} className="dashboard-card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-navy">{game.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {text.createdOn}: {new Date(game.createdAt).toLocaleDateString(locale === "ru" ? "ru-RU" : "kk-KZ")}
                      {" · "}{game.words.length} {text.wordsCount}
                      {" · "}{game.settings.grade} {text.classLabel}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/games/play/${game.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4ED8] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1a44bd]"
                  >
                    <Play size={13} /> {text.play}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void copyLink(game.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-navy transition hover:bg-slate-50"
                  >
                    <Copy size={13} /> {text.copyLink}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(game.id)}
                    disabled={deletingId === game.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C0314F]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#C0314F] transition hover:bg-[#C0314F]/5 disabled:opacity-50"
                  >
                    {deletingId === game.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />} {text.delete}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Подтверждение удаления */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="app-overlay absolute inset-0" onClick={() => setConfirmDeleteId(null)} aria-hidden />
          <div role="dialog" aria-modal="true" aria-label={text.deleteConfirm} className="app-modal-panel relative z-[1] w-full max-w-sm rounded-3xl bg-white p-6">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-extrabold text-navy">{text.deleteConfirm}</h3>
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label={text.cancel}>
                <X size={17} />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{text.deleteConfirmBody}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-navy transition hover:bg-slate-50"
              >
                {text.cancel}
              </button>
              <button
                type="button"
                onClick={() => void deleteGame(confirmDeleteId)}
                disabled={deletingId === confirmDeleteId}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C0314F] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#a82944] disabled:opacity-60"
              >
                {deletingId === confirmDeleteId && <Loader2 size={14} className="animate-spin" />}
                {text.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
