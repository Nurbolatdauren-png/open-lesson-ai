"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Expand, Minimize, RotateCcw, Star, X } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { legacyGameTranslations } from "@/lib/games/translations";
import { classifyWord, normalizeWord, type LetterKind } from "@/lib/kazakh-letters";
import type { GameCategory, GameWord } from "@/lib/games/types";
import { useGameWords } from "@/components/games/use-game-words";

type CircleColor = "none" | "red" | "blue";
type CircleState = "idle" | "correct" | "wrong" | "empty-warn";

interface VowelsConsonantsGameProps {
  grade?: number;
  category?: GameCategory;
  count?: number;
  fixedWords?: GameWord[];
  title?: string;
}

const RED = "#C0314F";
const BLUE = "#1E4ED8";

function expectedColor(kind: LetterKind): CircleColor {
  return kind === "V" ? "red" : "blue";
}

export default function VowelsConsonantsGame({
  grade = 1,
  category = "аралас",
  count = 10,
  fixedWords,
  title,
}: VowelsConsonantsGameProps) {
  const { locale } = useApp();
  const text = legacyGameTranslations[locale];
  const { words, error, ensureAhead, restart } = useGameWords({
    grade, category, total: count, fixedWords,
  });

  const [index, setIndex] = useState(0);
  const [colors, setColors] = useState<CircleColor[]>([]);
  const [states, setStates] = useState<CircleState[]>([]);
  const [checked, setChecked] = useState(false);
  const [firstTryFailed, setFirstTryFailed] = useState(false);
  const [hadErrorThisWord, setHadErrorThisWord] = useState(false);
  const [showFillWarning, setShowFillWarning] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [finishedCount, setFinishedCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; letter: number }[]>([]);
  const fieldRef = useRef<HTMLDivElement>(null);
  const rippleId = useRef(0);
  const warnTimer = useRef<number | null>(null);

  const currentWord: GameWord | undefined = words[index];
  const letters = useMemo(
    () => (currentWord ? [...normalizeWord(currentWord.word)] : []),
    [currentWord],
  );
  const answer = useMemo<LetterKind[] | null>(() => {
    if (!currentWord) return null;
    try {
      return classifyWord(currentWord.word);
    } catch {
      return null;
    }
  }, [currentWord]);

  // Инициализация кружков при смене слова: производное состояние без effect.
  // Ключ слова меняется → пересоздаём массивы через useMemo-паттерн ниже.
  const wordKey = `${index}:${currentWord?.word ?? ""}`;
  const [prevWordKey, setPrevWordKey] = useState(wordKey);
  if (wordKey !== prevWordKey) {
    setPrevWordKey(wordKey);
    setColors(letters.map(() => "none"));
    setStates(letters.map(() => "idle"));
    setChecked(false);
    setFirstTryFailed(false);
    setHadErrorThisWord(false);
    setShowFillWarning(false);
  }
  // Первичная инициализация, когда слово впервые загружено.
  useEffect(() => {
    if (letters.length > 0 && colors.length === 0) {
      const timer = window.setTimeout(() => {
        setColors(letters.map(() => "none"));
        setStates(letters.map(() => "idle"));
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [letters, colors.length]);

  // Предзагрузка следующей пачки.
  useEffect(() => {
    if (!finished && currentWord) ensureAhead(index);
  }, [index, finished, currentWord, ensureAhead]);

  // Fullscreen API с fallback.
  useEffect(() => {
    function onChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => () => {
    if (warnTimer.current) window.clearTimeout(warnTimer.current);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const node = fieldRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (node.requestFullscreen) {
        await node.requestFullscreen();
      }
    } catch {
      // Fullscreen не поддерживается — игра продолжает работать.
    }
  }, []);

  const cycleColor = useCallback((letterIndex: number) => {
    if (checked) return;
    setColors((current) => current.map((color, i) => {
      if (i !== letterIndex) return color;
      if (color === "none") return "red";
      if (color === "red") return "blue";
      return "red";
    }));
    setStates((current) => current.map((state, i) => (i === letterIndex ? "idle" : state)));
    const id = ++rippleId.current;
    setRipples((current) => [...current, { id, letter: letterIndex }]);
    window.setTimeout(() => {
      setRipples((current) => current.filter((r) => r.id !== id));
    }, 520);
  }, [checked]);

  const resetWord = useCallback(() => {
    setColors(letters.map(() => "none"));
    setStates(letters.map(() => "idle"));
    setChecked(false);
    setShowFillWarning(false);
  }, [letters]);

  const check = useCallback(() => {
    if (!answer || checked) return;
    const emptyIndices = colors.map((c, i) => (c === "none" ? i : -1)).filter((i) => i >= 0);
    if (emptyIndices.length > 0) {
      setStates((current) => current.map((state, i) => (emptyIndices.includes(i) ? "empty-warn" : state)));
      setShowFillWarning(true);
      if (warnTimer.current) window.clearTimeout(warnTimer.current);
      warnTimer.current = window.setTimeout(() => {
        setStates((current) => current.map((s) => (s === "empty-warn" ? "idle" : s)));
        setShowFillWarning(false);
      }, 1600);
      return;
    }
    const nextStates = answer.map((kind, i) =>
      colors[i] === expectedColor(kind) ? "correct" as const : "wrong" as const,
    );
    setStates(nextStates);
    setChecked(true);
    const allCorrect = nextStates.every((s) => s === "correct");
    if (!allCorrect) {
      setFirstTryFailed(true);
      setHadErrorThisWord(true);
    }
  }, [answer, checked, colors]);

  const fix = useCallback(() => {
    // Исправление сохраняет факт первой ошибки (firstTryFailed не сбрасывается).
    setStates((current) => current.map((s) => (s === "wrong" ? "idle" : s)));
    setColors((current) => current.map((color, i) => (states[i] === "wrong" ? "none" : color)));
    setChecked(false);
  }, [states]);

  const nextWord = useCallback(() => {
    if (!checked || !answer) return;
    const allCorrectNow = states.every((s) => s === "correct");
    if (!allCorrectNow) return;
    setFinishedCount((c) => c + 1);
    if (!firstTryFailed && !hadErrorThisWord) {
      setCorrectCount((c) => c + 1);
    }
    if (index + 1 >= Math.min(count, words.length) || index + 1 >= words.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  }, [checked, answer, states, firstTryFailed, hadErrorThisWord, index, count, words.length]);

  const playAgain = useCallback(() => {
    setIndex(0);
    setCorrectCount(0);
    setFinishedCount(0);
    setFinished(false);
    setChecked(false);
    setFirstTryFailed(false);
    setHadErrorThisWord(false);
    setShowFillWarning(false);
    restart();
  }, [restart]);

  const totalPlayed = Math.min(count, words.length || count);
  const percent = finishedCount > 0 ? Math.round((correctCount / totalPlayed) * 100) : 0;
  const stars = percent >= 90 ? 3 : percent >= 60 ? 2 : percent > 0 ? 1 : 0;
  const allCorrectNow = checked && states.length > 0 && states.every((s) => s === "correct");
  const isLastWord = index + 1 >= Math.min(count, words.length);

  const answerSummary = useMemo(() => {
    if (!answer || !checked) return null;
    const vowels = letters.filter((_, i) => answer[i] === "V");
    const consonants = letters.filter((_, i) => answer[i] === "C");
    const parts: string[] = [];
    if (consonants.length) parts.push(`${consonants.join(", ")} – ${text.consonant}`);
    if (vowels.length) parts.push(`${vowels.join(", ")} – ${text.vowel}`);
    return parts.join(" · ");
  }, [answer, checked, letters, text]);

  // ===== Экран результата =====
  if (finished) {
    return (
      <div ref={fieldRef} className="game-field game-result-enter relative mx-auto max-w-3xl overflow-hidden p-6 sm:p-10">
        {percent === 100 && <Confetti />}
        <div className="relative z-[1] flex flex-col items-center text-center">
          <p className="text-xs font-bold uppercase tracking-[2px] text-slate-400">{text.result}</p>
          <div className="mt-4 flex gap-2" aria-label={`${stars} / 3`}>
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                size={44}
                className="game-star"
                data-active={n <= stars}
                fill={n <= stars ? "#F59E0B" : "none"}
                style={{ animationDelay: `${n * 120}ms` }}
              />
            ))}
          </div>
          <p className="mt-6 text-5xl font-black tracking-tight text-navy sm:text-6xl">{percent}%</p>
          <p className="mt-2 text-sm font-semibold text-slate-500">{text.percent}</p>
          <div className="mt-6 grid w-full max-w-sm grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="text-2xl font-extrabold text-[#16A34A]">{correctCount}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">{text.correctWords}</p>
            </div>
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="text-2xl font-extrabold text-navy">{totalPlayed}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">{text.totalWords}</p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={playAgain}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E4ED8] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-[#1a44bd]"
            >
              <RotateCcw size={17} /> {text.playAgain}
            </button>
            <Link
              href="/games/ready"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-navy transition hover:bg-slate-50"
            >
              {text.otherGame}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ===== Загрузка =====
  if (!currentWord) {
    return (
      <div ref={fieldRef} className="game-field mx-auto max-w-3xl p-6 sm:p-10">
        <div className="flex flex-col items-center gap-6 py-10">
          <div className="game-skeleton h-32 w-32 rounded-full sm:h-44 sm:w-44" />
          <div className="game-skeleton h-10 w-48" />
          <div className="flex gap-3">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="game-skeleton h-16 w-16 rounded-full sm:h-24 sm:w-24" />
            ))}
          </div>
          <p className="text-sm font-semibold text-slate-500" role="status">
            {error ? text.generateError : text.preparingWords}
          </p>
          {error && (
            <button
              type="button"
              onClick={playAgain}
              className="rounded-xl bg-[#1E4ED8] px-5 py-2.5 text-sm font-bold text-white"
            >
              {text.playAgain}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ===== Игровой экран =====
  return (
    <div
      ref={fieldRef}
      className="game-field mx-auto flex max-w-4xl flex-col items-center p-4 sm:p-8 lg:p-10"
    >
      {/* Верхняя панель */}
      <div className="flex w-full items-center justify-between gap-3">
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-500 transition hover:bg-white/60 hover:text-navy"
        >
          <ArrowLeft size={15} /> {text.backToGames}
        </Link>
        <h1 className="hidden text-sm font-extrabold text-navy sm:block">{title || text.gameTitle}</h1>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/70 bg-white/70 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-white"
          aria-label={isFullscreen ? text.exitFullscreen : text.fullscreen}
        >
          {isFullscreen ? <Minimize size={14} /> : <Expand size={14} />}
          <span className="hidden sm:inline">{isFullscreen ? text.exitFullscreen : text.fullscreen}</span>
        </button>
      </div>

      {/* Прогресс */}
      <div className="mt-5 w-full max-w-xl">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span>{text.progress}</span>
          <span aria-live="polite">{Math.min(index + 1, totalPlayed)} / {totalPlayed}</span>
        </div>
        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
          <div
            className="h-full rounded-full bg-[#1E4ED8] transition-all duration-500"
            style={{ width: `${(finishedCount / totalPlayed) * 100}%` }}
            role="progressbar"
            aria-valuenow={finishedCount}
            aria-valuemin={0}
            aria-valuemax={totalPlayed}
          />
        </div>
      </div>

      {/* Легенда */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs font-bold sm:text-sm">
        <span className="inline-flex items-center gap-2 text-slate-600">
          <span className="h-4 w-4 rounded-full" style={{ background: RED }} aria-hidden />
          {text.legendVowel}
        </span>
        <span className="inline-flex items-center gap-2 text-slate-600">
          <span className="h-4 w-4 rounded-full" style={{ background: BLUE }} aria-hidden />
          {text.legendConsonant}
        </span>
      </div>

      {/* Emoji + слово */}
      <div key={`${index}-${currentWord.word}`} className="game-word-enter mt-6 flex flex-col items-center">
        <span className="game-emoji text-[110px] sm:text-[160px] lg:text-[200px]" aria-hidden>
          {currentWord.emoji}
        </span>
        <p className="mt-2 text-4xl font-black tracking-wide text-navy sm:text-5xl">
          {currentWord.word}
        </p>
      </div>

      {/* Буквы и кружки */}
      <div className="mt-6 flex w-full flex-wrap items-start justify-center gap-1 sm:gap-2" role="group" aria-label={text.instruction}>
        {letters.map((letter, i) => {
          const color = colors[i] ?? "none";
          const state = states[i] ?? "idle";
          const kind = answer?.[i];
          const colorName = color === "red" ? text.vowel : color === "blue" ? text.consonant : "";
          return (
            <button
              key={`${index}-${i}`}
              type="button"
              onClick={() => cycleColor(i)}
              disabled={checked && state === "correct"}
              className="game-letter-btn focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1E4ED8]"
              aria-label={`${letter} — ${color ? `${colorName}, ${text.letterAriaColored}` : text.letterAria}`}
            >
              <span className="text-2xl font-extrabold text-navy sm:text-3xl">{letter}</span>
              <span
                className="game-circle h-14 w-14 sm:h-20 sm:w-20 lg:h-24 lg:w-24 xl:h-[104px] xl:w-[104px]"
                data-color={color === "none" ? undefined : color}
                data-state={state === "idle" ? undefined : state}
              >
                {ripples.filter((r) => r.letter === i).map((r) => (
                  <span key={r.id} className="game-ripple inset-0" />
                ))}
                {state === "correct" && <Check size={26} className="text-white" strokeWidth={3.5} aria-hidden />}
                {state === "wrong" && <X size={26} className="text-white" strokeWidth={3.5} aria-hidden />}
              </span>
              {/* Текстовая классификация — не только цвет */}
              <span className="min-h-[18px] text-[11px] font-bold sm:text-xs">
                {checked && kind ? (
                  <span className={state === "correct" ? "text-[#16A34A]" : "text-[#C0314F]"}>
                    {kind === "V" ? text.vowel : text.consonant}
                  </span>
                ) : color !== "none" ? (
                  <span className="text-slate-500">{colorName}</span>
                ) : null}
              </span>
              {/* Правильный цвет при ошибке */}
              {state === "wrong" && kind && (
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ background: kind === "V" ? RED : BLUE }}
                  aria-label={kind === "V" ? text.vowel : text.consonant}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Инструкция / сброс */}
      <div className="mt-3 flex items-center gap-3">
        <p className="text-xs font-semibold text-slate-500 sm:text-sm">{text.instruction}</p>
        {!checked && colors.some((c) => c !== "none") && (
          <button
            type="button"
            onClick={resetWord}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-400 transition hover:bg-white/60 hover:text-slate-600"
          >
            <RotateCcw size={13} /> {text.reset}
          </button>
        )}
      </div>

      {/* Предупреждение о незаполненных */}
      {showFillWarning && (
        <p className="game-result-enter mt-3 rounded-xl bg-[#C0314F]/10 px-4 py-2 text-sm font-bold text-[#C0314F]" role="alert">
          {text.fillAll}
        </p>
      )}

      {/* Кнопка проверки / результат */}
      <div className="mt-5 flex min-h-[120px] flex-col items-center gap-3">
        {!checked ? (
          <button
            type="button"
            onClick={check}
            className="rounded-2xl bg-[#1E4ED8] px-10 py-4 text-lg font-extrabold text-white shadow-xl shadow-blue-600/25 transition hover:bg-[#1a44bd] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1E4ED8]"
          >
            {text.check}
          </button>
        ) : (
          <div className="game-result-enter flex flex-col items-center gap-3">
            <p
              className={`text-lg font-extrabold sm:text-xl ${allCorrectNow ? "text-[#16A34A]" : "text-[#C0314F]"}`}
              role="status"
            >
              {allCorrectNow ? text.correct : text.hasErrors}
            </p>
            {answerSummary && (
              <p className="text-sm font-semibold text-slate-600">{answerSummary}</p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              {!allCorrectNow && (
                <button
                  type="button"
                  onClick={fix}
                  className="rounded-xl border-2 border-[#C0314F] bg-white px-6 py-3 text-sm font-extrabold text-[#C0314F] transition hover:bg-[#C0314F]/5"
                >
                  {text.fix}
                </button>
              )}
              {allCorrectNow && (
                <button
                  type="button"
                  onClick={nextWord}
                  className="rounded-xl bg-[#1E4ED8] px-8 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:bg-[#1a44bd]"
                >
                  {isLastWord ? text.finish : text.nextWord}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Лёгкое CSS-конфетти при 100% — без зависимостей. */
function Confetti() {
  const pieces = useMemo(() => {
    const colors = ["#C0314F", "#1E4ED8", "#16A34A", "#F59E0B", "#78866A", "#C9C9F0"];
    return Array.from({ length: 36 }, (_, i) => ({
      id: i,
      left: `${(i * 37) % 100}%`,
      background: colors[i % colors.length],
      delay: `${(i % 12) * 140}ms`,
      duration: `${2200 + (i % 5) * 320}ms`,
    }));
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="game-confetti-piece"
          style={{ left: p.left, background: p.background, animationDelay: p.delay, animationDuration: p.duration }}
        />
      ))}
    </div>
  );
}
