export const UNIVERSITY_DOMAIN = "aror.edu.pk";
export const APP_NAME = "Aror Alumni";
export const UNIVERSITY_NAME = "Aror University of Art, Architecture, Design & Heritage";

/** Undergraduate programs, as listed on https://aror.edu.pk/eligibility-criteria/ */
export const FACULTIES = [
  {
    name: "Architecture, Sciences, Engineering and Town Planning",
    departments: ["Architecture", "Civil Engineering", "Environmental Sciences", "Climate Change & Sustainable Development"],
  },
  { name: "Fine Arts", departments: ["Visual Arts", "Digital Art"] },
  { name: "Design", departments: ["Textile Design", "Fashion Design", "Ceramic Design"] },
  { name: "Heritage", departments: ["Archaeology", "Tourism & Hospitality", "Pakistan Studies", "History"] },
  {
    name: "Emerging Sciences and Technology",
    departments: ["Artificial Intelligence", "Multimedia & Gaming", "Cyber Security"],
  },
  { name: "Performing Arts, Musicology, and Photography", departments: ["Film & TV"] },
] as const;

export type Department = (typeof FACULTIES)[number]["departments"][number];
export const DEPARTMENTS: readonly Department[] = FACULTIES.flatMap((f): readonly Department[] => f.departments);

/** Every program is a BS except the Bachelor of Architecture. */
export const degreeFor = (department: Department) => (department === "Architecture" ? "B.Arch" : "BS");

export const ACCENTS = {
  orange: "#F59E0B",
  teal: "#0D9488",
  purple: "#8B5CF6",
  blue: "#3B82F6",
  green: "#22C55E",
} as const;

export const BATCH_COLORS = ["#F59E0B", "#0D9488", "#8B5CF6", "#3B82F6", "#22C55E", "#EC4899", "#EF4444"];

export const PAGE_SIZE = 24;
