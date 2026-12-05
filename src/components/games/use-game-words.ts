"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GameCategory, GameWord } from "@/lib/games/types";
import { normalizeWord } from "@/lib/kazakh-letters";

interface UseGameWordsOptions {
  grade: number;
  category: GameCategory;
  /** Общее число слов раунда (5/10/15/20). Пачки грузятся по 10. */
  total: number;
  /** Фиксированный список слов (сохранённая игра) — без загрузки. */
  fixedWords?: GameWord[];
}

interface UseGameWordsResult {
  words: GameWord[];
  loading: boolean;
  error: boolean;
  /** Вызвать, когда осталось <= 3 слов: заранее грузит следующую пачку. */
  ensureAhead: (currentIndex: number) => void;
  restart: () => void;
}

const BATCH_SIZE = 10;

/**
 * Загрузка слов игры: API с fallback на банк, предзагрузка, без дубликатов.
 * Технические детали AI никогда не показываются.
 */
export function useGameWords({ grade, category, total, fixedWords }: UseGameWordsOptions): UseGameWordsResult {
  const [words, setWords] = useState<GameWord[]>(fixedWords ?? []);
  const [loading, setLoading] = useState(!fixedWords);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);
  const collected = useRef<Set<string>>(new Set((fixedWords ?? []).map((w) => normalizeWord(w.word))));
  const generation = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const fetchBatch = useCallback(async (needed: number, gen: number) => {
    if (inFlight.current || needed <= 0) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const response = await fetch("/api/games/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vowels-consonants",
          grade,
          category,
          count: Math.min(needed, BATCH_SIZE),
          exclude: [...collected.current].slice(0, 50),
        }),
      });
      if (!response.ok) throw new Error("request-failed");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("words" in result) || !Array.isArray(result.words)) {
        throw new Error("bad-shape");
      }
      if (!mounted.current || gen !== generation.current) return;
      const fresh: GameWord[] = [];
      for (const item of result.words) {
        if (!item || typeof item !== "object") continue;
        const word = "word" in item && typeof item.word === "string" ? normalizeWord(item.word) : "";
        const emoji = "emoji" in item && typeof item.emoji === "string" ? item.emoji : "";
        if (!word || !emoji || collected.current.has(word)) continue;
        collected.current.add(word);
        fresh.push({ word, emoji });
      }
      setWords((current) => [...current, ...fresh].slice(0, total));
      setError(fresh.length === 0 && collected.current.size === 0);
    } catch {
      if (mounted.current && gen === generation.current) {
        // Не показываем техническую ошибку, если слова уже есть.
        setError(collected.current.size === 0);
      }
    } finally {
      inFlight.current = false;
      if (mounted.current && gen === generation.current) setLoading(false);
    }
  }, [grade, category, total]);

  // Начальная загрузка (setState внутри fetchBatch происходит после await — не синхронно в effect).
  useEffect(() => {
    if (fixedWords) return;
    const gen = generation.current;
    const timer = window.setTimeout(() => {
      void fetchBatch(Math.min(total, BATCH_SIZE), gen);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureAhead = useCallback((currentIndex: number) => {
    if (fixedWords) return;
    const remaining = words.length - currentIndex - 1;
    const neededTotal = total - words.length;
    if (remaining <= 3 && neededTotal > 0 && !inFlight.current) {
      void fetchBatch(Math.min(neededTotal, BATCH_SIZE), generation.current);
    }
  }, [fixedWords, words.length, total, fetchBatch]);

  const restart = useCallback(() => {
    if (fixedWords) {
      setWords(fixedWords);
      return;
    }
    generation.current += 1;
    collected.current = new Set();
    setWords([]);
    setError(false);
    // Если запрос ещё выполняется, он будет отброшен по generation;
    // запускаем новый после его завершения через короткую отсрочку.
    const gen = generation.current;
    const startFetch = () => {
      if (!mounted.current || gen !== generation.current) return;
      if (inFlight.current) {
        window.setTimeout(startFetch, 120);
        return;
      }
      void fetchBatch(Math.min(total, BATCH_SIZE), gen);
    };
    startFetch();
  }, [fixedWords, total, fetchBatch]);

  return { words, loading, error, ensureAhead, restart };
}
