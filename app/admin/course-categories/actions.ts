"use server";
import { redirect } from "next/navigation";
import { archiveCategory, saveCategory } from "@/lib/learning/course-catalogue-admin";
export async function updateCategory(form:FormData) {
  try { await saveCategory({id:String(form.get("id")??""),name:String(form.get("name")??""),description:String(form.get("description")??"")}); }
  catch(error) { redirect("/admin/course-categories?error="+encodeURIComponent(error instanceof Error?error.message:"Category update failed.")); }
  redirect("/admin/course-categories?success=Category+saved");
}
export async function archiveCourseCategory(form:FormData) {
  try { await archiveCategory(String(form.get("id")??"")); }
  catch(error) { redirect("/admin/course-categories?error="+encodeURIComponent(error instanceof Error?error.message:"Category archive failed.")); }
  redirect("/admin/course-categories?success=Category+archived");
}
