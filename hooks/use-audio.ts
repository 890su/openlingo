"use client";

import { useRef, useCallback, useState } from "react";

// In-memory URL cache to avoid redundant API calls
const urlCache = new Map<string, string>();

export function useAudio() {
  const currentAudio = useRef<HTMLAudioElement | null>(null);
  const nonceRef = useRef(0);
  const [loading, setLoading] = useState(false);

  const stop = useCallback(() => {
    nonceRef.current++;
    setLoading(false);
    if (currentAudio.current) {
      currentAudio.current.pause();
      currentAudio.current = null;
    }
  }, []);

  const fetchUrl = useCallback(async (text: string, language: string) => {
    const key = `${language}:${text.toLowerCase()}`;
    const cached = urlCache.get(key);
    if (cached) return cached;

    const res = await fetch("/api/tts", {
      method: "POST",
      body: JSON.stringify({ text, language }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.url !== "string") return null;
    urlCache.set(key, data.url);
    return data.url as string;
  }, []);

  const play = useCallback(async (text: string, language: string) => {
    stop();
    const nonce = nonceRef.current;

    setLoading(true);
    let url: string | null;
    try {
      url = await fetchUrl(text, language);
    } catch {
      return;
    } finally {
      if (nonce === nonceRef.current) setLoading(false);
    }

    // Stale — a newer play() or stop() was called while we were fetching
    if (!url || nonce !== nonceRef.current) return;

    const audio = new Audio(url);
    currentAudio.current = audio;
    audio.play();
  }, [stop, fetchUrl]);

  const prefetch = useCallback((texts: string[], language: string) => {
    texts.forEach((text) => { void fetchUrl(text, language).catch(() => {}); });
  }, [fetchUrl]);

  return { play, stop, prefetch, loading };
}
