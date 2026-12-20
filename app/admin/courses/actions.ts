"use server";
import { redirect } from "next/navigation";
import { changeCourseStatus, deleteCourse } from "@/lib/learning/course-catalogue-admin";
import type { CourseStatus } from "@/lib/learning/course-authoring";
export async function updateCourseStatus(form:FormData) {
  const id=String(form.get("id")??""), status=String(form.get("status")??"") as CourseStatus;
  try { await changeCourseStatus(id,status); }
  catch(error) { const message=error instanceof Error ? error.message : "Course update failed."; redirect("/admin/courses?error="+encodeURIComponent(message)); }
  redirect("/admin/courses?success=Course+status+updated");
}
export async function removeCourse(form:FormData):Promise<{ok:true}|{ok:false;error:string}> {
  try { await deleteCourse(String(form.get("id")??"")); return {ok:true}; }
  catch(error) { return {ok:false,error:error instanceof Error?error.message:"Course deletion failed."}; }
}
