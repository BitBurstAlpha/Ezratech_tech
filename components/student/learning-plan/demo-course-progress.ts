"use client";
import { createContext, useContext } from "react";
import { savePractice } from "@/lib/certificates/actions";
import type { PracticeCourses } from "@/lib/certificates/types";
export type { DemoReceipt } from "@/lib/certificates/types";

// Older versions kept free demo enrolments in this device-local namespace.
export const namespace = "ezra:prototype-course:v1:";
export const PracticeContext = createContext<PracticeCourses>({});
export const PracticeProvider = PracticeContext.Provider;

export function useDemoCourse(student: string | null, course: string) {
  const record = useContext(PracticeContext)[course];
  async function checkout() {
    if (!student) return false;
    try { const result = await savePractice(student, course, { type: "enrol" }); if (result.error) return false; return true; }
    catch { return false; }
  }
  return { acquired: Boolean(record), receipt: record?.receipt ?? null, started: record?.started ?? false,
    completed: record?.completed ?? [], certificate: record?.certificate ?? null, checkout };
}
