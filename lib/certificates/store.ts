import "server-only";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { demoCatalogue } from "@/components/student/learning-plan/demo-catalogue";
import { curricula } from "@/components/student/learning-plan/curriculum";
import type { PracticeCourse, PracticeCourses } from "./types";

// A separate, temporary prototype database. A dev generation scopes every read and write.
const directory = join(tmpdir(), "ezratech-practice-" + createHash("sha256").update(process.cwd()).digest("hex").slice(0, 16));
function connect(generation: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, "practice.sqlite"));
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS practice (
      generation TEXT NOT NULL, student TEXT NOT NULL, course TEXT NOT NULL, record TEXT NOT NULL,
      PRIMARY KEY(generation,student,course)
    )`);
  // Only loopback development requests receive a launcher generation. Preserve the persistent namespace.
  if (process.env.NODE_ENV === "development" && /^\d{13}-[a-f0-9-]{36}$/.test(generation)) {
    db.prepare("DELETE FROM practice WHERE generation GLOB '[0-9]*-*' AND generation < ?").run(generation);
  }
  return db;
}

export function practiceCourses(generation: string, student: string): PracticeCourses {
  const db = connect(generation);
  try {
    const rows = db.prepare("SELECT course,record FROM practice WHERE generation=? AND student=?").all(generation, student);
    return Object.fromEntries(rows.map(row => [String(row.course), JSON.parse(String(row.record))]));
  } finally { db.close(); }
}

export function studentPracticeSummary(student: string) {
  const file = join(directory, "practice.sqlite");
  if (!existsSync(file)) return { receipts: 0, certificates: [] };
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db.prepare("SELECT record FROM practice WHERE student=?").all(student);
    const records = rows.map(row => JSON.parse(String(row.record)) as PracticeCourse);
    return { receipts: records.length, certificates: records.flatMap(record => record.certificate ? [record.certificate] : []) };
  } finally { db.close(); }
}

function receiptReference(db: DatabaseSync, year: string) {
  const existing = db.prepare("SELECT 1 FROM practice WHERE json_extract(record,'$.receipt.reference')=?");
  let reference: string;
  do {
    reference = "EZT-" + year + "-" + String(randomInt(100_000_000)).padStart(8, "0");
  } while (existing.get(reference));
  return reference;
}

export type PracticeEvent = { type: "enrol" | "start" } | { type: "lesson"; lesson: string };

export function recordPractice(generation: string, student: string, name: string, courseId: string, event: PracticeEvent) {
  const course = demoCatalogue.find(item => item.key === courseId);
  if (!course) throw Error("Unknown course.");
  const lessons = curricula[course.key].flatMap(module => module.lessons);
  const db = connect(generation);
  try {
    db.exec("BEGIN IMMEDIATE");
    const row = db.prepare("SELECT record FROM practice WHERE generation=? AND student=? AND course=?").get(generation, student, courseId);
    const now = new Date().toISOString();
    if (!row && event.type !== "enrol") throw Error("Complete demo checkout first.");
    const record: PracticeCourse = row ? JSON.parse(String(row.record)) : {
      receipt: { reference: receiptReference(db, now.slice(0,4)), completedAt: now, pricePence: course.pricePence },
      started: false, completed: [], certificate: null,
    };
    let issued = false;
    if (event.type === "start") record.started = true;
    else if (event.type === "lesson") {
      if (!lessons.some(item => item.id === event.lesson)) throw Error("Unknown lesson.");
      record.started = true;
      if (!record.completed.includes(event.lesson)) record.completed.push(event.lesson);
      if (!record.certificate && lessons.every(item => record.completed.includes(item.id))) {
        record.certificate = {
          studentId: student, name, courseId, title: course.title, description: course.description,
          minutes: lessons.reduce((sum, item) => sum + item.minutes, 0),
          completedAt: now, issuedAt: now, reference: "EZT-CERT-" + now.slice(0,4) + "-" + randomUUID().toUpperCase(),
        };
        issued = true;
      }
    } else if (event.type !== "enrol") throw Error("Unknown practice event.");
    db.prepare("INSERT OR REPLACE INTO practice VALUES (?,?,?,?)").run(generation, student, courseId, JSON.stringify(record));
    db.exec("COMMIT");
    return { record, issued };
  } finally { db.close(); } // Closing rolls back an interrupted transaction.
}
