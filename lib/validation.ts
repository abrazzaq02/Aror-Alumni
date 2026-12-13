import { z } from "zod";
import { DEGREES, DEPARTMENTS, UNIVERSITY_DOMAIN } from "./constants";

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
  email: universityEmail,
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

const currentYear = new Date().getFullYear();

export const profileSchema = z.object({
  fullName: fullNameSchema,
  batchId: z.string().uuid("Please select your batch"),
  degree: z.enum(DEGREES, { message: "Please select your degree" }),
  department: z.enum(DEPARTMENTS, { message: "Please select your department" }),
  graduationYear: z.coerce
    .number({ message: "Enter your graduation year" })
    .int()
    .min(1990, "Year looks too early")
    .max(currentYear + 6, "Year looks too far in the future"),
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

export const privacySchema = z.object({
  show_avatar: z.boolean(),
  show_contact: z.boolean(),
  show_workplace: z.boolean(),
  show_linkedin: z.boolean(),
  profile_visibility: z.enum(["everyone", "batch", "connections"]),
});

export const batchSchema = z.object({
  season: z.enum(["Spring", "Fall", "Summer", "Winter"]),
  year: z.coerce.number().int().min(1990).max(2100),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a valid color"),
  description: optionalText(500),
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
