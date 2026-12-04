"use client";
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { savePractice } from "@/lib/certificates/actions";
import type { DemoReceipt, PracticeCourses } from "@/lib/certificates/types";
export type { DemoReceipt } from "@/lib/certificates/types";

// Older versions kept free demo enrolments in this device-local namespace.
export const namespace = "ezra:prototype-course:v1:";
export const PracticeContext = createContext<PracticeCourses>({});
export const PracticeProvider = PracticeContext.Provider;

function subscribeStorage(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
function legacyReceipt(raw: string | null): DemoReceipt | null {
  if (!raw?.startsWith("{")) return null;
  try {
    const value = JSON.parse(raw);
    return /^EZT-\d{4}-\d{8}$/.test(value.reference) && Number.isFinite(Date.parse(value.completedAt)) &&
      Number.isSafeInteger(value.pricePence) && value.pricePence >= 0 ? value : null;
  } catch { return null; }
}

export function useDemoCourse(student: string | null, course: string) {
  const record = useContext(PracticeContext)[course];
  const previous = useSyncExternalStore(subscribeStorage, () => {
    try { return student ? localStorage.getItem(namespace + encodeURIComponent(student) + ":" + encodeURIComponent(course) + ":acquired") : null; }
    catch { return null; }
  }, () => null);
  const receipt = legacyReceipt(previous);
  const legacyEnrolment = previous === "1" || Boolean(receipt);
  useEffect(() => {
    // Restore only the free enrolment. The server starts with an empty lesson record.
    if (student && legacyEnrolment && !record) {
      void savePractice(student, course, { type: "enrol" }).catch(() => {});
    }
  }, [student, course, legacyEnrolment, record]);
  async function checkout() {
    if (!student) return false;
    try { await savePractice(student, course, { type: "enrol" }); return true; }
    catch { return false; }
  }
  return { acquired: Boolean(record), receipt: legacyEnrolment ? receipt : record?.receipt ?? null, started: record?.started ?? false,
    completed: record?.completed ?? [], certificate: record?.certificate ?? null, checkout };
}
