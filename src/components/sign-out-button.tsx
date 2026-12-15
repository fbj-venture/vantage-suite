import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { signOut } from "#/server/session";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);
    try {
      await signOut();
    } finally {
      // Reload route data so guards see the cleared session, then leave.
      await router.invalidate();
      await router.navigate({ to: "/" });
      setPending(false);
    }
  }

  return (
    <Button variant="outline" onClick={() => void handleSignOut()} disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
