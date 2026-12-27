import { revalidateLogic, useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { Link, useRouter, useSearch } from "@tanstack/react-router"
import { cn } from "cn"
import { useState } from "react"

import type { SignInInput } from "#/server/sign-in"
import { signIn, SignInSchema } from "#/server/sign-in"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export function LoginForm({ className, ...props }: React.ComponentProps<"form">) {
  const router = useRouter()
  const { next } = useSearch({ from: "/" })
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: { email: "", password: "" } satisfies SignInInput,
    // Validate on submit first, then re-validate as the user edits.
    validationLogic: revalidateLogic({ mode: "submit", modeAfterSubmission: "change" }),
    validators: { onDynamic: SignInSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await signIn({ data: value })
      if (result.ok) {
        // Drop any permissions and preferences cached from an earlier session in this tab, so the
        // dashboard loads this sign-in's from the server.
        queryClient.removeQueries({ queryKey: ["permissions"] })
        await router.navigate({ to: next ? "/serving/my-serving" : "/dashboard" })
        return
      }
      setServerError(result.error)
    },
  })

  return (
    <form
      className={cn("flex flex-col gap-6", className)}
      noValidate
      {...props}
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-4xl mb-4 font-bold text-blue-600">Vantage Login</h1>
          <p className="text-sm text-muted-foreground">
            Please enter your email and password to login
          </p>
        </div>
        <form.Field name="email">
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                <Input
                  id={field.name}
                  name={field.name}
                  type="email"
                  autoComplete="username"
                  placeholder="m@example.com"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={invalid}
                />
                {invalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            )
          }}
        </form.Field>
        <form.Field name="password">
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <div className="flex items-center">
                  <FieldLabel htmlFor={field.name}>Password</FieldLabel>
                  <Link to="/forgot-password" className="ml-auto text-sm">
                    <p className=" text-blue-600 hover:text-blue-500">Forgot your password?</p>
                  </Link>
                </div>
                <Input
                  id={field.name}
                  name={field.name}
                  type="password"
                  autoComplete="current-password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={invalid}
                />
                {invalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            )
          }}
        </form.Field>
        <Field>
          {serverError && <FieldError>{serverError}</FieldError>}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Signing in…" : "Login"}
              </Button>
            )}
          </form.Subscribe>
        </Field>
        <FieldSeparator></FieldSeparator>
      </FieldGroup>
    </form>
  )
}
