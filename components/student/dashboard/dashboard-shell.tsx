"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MobileNavigation } from "./mobile-navigation";
import Link from "next/link";
import { signOut } from "@/lib/learning/sign-out";
import { useSMEWorkspaces } from "@/components/sme/workspace/workspace-manager-state";
import {
  studentProjectAssignments,
  studentUnreadCount,
} from "@/components/student/messages/message-data";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Brand } from "@/components/landing/brand";
import { Icon } from "@/components/landing/icon";
import { useStudentIdentity } from "./student-identity";
import { navigation } from "./demo-data";
import { useDemoProgress } from "@/components/student/progress/demo-progress";
function SidebarNavigation({
  onNavigate,
  activePath,
  onLocked,
  studentId,
}: {
  studentId?: keyof typeof studentProjectAssignments;
  onNavigate: () => void;
  activePath: string;
  onLocked: (message: string) => void;
}) {
  const { learningPlanUnlocked, projectsUnlocked, workspaceUnlocked, workspacePreview, progress } = useDemoProgress();
  const registeredStudent = useStudentIdentity().actor === "student";
  const items = registeredStudent
    ? navigation.flatMap(item => item.href === "/student/workspace"
      ? [{ label: "My Applications", href: "/student/applications", icon: "project" as const }, item]
      : [item])
    : navigation;
  const { records } = useSMEWorkspaces();
  const unread = studentId
    ? (records[studentProjectAssignments[studentId].projectId]?.unread
        ?.student ?? 0)
    : studentUnreadCount(progress);
  return (
    <>
      <nav aria-label="Student navigation" className="space-y-1">
        {items.map((item) => {
          const locked =
            item.label === "Projects"
              ? !projectsUnlocked
              : item.label === "My Workspace"
                ? !registeredStudent && !workspaceUnlocked && !workspacePreview
                : false;
          const learningLocked = item.href === "/student/learning-plan" && !learningPlanUnlocked;
          const className = `flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium ${item.href === activePath ? "bg-blue-light text-primary" : "text-muted hover:bg-section hover:text-ink"}`;
          const content = (
            <>
              <Icon name={item.icon} className="h-5 w-5" />
              <span className="flex-1">{item.label}</span>
              {item.label === "Messages" && unread > 0 && (
                <span
                  aria-label={`${unread} unread messages`}
                  className="rounded-full bg-blue-light px-2 py-0.5 text-[10px] font-semibold text-primary"
                >
                  {unread}
                </span>
              )}
              {(locked || learningLocked) && <Icon name="lock" className="h-3.5 w-3.5" />}
            </>
          );
          return locked ? (
            <button
              key={item.label}
              type="button"
              className={className}
              aria-label={`${item.label} locked`}
              onClick={() => {
                onNavigate();
                onLocked(
                  item.label === "Projects"
                    ? "Project Marketplace is locked until your student session, required learning and readiness checks are confirmed."
                    : "Workspace Locked. The workspace opens when the SME starts the project after all required confirmations.",
                );
              }}
            >
              {content}
            </button>
          ) : (
            <Link
              key={item.label}
              href={
                item.label === "Messages" && studentId
                  ? `/student/messages?student=${studentId}`
                  : item.label === "My Workspace"
                    ? registeredStudent ? "/student/workspace" : "/student/workspace/northstar-sales-analysis"
                    : item.href
              }
              prefetch={false}
              onClick={onNavigate}
              aria-label={learningLocked ? "Learning Plan locked" : undefined}
              aria-current={item.href === activePath ? "page" : undefined}
              className={className}
            >
              {content}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto space-y-1 border-t border-border pt-5">
        <span
          aria-disabled="true"
          title="Settings are unavailable in this prototype"
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-muted hover:bg-section"
        >
          <Icon name="settings" className="h-5 w-5" />
          Settings
        </span>
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-section"
          >
            <Icon name="logout" className="h-5 w-5" />
            Log Out
          </button>
        </form>
      </div>
    </>
  );
}
export function DashboardShell({
  children,
  activePath = "/student/dashboard",
  title,
  subtitle,
  studentId,
}: {
  studentId?: keyof typeof studentProjectAssignments;
  children: ReactNode;
  activePath?: string;
  title?: string;
  subtitle?: string;
}) {
  const { name: studentName } = useStudentIdentity();
  const [lockedMessage, setLockedMessage] = useState("");
  useEffect(() => {
    if (!lockedMessage) return;
    const timer = setTimeout(() => setLockedMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [lockedMessage]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { progress } = useDemoProgress();
  const { records } = useSMEWorkspaces();
  const unread = studentId
    ? (records[studentProjectAssignments[studentId].projectId]?.unread
        ?.student ?? 0)
    : studentUnreadCount(progress);
  useEffect(() => {
    if (!notificationsOpen && !menuOpen) return;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (notificationsOpen) {
        setNotificationsOpen(false);
        bell.current?.focus();
      } else {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !popover.current?.contains(event.target)
      )
        setNotificationsOpen(false);
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [notificationsOpen, menuOpen]);
  return (
    <div className="min-h-screen bg-section lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {lockedMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl border border-border bg-white p-5 text-sm leading-6 shadow-lg"
        >
          {lockedMessage}
          <button
            type="button"
            aria-label="Dismiss locked message"
            onClick={() => setLockedMessage("")}
            className="ml-3 text-primary"
          >
            Dismiss
          </button>
        </div>
      )}
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
      >
        Skip to dashboard content
      </a>
      <aside className="sticky top-0 hidden h-screen flex-col gap-7 border-r border-border bg-white px-5 py-7 lg:flex">
        <div className="px-2">
          <Brand />
          <p className="mt-3 text-[11px] font-medium uppercase tracking-widest text-muted">
            Student portal
          </p>
        </div>
        <SidebarNavigation
          studentId={studentId}
          onLocked={setLockedMessage}
          activePath={activePath}
          onNavigate={() => setMenuOpen(false)}
        />
      </aside>
      <div className="min-w-0">
        <div className="border-b border-border bg-white px-5 py-4 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <Brand />
            <button
              ref={menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="student-mobile-navigation"
              onClick={() => setMenuOpen((current) => !current)}
              className="rounded-lg border border-border px-3 py-2 text-sm font-medium"
            >
              {menuOpen ? "Close menu" : "Menu"}
            </button>
          </div>
          <AnimatePresence>
            {menuOpen && (
              <MobileNavigation close={() => setMenuOpen(false)}>
                <SidebarNavigation
                  studentId={studentId}
                  onLocked={setLockedMessage}
                  activePath={activePath}
                  onNavigate={() => setMenuOpen(false)}
                />
              </MobileNavigation>
            )}
          </AnimatePresence>
        </div>
        <header className="border-b border-border bg-white px-5 py-6 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {title ?? `Good morning, ${studentName.split(" ")[0]}`}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                {subtitle ??
                  "Continue building your skills and preparing for real project opportunities."}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div ref={popover} className="relative">
                <button
                  ref={bell}
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  aria-controls="student-notifications"
                  onClick={() => setNotificationsOpen((current) => !current)}
                  className="grid h-10 w-10 place-items-center rounded-lg border border-border text-muted hover:bg-section"
                >
                  <Icon name="bell" className="h-5 w-5" />
                </button>
                <AnimatePresence>
                  {notificationsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: reduced ? 0 : 0.18 }}
                      id="student-notifications"
                      className="absolute left-0 top-12 z-20 w-60 rounded-xl border border-border bg-white p-4 shadow-lg sm:left-auto sm:right-0"
                    >
                      <p className="text-sm font-semibold">Notifications</p>
                      <p className="mt-2 text-xs leading-5 text-muted">
                        {unread ? (
                          <Link
                            href={
                              studentId
                                ? `/student/messages?student=${studentId}`
                                : "/student/messages"
                            }
                          >
                            {unread} unread{" "}
                            {unread === 1 ? "message" : "messages"} · Open
                            messages
                          </Link>
                        ) : (
                          "No new notifications."
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          bell.current?.focus();
                        }}
                        className="mt-3 text-xs font-semibold text-primary"
                      >
                        Close
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <Link
                href="/student/profile"
                prefetch={false}
                className="flex items-center gap-2.5 rounded-lg"
              >
                <span
                  aria-hidden="true"
                  className="grid h-10 w-10 place-items-center rounded-full bg-blue-light text-xs font-semibold text-primary"
                >
                  {studentName
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <span>
                  <span className="block text-sm font-semibold">
                    {studentName}
                  </span>
                  <span className="block text-xs text-muted">Student</span>
                </span>
              </Link>
            </div>
          </div>
        </header>
        <main
          id="dashboard-main"
          className="mx-auto max-w-7xl space-y-6 px-5 py-7 sm:px-8 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
