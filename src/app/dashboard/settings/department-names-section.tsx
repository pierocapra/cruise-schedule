import { requireUser } from "@/lib/auth";

import { DepartmentNamesForm } from "./department-names-form";

export async function DepartmentNamesSection() {
  const { supabase } = await requireUser();

  const { data, error } = await supabase
    .from("department_names")
    .select("id, name")
    .order("created_at");

  if (error) {
    console.error("DepartmentNamesSection: load failed", { error });
    return <p className="text-sm text-destructive">Could not load your department names.</p>;
  }

  return <DepartmentNamesForm names={data ?? []} />;
}