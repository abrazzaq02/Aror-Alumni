import type { Metadata } from "next";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireVerified } from "@/lib/auth";
import { loadFilterOptions } from "@/lib/programs";
import { PeopleSearch } from "./people-search";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { supabase, user, role } = await requireVerified();
  const options = await loadFilterOptions(supabase);
  const initial = Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string"));

  return (
    <div>
      <PageHeader
        icon={Search}
        title="Search"
        description={role ? "Search by name, registration number, email, batch, program or year." : "Search by name, batch, program, faculty or year."}
        color="#8B5CF6"
      />
      <PeopleSearch key={initial.q ?? ""} options={options} userId={user.id} isAdmin={!!role} initial={initial} />
    </div>
  );
}
