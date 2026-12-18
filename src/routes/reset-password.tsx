import { useForm } from "@tanstack/react-form"
import { createFileRoute, Link } from "@tanstack/react-router"
import { useState } from "react"

import { AuthPage } from "#/components/auth-page"
import { PasswordInput } from "#/components/password-input"
import { Button } from "#/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field"
import { NewPasswordSchema } from "#/lib/validators/new-password"
import { PASSWORD_RULES_HINT } from "#/lib/validators/password"
import { resetPassword } from "#/server/password-reset"

// The emailed link comes back here as /reset-password?token=... , or ?error=INVALID_TOKEN when
// the link was already used or has expired.
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Choose a password | Vantage Suite" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" && search.token ? search.token : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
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
  const [done, setDone] = useState(false)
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
      if (result.ok) {
        setDone(true)
        return
      }
      setServerError(result.error)
    },
  })

  if (done) {
    return (
      <AuthPage title="Password saved">
        <p className="text-center text-sm text-muted-foreground">
          Your password has been set and your email is verified. You can sign in now.
        </p>
        <Button asChild className="bg-blue-800 text-blue-50 hover:bg-blue-700">
          <Link to="/">Go to sign in</Link>
        </Button>
      </AuthPage>
    )
  }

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
