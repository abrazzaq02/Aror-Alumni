import { z } from "zod";
import { UNIVERSITY_DOMAIN } from "./constants";

const EMAIL_RE = /^[a-z0-9._%+\-]+@aror\.edu\.pk$/;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isUniversityEmail(email: string) {
  return EMAIL_RE.test(normalizeEmail(email));
}

export const universityEmail = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "University email is required")
  .max(120, "Email is too long")
  .email("Enter a valid email address")
  .refine((v) => EMAIL_RE.test(v), `Only official @${UNIVERSITY_DOMAIN} email addresses are allowed`);

/** Any address, for signing in: admin accounts may use another domain. */
export const accountEmail = z.string().trim().toLowerCase().max(120, "Email is too long").email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[a-z]/, "Password needs a lowercase letter")
  .regex(/[A-Z]/, "Password needs an uppercase letter")
  .regex(/[0-9]/, "Password needs a number");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Please enter your full name")
  .max(100, "Name is too long")
  .regex(/^[\p{L}\p{M}.'\- ]+$/u, "Name can only contain letters, spaces, . ' and -");

/** Supabase's "Email OTP length" setting (6 by default; 6–10 allowed). */
export const OTP_LENGTH = Math.min(10, Math.max(6, Number(process.env.NEXT_PUBLIC_OTP_LENGTH) || 6));
export const otpSchema = z.string().trim().regex(/^\d{6,10}$/, `Enter the ${OTP_LENGTH}-digit code`);

export const loginSchema = z.object({
  email: accountEmail,
  password: z.string().min(1, "Password is required").max(72),
});

export const registerStartSchema = z.object({
  fullName: fullNameSchema,
  email: universityEmail,
});

export const setPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const registrationNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9/._-]{2,39}$/, "Enter your registration number, e.g. F23ARI02");

const optionalDate = z
  .string()
  .trim()
  .transform((v) => v || null)
  .refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Enter a valid date");

export const profileSchema = z.object({
  fullName: fullNameSchema,
  batchId: z.string().uuid("Please select your batch"),
  departmentId: z.string().uuid("Please select your program"),
  registrationNumber: registrationNumberSchema,
  currentJob: optionalText(120),
  company: optionalText(120),
  city: optionalText(80),
  linkedinUrl: z
    .string()
    .trim()
    .max(300)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .refine((v) => !v || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/.+/i.test(v), {
      message: "Use a full LinkedIn URL, e.g. https://www.linkedin.com/in/your-name",
    }),
  bio: optionalText(600),
  skills: z
    .string()
    .max(600)
    .optional()
    .transform((v) =>
      Array.from(
        new Set(
          (v ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => s.slice(0, 40)),
        ),
      ).slice(0, 20),
    ),
  contactEmail: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .refine((v) => !v || z.string().email().safeParse(v).success, { message: "Enter a valid email" }),
  contactPhone: z
    .string()
    .trim()
    .max(30)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .refine((v) => !v || /^[+\d][\d\s\-()]{6,28}$/.test(v), { message: "Enter a valid phone number" }),
});

export const batchSchema = z.object({
  name: z.string().trim().min(2, "Enter a batch name").max(60),
  season: z.enum(["Spring", "Fall", "Summer", "Winter"]),
  year: z.coerce.number().int().min(1990).max(2100),
  startDate: optionalDate,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a valid color"),
  description: optionalText(500),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Enter the program name").max(120),
  facultyId: z.string().uuid("Choose a faculty"),
  degree: z.string().trim().min(1, "Enter the degree, e.g. BS").max(40),
  duration: z.coerce.number().int().min(1, "1 to 7 years").max(7, "1 to 7 years"),
});

const studentFields = {
  fullName: fullNameSchema,
  registrationNumber: registrationNumberSchema,
  batchId: z.string().uuid("Choose a batch"),
  departmentId: z.string().uuid("Choose a program"),
  enrollmentDate: optionalDate,
};
export const newStudentSchema = z.object({ email: universityEmail, ...studentFields });
export const studentSchema = z.object({
  ...studentFields,
  academicYear: z
    .string()
    .regex(/^[1-7]?$/)
    .transform((v) => (v ? Number(v) : null)),
  graduationDate: optionalDate,
  enrolled: z.enum(["yes", "no"]).transform((v) => v === "yes"),
});

export const policySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  day: z.coerce.number().int().min(1, "Day must be 1 to 28").max(28, "Day must be 1 to 28"),
  autoConfirm: z.coerce.boolean(),
});

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function firstError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}
