"use client";
import { useEffect, useState, type ReactNode } from "react";
import { namespace } from "./demo-course-progress";

export function CourseSessionReset({ generation, children }: { generation: string; children: ReactNode }) {
  const [ready, setReady] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const marker = "ezra:course-dev-session";
    void navigator.locks.request(namespace + "checkout", () => {
      const previous = localStorage.getItem(marker);
      if (previous !== generation && Number(previous?.split("-")[0] ?? 0) <= Number(generation.split("-")[0])) {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith(namespace)) localStorage.removeItem(key);
        }
        localStorage.setItem(marker, generation);
      }
      setReady(generation);
    }).catch(() => setFailed(true));
  }, [generation]);
  if (failed) return <p role="alert">Allow browser storage to use this local learning prototype.</p>;
  return ready === generation ? children : <p role="status">Loading learning plan…</p>;
}
