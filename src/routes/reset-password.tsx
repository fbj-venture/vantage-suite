import { useForm } from "@tanstack/react-form"
import { createFileRoute, Link, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { AuthPage } from "#/components/auth-page"
import { PasswordInput } from "#/components/password-input"
import { Button } from "#/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field"
import { NewPasswordSchema } from "#/lib/validators/new-password"
import { PASSWORD_RULES_HINT } from "#/lib/validators/password"
import { resetPassword } from "#/server/password-reset"
import { signOut } from "#/server/session"

// The emailed link comes back here as /reset-password?token=... , or ?error=INVALID_TOKEN when
// the link was already used or has expired.
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Choose a password | Vantage Suite" }] }),
  validateSearch: (
    search: Record<string, unknown>,
  ): { token?: string; error?: string; next?: "my-serving" } => ({
    token: typeof search.token === "string" && search.token ? search.token : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
    next: search.next === "my-serving" ? "my-serving" : undefined,
  }),
  component: ResetPassword,
})

function ResetPassword() {
  const { token, error } = Route.useSearch()

  if (!token || error) {
    return (
      <AuthPage title="Link not valid">
        <p className="text-center text-sm text-muted-foreground">
          This link has expired or has already been used. Request a new one to choose a password.
        </p>
        <Button asChild className="bg-blue-800 text-blue-50 hover:bg-blue-700">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthPage>
    )
  }

  return <ChoosePassword token={token} />
}

function ChoosePassword({ token }: { token: string }) {
  const router = useRouter()
  const { next } = Route.useSearch()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm({
    defaultValues: { password: "", confirmPassword: "" },
    // Checked on every change (and on submit), for both fields at once, so a mismatch shows or
    // clears as either one is edited.
    validators: { onChange: NewPasswordSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await resetPassword({ data: { token, password: value.password } })
      if (!result.ok) {
        setServerError(result.error)
        return
      }
      // They sign in with the new password next. This browser may still hold a session (an
      // admin's, say), and the login page would skip straight to the dashboard with it.
      try {
        await signOut()
      } finally {
        await router.invalidate()
        await router.navigate({ to: "/", search: { next }, replace: true })
        toast.success("Password saved. Sign in with your new password.")
      }
    },
  })

  return (
    <AuthPage title="Choose a password" description={PASSWORD_RULES_HINT}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
      >
        <FieldGroup>
          <form.Field name="password">
            {(field) => {
              const invalid = field.state.meta.isTouched && !field.state.meta.isValid
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={field.name}>New password</FieldLabel>
                  <PasswordInput
                    id={field.name}
                    name={field.name}
                    autoComplete="new-password"
                    visible={showPassword}
                    onVisibleChange={setShowPassword}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={invalid}
                  />
                  {invalid ? (
                    <FieldError errors={field.state.meta.errors} />
                  ) : (
                    <FieldDescription>
                      Use the show/hide button to check what you typed.
                    </FieldDescription>
                  )}
                </Field>
              )
            }}
          </form.Field>
          <form.Field name="confirmPassword">
            {(field) => {
              const invalid = field.state.meta.isTouched && !field.state.meta.isValid
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={field.name}>Confirm password</FieldLabel>
                  <PasswordInput
                    id={field.name}
                    name={field.name}
                    autoComplete="new-password"
                    visible={showPassword}
                    showToggle={false}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={invalid}
                  />
                  {invalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              )
            }}
          </form.Field>
          <Field>
            {serverError && (
              <FieldError>
                {serverError}{" "}
                <Link to="/forgot-password" className="underline">
                  Request a new link
                </Link>
              </FieldError>
            )}
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => (
                <Button
                  className="bg-blue-800 text-blue-50 hover:bg-blue-700"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving…" : "Save password"}
                </Button>
              )}
            </form.Subscribe>
          </Field>
        </FieldGroup>
      </form>
    </AuthPage>
  )
}
