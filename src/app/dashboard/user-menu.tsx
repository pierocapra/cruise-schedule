import { signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

export async function UserMenu() {
  const { user } = await requireUser();

  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-sm text-muted-foreground sm:inline">
        {user.isDemo ? "Demo" : user.email}
      </span>
      <form action={signOut}>
        <Button type="submit" variant="outline" size="sm">
          {user.isDemo ? "Leave demo" : "Sign out"}
        </Button>
      </form>
    </div>
  );
}