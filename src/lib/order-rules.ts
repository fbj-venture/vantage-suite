export const KIND_NAME_MAX = 40
export const SONG_TITLE_MAX = 120
export const SONG_AUTHOR_MAX = 120
export const URL_MAX = 500
export const ITEM_TEXT_MAX = 2000
export const ITEM_NOTES_MAX = 500

/** Whether text is a web address. Only these are stored, as they are shown as links. */
export function isWebUrl(text: string) {
  if (!/^https?:\/\//i.test(text)) return false
  try {
    return new URL(text).hostname !== ""
  } catch {
    return false
  }
}

/** A text field of a submitted form, trimmed. */
export function formText(form: FormData, key: string) {
  const value = form.get(key)
  return typeof value === "string" ? value.trim() : ""
}
