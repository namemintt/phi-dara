"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "@/lib/trips";

/** Short-lived links for photos in the private trip bucket, asked for once each. */
export function useSignedUrls(supabase: SupabaseClient | null, paths: string[]) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const asked = useRef(new Set<string>());
  const key = paths.join("|");
  useEffect(() => {
    if (!supabase) return;
    const missing = key.split("|").filter((p) => p && !asked.current.has(p));
    if (!missing.length) return;
    for (const p of missing) asked.current.add(p);
    supabase.storage
      .from(MEDIA_BUCKET)
      .createSignedUrls(missing, 60 * 60)
      .then(({ data }) => {
        const found = (data ?? []).filter((d) => d.path && d.signedUrl);
        if (!found.length) return;
        setUrls((m) => {
          const next = new Map(m);
          for (const d of found) next.set(d.path!, d.signedUrl!);
          return next;
        });
      });
  }, [supabase, key]);
  const remember = (path: string, url: string) => {
    asked.current.add(path);
    setUrls((m) => new Map(m).set(path, url));
  };
  return { urls, remember };
}

/** Shrinks a photo to a JPEG no wider than 1600px before it is stored. */
export async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

/**
 * Uploads into the trip's folder and returns the stored path and a local preview.
 * `own` puts it in the person's own corner (<trip>/<area>/<user id>/), which
 * anyone on the trip may write, Can view included.
 */
export async function uploadTripPhoto(supabase: SupabaseClient, tripId: string, file: File, own?: { area: "looks" | "board"; userId: string }) {
  const jpeg = await toJpeg(file).catch(() => null);
  if (!jpeg) return { error: "That image couldn't be read. Try a JPEG or PNG." };
  const path = own ? `${tripId}/${own.area}/${own.userId}/${crypto.randomUUID()}.jpg` : `${tripId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, jpeg, { contentType: "image/jpeg" });
  if (error) return { error: error.message };
  return { path, preview: URL.createObjectURL(jpeg) };
}
