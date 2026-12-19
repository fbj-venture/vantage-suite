import { revalidateLogic, useForm } from "@tanstack/react-form"
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeftIcon } from "lucide-react"
import { useState } from "react"

import { AuthPage } from "#/components/auth-page"
import { Button } from "#/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field"
import { Input } from "#/components/ui/input"
import {
  requestPasswordReset,
  RequestResetSchema,
  type RequestResetInput,
} from "#/server/password-reset"

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Forgot password | Vantage Suite" }] }),
  component: ForgotPassword,
})

function BackToSignIn() {
  return (
    <Link to="/" className="inline-flex items-center gap-1.5 self-start text-sm mt-3">
      <ArrowLeftIcon className="size-4" />
      <span className=" text-blue-700 hover:text-blue-600">Back to sign in</span>
    </Link>
  )
}

function ForgotPassword() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: { email: "" } satisfies RequestResetInput,
    validationLogic: revalidateLogic({ mode: "submit", modeAfterSubmission: "change" }),
    validators: { onDynamic: RequestResetSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await requestPasswordReset({ data: value })
      if (result.ok) {
        setSentTo(value.email)
        return
      }
      setServerError(result.error)
    },
  })

  if (sentTo) {
    return (
      <AuthPage title="Check your email">
        <p className="text-center text-sm text-muted-foreground">
          If there is an account for <strong className="text-foreground">{sentTo}</strong>, we have
          sent a link for choosing a password. It works once and expires in an hour.
        </p>
        <BackToSignIn />
      </AuthPage>
    )
  }

  return (
    <AuthPage
      title="Forgot password"
      description="Enter your email address and we will send you a link to choose a new password."
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
      >
        <FieldGroup>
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
                    onChange={(event) => field.handleChange(event.target.value)}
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
                <Button
                  className="bg-blue-700 text-blue-50 hover:bg-blue-600"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Sending…" : "Send link"}
                </Button>
              )}
            </form.Subscribe>
            <BackToSignIn />
          </Field>
        </FieldGroup>
      </form>
    </AuthPage>
  )
}
