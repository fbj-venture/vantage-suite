import { createFileRoute, redirect } from "@tanstack/react-router";

import { SignOutButton } from "#/components/sign-out-button";
import { getSessionUser } from "#/server/session";

export const Route = createFileRoute("/dashboard")({
  // Route guard: runs on the server for direct loads and on navigation, before the page renders.
  beforeLoad: async () => {
    const user = await getSessionUser();
    if (!user) throw redirect({ to: "/" });
    return { user };
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { user } = Route.useRouteContext();
  return (
    <div className="flex items-center justify-between p-6">
      <p>Signed in as {user.email}</p>
      <SignOutButton />
    </div>
  );
}
