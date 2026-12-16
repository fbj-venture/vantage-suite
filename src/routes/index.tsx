import { LoginForm } from "#/components/login-form.tsx";
import { getSessionUser } from "#/server/session";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  // Already signed in: skip the login page.
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: "/dashboard" });
  },
  component: Home,
});

function Home() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <a
            href="https://venturechurch.co.za"
            target="_blank"
            className="flex items-center gap-2 font-medium "
          >
            <img src="/church-logo.svg" alt="" className="size-8" />
            <p className="pt-2 text-blue-950 hover:text-blue-900">Venture Church</p>
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <img src="/login-art.svg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  );
}
