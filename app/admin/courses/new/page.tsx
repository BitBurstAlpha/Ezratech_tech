import { CourseBuilder } from "@/components/admin/courses/course-builder";
import { readBuilderCategories } from "@/lib/learning/course-builder";
export default async function NewCoursePage({searchParams}:{searchParams:Promise<{error?:string}>}){const categories=await readBuilderCategories();const params=await searchParams;return <CourseBuilder categories={categories} error={params.error}/>;}
