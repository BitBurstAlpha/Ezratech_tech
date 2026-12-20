import type { AdminCategory, AdminCourse } from "./course-catalogue-admin";
export function filterAdminCourses(courses:AdminCourse[],params:{q?:string;category?:string;status?:string}) {
 const query=(params.q??"").trim().toLowerCase();
 return courses.filter(course=>(!query||course.title.toLowerCase().includes(query)||course.id.toLowerCase().includes(query))&&(!params.category||course.category_id===params.category)&&(!params.status||course.publication_status===params.status));
}
export function filterAdminCategories(categories:AdminCategory[],query:string) {
 const q=query.trim().toLowerCase();
 return categories.filter(category=>!q||category.name.toLowerCase().includes(q)||category.description.toLowerCase().includes(q));
}
