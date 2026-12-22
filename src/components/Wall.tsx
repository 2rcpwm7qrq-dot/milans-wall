"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, PHOTO_BUCKET, MAX_LENGTH, type Post } from "@/lib/supabase";
import { timeAgo } from "@/lib/time";
import { shrinkImage } from "@/lib/image";

const NAME_KEY = "wall:name";
const MAX_PHOTO_MB = 5;

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

const TINTS = [
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-teal-100 text-teal-700",
  "bg-stone-200 text-stone-700",
];

function tint(name: string) {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

function Avatar({ name, size = "h-9 w-9 text-[12px]" }: { name: string; size?: string }) {
  const n = name.trim() || "Anonymous";
  return (
    <div
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-semibold transition-colors ${size} ${tint(n)}`}
    >
      {initials(n)}
    </div>
  );
}

export default function Wall() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const fileRef = useRef<HTMLInputElement>(null);
  const loadRef = useRef<() => void>(() => {});

  const addPost = useCallback((p: Post) => {
    setPosts((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev].slice(0, 50)));
  }, []);

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? "");
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }
    const client = supabase;
    let active = true;

    const load = (first: boolean) =>
      client
        .from("posts")
        .select("id, author, message, image_url, created_at")
        .order("created_at", { ascending: false })
        .limit(50)
        .then(({ data, error }) => {
          if (!active) return;
          if (error) {
            if (first) setError("Couldn't load the wall. Try refreshing.");
          } else {
            setPosts(data ?? []);
            if (!first) setError(null);
          }
          if (first) setLoading(false);
        });

    load(true);
    loadRef.current = () => load(false);

    const channel = client
      .channel("wall-posts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "posts" },
        (payload) => addPost(payload.new as Post),
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [addPost]);

  // Fallback: if the live connection drops, catch up when the tab regains focus and every 20s.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") loadRef.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    const poll = live ? undefined : setInterval(() => loadRef.current(), 20_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (poll) clearInterval(poll);
    };
  }, [live]);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function pickPhoto(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("That photo is too large.");
      return;
    }
    setPhoto(file);
  }

  const trimmed = message.trim();
  const remaining = MAX_LENGTH - message.length;
  const canShare = !!supabase && !sending && (trimmed.length > 0 || !!photo) && remaining >= 0;

  async function share(e: React.FormEvent) {
    e.preventDefault();
    if (!canShare || !supabase) return;
    setSending(true);
    setError(null);
    const author = name.trim().slice(0, 40) || "Anonymous";
    localStorage.setItem(NAME_KEY, name.trim());

    try {
      let image_url: string | null = null;
      if (photo) {
        const blob = await shrinkImage(photo);
        if (blob.size > MAX_PHOTO_MB * 1024 * 1024) throw new Error("Photo is over 5 MB.");
        const ext = blob.type === "image/webp" ? "webp" : (photo.name.split(".").pop() || "jpg").toLowerCase();
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, blob, { contentType: blob.type || photo.type, cacheControl: "31536000" });
        if (upErr) throw new Error("Photo upload failed. Please try again.");
        image_url = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
      }

      const { data, error: insErr } = await supabase
        .from("posts")
        .insert({ author, message: trimmed || "", image_url })
        .select("id, author, message, image_url, created_at")
        .single();
      if (insErr || !data) throw new Error("Couldn't share that. Please try again.");

      addPost(data);
      setMessage("");
      setPhoto(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="wall-title" className="min-w-0">
      <div className="flex items-baseline justify-between">
        <h2 id="wall-title" className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
          Wall
        </h2>
        {live && (
          <span className="flex items-center gap-1.5 text-[12px] text-muted" title="New posts appear without refreshing">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Live
          </span>
        )}
      </div>

      <form onSubmit={share} className="mt-3 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3">
          <Avatar name={name} />
          <label className="sr-only" htmlFor="name">Your name</label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Your name"
            autoComplete="name"
            className="min-w-0 flex-1 rounded-full border border-line bg-neutral-50 px-3.5 py-1.5 text-[14px] font-medium text-ink outline-none transition-colors placeholder:font-normal placeholder:text-neutral-400 focus:border-neutral-300 focus:bg-white"
          />
        </div>
        <label className="sr-only" htmlFor="message">Message</label>
        <textarea
          id="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) share(e);
          }}
          rows={3}
          placeholder="Write something on the wall…"
          className="mt-3 w-full resize-none bg-transparent text-[16px] leading-relaxed text-ink outline-none placeholder:text-neutral-400"
        />

        {preview && (
          <div className="relative mt-2 inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Selected photo" className="max-h-48 rounded-xl border border-line object-cover" />
            <button
              type="button"
              onClick={() => {
                setPhoto(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
              aria-label="Remove photo"
              className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white"
            >
              ×
            </button>
          </div>
        )}

        <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickPhoto(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-neutral-100 hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="m21 16-5-5-9 9" />
            </svg>
            Photo
          </button>
          <span className="ml-auto hidden truncate text-[12px] text-neutral-400 sm:inline">
            Posting as {name.trim() || "Anonymous"}
          </span>
          <span
            className={`text-[12px] tabular-nums ${
              remaining < 0 ? "text-red-600" : remaining <= 20 ? "text-amber-600" : "text-neutral-400"
            }`}
            aria-live="polite"
          >
            {remaining}
          </span>
          <button
            type="submit"
            disabled={!canShare}
            className="rounded-full bg-ink px-4 py-1.5 text-[14px] font-medium text-white transition-opacity disabled:opacity-30"
          >
            {sending ? "Sharing…" : "Share"}
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-red-600">
          {error}
        </p>
      )}

      <ol className="mt-6 space-y-3" aria-live="polite">
        {loading &&
          [0, 1, 2].map((i) => <li key={i} className="h-24 animate-pulse rounded-2xl bg-neutral-100" />)}
        {!loading && posts.length === 0 && !error && (
          <li className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-[14px] text-muted">
            Nothing here yet. Be the first to write on the wall.
          </li>
        )}
        {posts.map((p) => (
          <li key={p.id} className="post-in rounded-2xl border border-line bg-white p-4">
            <div className="flex items-start gap-3">
              <Avatar name={p.author} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-[14px] font-semibold text-ink">{p.author}</span>
                  <time dateTime={p.created_at} title={new Date(p.created_at).toLocaleString()} className="shrink-0 text-[12px] text-neutral-400">
                    {timeAgo(p.created_at, now)}
                  </time>
                </div>
                {p.message && (
                  <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-neutral-800">
                    {p.message}
                  </p>
                )}
                {p.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image_url}
                    alt={`Photo from ${p.author}`}
                    loading="lazy"
                    decoding="async"
                    className="mt-3 max-h-80 w-auto max-w-full rounded-xl border border-line"
                  />
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
