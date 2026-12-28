import type { Metadata } from "next";
import { Users } from "lucide-react";
import { CommunityTree } from "@/components/community-tree";
import { PageHeader } from "@/components/page-header";
import { requireVerified } from "@/lib/auth";
import type { TreeNode } from "@/lib/types";

export const metadata: Metadata = { title: "Family" };

export default async function FamilyPage() {
  const { supabase, user, profile, role } = await requireVerified();
  const { data, error } = await supabase.rpc("get_community_tree", { p_kind: "family" });
  if (error) throw new Error("Could not load Family. Please try again.");
  const nodes = (data ?? []) as TreeNode[];
  const total = nodes.reduce((sum, n) => sum + n.count, 0);

  return (
    <div>
      <PageHeader
        icon={Users}
        title="Family"
        description={`${total} enrolled ${total === 1 ? "student" : "students"}, by batch and program.`}
        color="#3B82F6"
      />
      <CommunityTree kind="family" nodes={nodes} userId={user.id} isAdmin={!!role} myBatchId={profile.academic_status === "alumni" ? null : profile.batch_id} />
    </div>
  );
}
