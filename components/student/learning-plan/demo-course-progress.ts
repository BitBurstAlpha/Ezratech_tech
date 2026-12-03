"use client";
import { useSyncExternalStore } from "react";

// Device-local practice only. Production access checks never consume these markers.
// Separate immutable markers make purchases and completions idempotent across tabs.
const changed = "ezra-demo-course-change";
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => { window.removeEventListener(changed, update); window.removeEventListener("storage", update); };
}
export const namespace = "ezra:prototype-course:v1:";
export type DemoReceipt = { reference: string; completedAt: string; pricePence: number };

function readReceipt(raw: string | null): DemoReceipt | null {
  if (!raw?.startsWith("{")) return null;
  try {
    const value = JSON.parse(raw);
    return /^EZT-\d{4}-\d{8}$/.test(value.reference) && Number.isFinite(Date.parse(value.completedAt)) &&
      Number.isSafeInteger(value.pricePence) && value.pricePence >= 0 ? value : null;
  } catch { return null; }
}

function prefix(student: string, course: string) {
  return namespace + encodeURIComponent(student) + ":" + encodeURIComponent(course) + ":";
}
export function useDemoCourse(student: string | null, course: string, lessonIds: readonly string[] = []) {
  const key = student ? prefix(student, course) : null;
  const order = useSyncExternalStore(subscribe, () => {
    try { return key ? localStorage.getItem(key + "acquired") : null; }
    catch { return null; }
  }, () => null);
  // Earlier demo checkouts saved only "1", without a date or receipt.
  const receipt = readReceipt(order);
  const acquired = order === "1" || Boolean(receipt);
  const markers = ["started", ...lessonIds];
  const snapshot = useSyncExternalStore(subscribe, () => {
    try { return key ? markers.map(marker => localStorage.getItem(key + marker) === "1" ? "1" : "0").join("") : ""; }
    catch { return ""; }
  }, () => "");
  async function checkout(pricePence: number) {
    if (!key) return false;
    try {
      await navigator.locks.request(namespace + "checkout", () => {
        const existing = localStorage.getItem(key + "acquired");
        if (existing === "1" || readReceipt(existing)) return;
        const used = new Set<string>();
        for (const name of Object.keys(localStorage)) {
          if (name.startsWith(namespace) && name.endsWith(":acquired")) {
            const stored = readReceipt(localStorage.getItem(name));
            if (stored) used.add(stored.reference);
          }
        }
        const date = new Date();
        let reference: string;
        do {
          const digits = parseInt(crypto.randomUUID().slice(0, 8), 16) % 100_000_000;
          reference = "EZT-" + date.getFullYear() + "-" + String(digits).padStart(8, "0");
        } while (used.has(reference));
        const record: DemoReceipt = { reference, completedAt: date.toISOString(), pricePence };
        localStorage.setItem(key + "acquired", JSON.stringify(record));
        window.dispatchEvent(new Event(changed));
      });
      return true;
    } catch { return false; }
  }
  function start() {
    if (!key) return false;
    try {
      if (!localStorage.getItem(key + "acquired")) return false;
      localStorage.setItem(key + "started", "1");
      window.dispatchEvent(new Event(changed));
      return true;
    } catch { return false; }
  }

  // Serialize the final transition across tabs. A retried write reuses the same certificate.
  async function recordCompletion(name: string, lessonId?: string) {
    if (!key || !lessonIds.length || (lessonId && !lessonIds.includes(lessonId))) throw Error("Invalid lesson");
    return navigator.locks.request(key + "completion", () => {
      if (!localStorage.getItem(key + "acquired")) throw Error("Course access required");
      const missing = lessonIds.filter(id => localStorage.getItem(key + id) !== "1");
      const finalLesson = missing.length === 1 && missing[0] === lessonId;
      let certificate: CourseCertificate | null = null;
      if (finalLesson || missing.length === 0) {
        const saved = localStorage.getItem(key + "certificate");
        certificate = saved ? JSON.parse(saved) : {
          reference: "EZT-CERT-" + crypto.randomUUID().toUpperCase(), name,
          completedAt: finalLesson ? new Date().toISOString() : null,
        };
        if (!saved) localStorage.setItem(key + "certificate", JSON.stringify(certificate));
      }
      if (lessonId) localStorage.setItem(key + lessonId, "1");
      window.dispatchEvent(new Event(changed));
      return { certificate, finalLesson };
    });
  }
  return { acquired, receipt, checkout, started: snapshot[0] === "1", completed: lessonIds.filter((_, i) => snapshot[i + 1] === "1"), start, recordCompletion };
}

export type CourseCertificate = { reference: string; name: string; completedAt: string | null };
