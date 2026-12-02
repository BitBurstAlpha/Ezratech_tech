import type { DemoCourse } from "../demo-catalogue";
import planning from "./planning";
import risks from "./risks";
import updates from "./updates";
import sql from "./sql";
import powerbi from "./powerbi";
import python from "./python";
import type { CourseModule } from "./types";

export const curricula = { planning, communication: risks, updates, "preview-sql": sql,
  "preview-powerbi": powerbi, "preview-python": python } satisfies Record<DemoCourse["key"], CourseModule[]>;
