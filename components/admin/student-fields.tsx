"use client";

import { useState } from "react";
import { FormField } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Program } from "@/lib/types";

export interface StudentValues {
  full_name: string;
  registration_number: string | null;
  batch_id: string | null;
  department_id: string | null;
  department: string | null;
  enrollment_date: string | null;
}

/** Name, registration number, batch and program: shared by "Add student" and "Edit student". */
export function StudentFields({
  student,
  batches,
  programs,
}: {
  student?: StudentValues;
  batches: { id: string; name: string }[];
  programs: Program[];
}) {
  const [batchId, setBatchId] = useState(student?.batch_id ?? "");
  const [departmentId, setDepartmentId] = useState(student?.department_id ?? "");
  const offered = programs.filter((p) => p.batch_id === batchId);
  // A program that was switched off later stays valid for the student who has it.
  const keepsOld = batchId === student?.batch_id && !!student?.department_id && !offered.some((p) => p.id === student.department_id);

  return (
    <>
      <FormField name="fullName" label="Full name" required>
        <Input id="fullName" name="fullName" defaultValue={student?.full_name} required maxLength={100} />
      </FormField>
      <FormField name="registrationNumber" label="Registration number" required>
        <Input id="registrationNumber" name="registrationNumber" defaultValue={student?.registration_number ?? ""} required maxLength={40} placeholder="e.g. F23ARI02" />
      </FormField>
      <FormField name="batchId" label="Batch" required>
        <NativeSelect
          id="batchId"
          name="batchId"
          required
          value={batchId}
          onChange={(e) => {
            setBatchId(e.target.value);
            if (!programs.some((p) => p.batch_id === e.target.value && p.id === departmentId)) setDepartmentId("");
          }}
        >
          <option value="" disabled>
            Choose a batch
          </option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="departmentId" label="Program" required>
        <NativeSelect id="departmentId" name="departmentId" required value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} disabled={!batchId}>
          <option value="" disabled>
            {batchId ? "Choose a program" : "Choose the batch first"}
          </option>
          {keepsOld && <option value={student!.department_id!}>{student!.department} (no longer offered)</option>}
          {[...new Set(offered.map((p) => p.faculty))].map((faculty) => (
            <optgroup key={faculty} label={faculty}>
              {offered
                .filter((p) => p.faculty === faculty)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.degree} {p.name} ({p.duration} years)
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="enrollmentDate" label="Enrollment date" hint="Empty = the batch start date.">
        <Input id="enrollmentDate" name="enrollmentDate" type="date" defaultValue={student?.enrollment_date ?? ""} />
      </FormField>
    </>
  );
}
