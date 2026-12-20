import { notFound } from "next/navigation";
import { CourseBuilder } from "@/components/admin/courses/course-builder";
import { readBuilder,readBuilderCategories } from "@/lib/learning/course-builder";
export default async function EditCoursePage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string;success?:string}>}){const {id}=await params;const [data,categories,notice]=await Promise.all([readBuilder(id),readBuilderCategories(),searchParams]);if(!data)notFound();return <CourseBuilder data={data} categories={categories} error={notice.error} success={notice.success}/>;}
