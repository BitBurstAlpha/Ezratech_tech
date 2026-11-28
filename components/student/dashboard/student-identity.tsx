"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useDemoControls } from "@/components/demo/demo-controls";
import { useDemoProgress } from "../progress/demo-progress";
import type { StudentDashboardProfile } from "../progress/progress-state";
import { dashboardProfile, type DashboardStudent } from "./profile-summary";

const IdentityContext = createContext<ReturnType<typeof dashboardProfile> | null>(null);

export function StudentIdentityProvider({ student, saved, children }: {
  student: DashboardStudent;
  saved?: StudentDashboardProfile;
  children: ReactNode;
}) {
  const { progress, actorRole } = useDemoProgress();
  const { currentDemoScenario } = useDemoControls();
  const profile = dashboardProfile(student, saved ?? progress.dashboardProfile,
    !actorRole && currentDemoScenario !== "Default Demo");
  return <IdentityContext.Provider value={profile}>{children}</IdentityContext.Provider>;
}

export function useStudentIdentity() {
  const profile = useContext(IdentityContext);
  if (!profile) throw new Error("Student identity requires the student layout.");
  return profile;
}

export function StudentDisplayName() {
  return useStudentIdentity().name;
}
