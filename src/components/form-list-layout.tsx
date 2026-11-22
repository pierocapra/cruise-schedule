import type { ReactNode } from "react";

type FormListLayoutProps = {
  form: ReactNode;
  list: ReactNode;
};

// Form on the left, list on the right on wide screens; stacked (form first)
// below lg. The form column has a fixed width and stays in view while a long
// list scrolls.
export function FormListLayout({ form, list }: FormListLayoutProps) {
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <aside className="space-y-8 lg:sticky lg:top-6 lg:w-96 lg:shrink-0">{form}</aside>
      <div className="min-w-0 flex-1">{list}</div>
    </div>
  );
}