import { useForm } from "@tanstack/react-form"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { PersonalFields, type PersonalForm } from "./person-edit-details-tab"

vi.mock("./person-edit.fn", () => ({}))
vi.mock("./person-edit-controls", () => ({ useEditControls: () => ({}) }))

function Fields({ isActive }: { isActive: boolean }) {
  const form = useForm({
    defaultValues: {
      gender: "",
      isChild: false,
      isActive,
      isAttendee: false,
      medicalNotes: "",
    },
  })
  return <PersonalFields form={form as unknown as PersonalForm} canEditMedicalNotes={false} />
}

/** The Attendee switch's own tag. */
const attendee = (isActive: boolean) =>
  renderToStaticMarkup(<Fields isActive={isActive} />).match(
    /<button[^>]*id="isAttendee"[^>]*>/,
  )![0]

describe("the Attendee switch", () => {
  it("cannot be turned on for an inactive person", () => {
    expect(attendee(false)).toContain('disabled=""')
  })

  it("works for an active one", () => {
    expect(attendee(true)).not.toContain('disabled=""')
  })
})
