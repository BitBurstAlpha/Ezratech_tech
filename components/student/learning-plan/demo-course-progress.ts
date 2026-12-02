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
function prefix(student: string, course: string) {
  return "ezra:prototype-course:v1:" + encodeURIComponent(student) + ":" + encodeURIComponent(course) + ":";
}
export function useDemoCourse(student: string | null, course: string, lessonIds: readonly string[] = []) {
  const key = student ? prefix(student, course) : null;
  const markers = ["acquired", "started", ...lessonIds];
  const snapshot = useSyncExternalStore(subscribe, () => {
    try { return key ? markers.map(marker => localStorage.getItem(key + marker) === "1" ? "1" : "0").join("") : ""; }
    catch { return ""; }
  }, () => "");
  function mark(marker: string) {
    if (!key || !markers.includes(marker)) return false;
    try {
      if (marker !== "acquired" && localStorage.getItem(key + "acquired") !== "1") return false;
      localStorage.setItem(key + marker, "1");
      window.dispatchEvent(new Event(changed));
      return true;
    } catch { return false; }
  }
  return { acquired: snapshot[0] === "1", started: snapshot[1] === "1", completed: lessonIds.filter((_, i) => snapshot[i + 2] === "1"), mark };
}
