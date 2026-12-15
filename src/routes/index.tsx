import { createFileRoute, redirect } from "@tanstack/react-router";
import { LoginForm } from "#/components/login-form.tsx";
import { getSessionUser } from "#/server/session";

export const Route = createFileRoute("/")({
  // Already signed in: skip the login page.
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: "/dashboard" });
  },
  component: Home,
});

function Home() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <LoginForm />
      </div>
    </div>
  );
}
