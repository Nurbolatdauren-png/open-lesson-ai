"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Copy, Gamepad2, Link2, Pencil, Play, Plus, RefreshCw, Save, Trash2,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { isKazakhGameWord, normalizeWord } from "@/lib/kazakh-letters";
import { GAME_CATEGORIES, GAME_WORD_COUNTS } from "@/lib/games/registry";
import type { GameCategory, GameWord, SavedGame } from "@/lib/games/types";
import EmojiPicker from "@/components/games/emoji-picker";
import { Button, IconButton } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Card, Chip, EmptyState, Skeleton, Badge } from "@/components/ui/feedback";
import { Dialog } from "@/components/ui/dialog";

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
      <header>
        <Link
          href="/games"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-semibold transition-colors hover:bg-[var(--color-surface-3)]"
          style={{ color: "var(--color-fg-subtle)" }}
        >
          <ArrowLeft size={14} aria-hidden /> {text.backToGames}
        </Link>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-tight sm:text-[34px]" style={{ color: "var(--color-fg)" }}>{text.createTitle}</h1>
        <p className="mt-2 max-w-xl text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{text.createSubtitle}</p>
      </header>

      {/* Форма */}
      <Card className="mt-7 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="ui-field">
            <span className="ui-label">{text.gameType}</span>
            <div className="flex min-h-11 items-center gap-2 rounded-[10px] border px-3.5 text-[14px] font-semibold" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)", color: "var(--color-fg)" }}>
              <Gamepad2 size={16} style={{ color: "var(--color-accent)" }} aria-hidden />
              {text.vowelsTitle}
            </div>
          </div>
          <Input
            label={text.gameName}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder={text.gameNamePlaceholder}
          />
          <Select label={text.grade} value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
            {[1, 2, 3, 4].map((g) => (
              <option key={g} value={g}>
                {text.grades[`grade${g}` as keyof typeof text.grades]}
              </option>
            ))}
          </Select>
          <Select label={text.category} value={category} onChange={(e) => setCategory(e.target.value as GameCategory)}>
            {GAME_CATEGORIES.map((c) => (
              <option key={c} value={c}>{text.categories[CATEGORY_KEYS[c]]}</option>
            ))}
          </Select>
          <div className="ui-field sm:col-span-2">
            <span className="ui-label">{text.wordCount}</span>
            <div className="flex flex-wrap gap-2">
              {GAME_WORD_COUNTS.map((n) => (
                <Chip key={n} active={count === n} onClick={() => setCount(n)} style={{ minWidth: 56, justifyContent: "center" }}>
                  {n}
                </Chip>
              ))}
            </div>
          </div>
        </div>
        <Button
          className="mt-6"
          onClick={() => void prepareWords()}
          loading={preparing}
          icon={<RefreshCw size={16} />}
        >
          {preparing ? text.preparingWords : text.prepareWords}
        </Button>
      </Card>

      {/* Предпросмотр */}
      {(words.length > 0 || preparing) && (
        <Card className="mt-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold tracking-tight" style={{ color: "var(--color-fg)" }}>{text.preview}</h2>
              <p className="mt-1 text-[12px]" style={{ color: "var(--color-fg-subtle)" }}>{text.previewHint}</p>
            </div>
            <Badge tone="accent">{words.length} {text.wordsCount}</Badge>
          </div>

          {preparing && words.length === 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: count > 10 ? 10 : count }, (_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {words.map((item, index) => (
                <div key={`${item.word}-${index}`} className="ui-card group flex flex-col items-center gap-1.5 p-3.5">
                  <span className="game-emoji text-3xl" aria-hidden>{item.emoji}</span>
                  {editingIndex === index ? (
                    <div className="flex w-full items-center gap-1">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") commitEdit(index); if (e.key === "Escape") setEditingIndex(null); }}
                        autoFocus
                        className="ui-input"
                        style={{ minHeight: 32, padding: "4px 8px", textAlign: "center", fontWeight: 700 }}
                        aria-label={text.edit}
                      />
                      <IconButton label={text.save} size="sm" onClick={() => commitEdit(index)}>
                        <Save size={14} />
                      </IconButton>
                    </div>
                  ) : (
                    <p className="text-[14px] font-extrabold" style={{ color: "var(--color-fg)" }}>{item.word}</p>
                  )}
                  <div className="flex gap-0.5">
                    <IconButton
                      label={`${text.edit}: ${item.word}`}
                      size="sm"
                      onClick={() => { setEditingIndex(index); setEditValue(item.word); }}
                    >
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton
                      label={`${text.replace}: ${item.word}`}
                      size="sm"
                      onClick={() => void replaceWord(index)}
                    >
                      <RefreshCw size={14} />
                    </IconButton>
                    <IconButton
                      label={`${text.remove}: ${item.word}`}
                      size="sm"
                      onClick={() => removeWord(index)}
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ручное добавление */}
          <div className="mt-5 rounded-[12px] border border-dashed p-4" style={{ borderColor: "var(--color-border-strong)", background: "var(--color-surface-2)" }}>
            <div className="flex flex-wrap items-center gap-2">
              <EmojiPicker value={newEmoji} onChange={setNewEmoji} />
              <input
                type="text"
                value={newWord}
                onChange={(e) => { setNewWord(e.target.value); setNewWordError(false); }}
                onKeyDown={(e) => { if (e.key === "Enter") addWord(); }}
                placeholder={text.addWordPlaceholder}
                maxLength={24}
                className="ui-input min-w-0 flex-1"
                aria-label={text.addWord}
                aria-invalid={newWordError}
                style={newWordError ? { borderColor: "var(--color-danger)" } : undefined}
              />
              <Button variant="outline" onClick={addWord} icon={<Plus size={15} />}>{text.addWord}</Button>
            </div>
            {newWordError && (
              <p className="ui-error" role="alert">
                {text.invalidWord}. {text.invalidWordHint}
              </p>
            )}
          </div>

          {/* Действия */}
          {words.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={() => void saveGame()} loading={saving} icon={<Save size={15} />}>{text.save}</Button>
              <Button onClick={playNow} icon={<Play size={15} />} style={{ background: "#1E4ED8", color: "#fff" }}>{text.play}</Button>
              {savedGame && (
                <>
                  <Button variant="outline" onClick={() => void copyLink(savedGame.id)} icon={<Link2 size={15} />}>{text.copyLink}</Button>
                  <Button variant="danger-soft" onClick={() => setConfirmDeleteId(savedGame.id)} icon={<Trash2 size={15} />}>{text.delete}</Button>
                </>
              )}
            </div>
          )}
          {myGamesStatus === "guest" && words.length > 0 && (
            <p className="mt-3 text-[12px] font-semibold" style={{ color: "var(--color-fg-subtle)" }}>
              {text.loginToSaveHint}{" "}
              <Link href="/login" className="font-bold underline" style={{ color: "var(--color-accent)" }}>{text.loginToSave}</Link>
            </p>
          )}
        </Card>
      )}

      {/* Мои игры */}
      <section className="mt-9">
        <h2 className="ui-section-title">{text.myGames}</h2>
        {myGamesStatus === "loading" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        )}
        {myGamesStatus === "error" && (
          <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-[14px] font-semibold" style={{ color: "var(--color-fg-muted)" }}>{text.loadError}</p>
            <Button variant="outline" size="sm" onClick={() => { setMyGamesStatus("loading"); void loadMyGames(); }}>
              {text.playAgain}
            </Button>
          </Card>
        )}
        {myGamesStatus === "guest" && (
          <Card className="mt-4 p-6 text-center">
            <p className="text-[14px] font-semibold" style={{ color: "var(--color-fg-muted)" }}>{text.loginToSaveHint}</p>
            <Link href="/login" className="mt-3 inline-block"><Button size="sm">{text.loginToSave}</Button></Link>
          </Card>
        )}
        {myGamesStatus === "ready" && myGames.length === 0 && (
          <Card className="mt-4">
            <EmptyState icon={Gamepad2} title={text.myGamesEmpty} body={text.myGamesEmptyHint} ornament />
          </Card>
        )}
        {myGamesStatus === "ready" && myGames.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {myGames.map((game) => (
              <Card key={game.id} className="flex flex-col p-5">
                <div className="min-w-0">
                  <h3 className="truncate text-[14px] font-bold" style={{ color: "var(--color-fg)" }}>{game.title}</h3>
                  <p className="mt-1 text-[12px]" style={{ color: "var(--color-fg-subtle)" }}>
                    {text.createdOn}: {new Date(game.createdAt).toLocaleDateString(locale === "ru" ? "ru-RU" : "kk-KZ")}
                    {" · "}{game.words.length} {text.wordsCount}
                    {" · "}{game.settings.grade} {text.classLabel}
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/games/play/${game.id}`}>
                    <Button size="sm" icon={<Play size={13} />} style={{ background: "#1E4ED8", color: "#fff" }}>{text.play}</Button>
                  </Link>
                  <Button variant="outline" size="sm" onClick={() => void copyLink(game.id)} icon={<Copy size={13} />}>{text.copyLink}</Button>
                  <Button
                    variant="danger-soft"
                    size="sm"
                    loading={deletingId === game.id}
                    onClick={() => setConfirmDeleteId(game.id)}
                    icon={<Trash2 size={13} />}
                  >
                    {text.delete}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Подтверждение удаления — focus-trap + Escape */}
      <Dialog
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title={text.deleteConfirm}
        description={text.deleteConfirmBody}
        closeLabel={text.cancel}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDeleteId(null)}>{text.cancel}</Button>
            <Button
              variant="danger"
              loading={deletingId === confirmDeleteId}
              onClick={() => { if (confirmDeleteId) void deleteGame(confirmDeleteId); }}
              icon={<Trash2 size={15} />}
            >
              {text.confirmDelete}
            </Button>
          </>
        }
      />
    </div>
  );
}
