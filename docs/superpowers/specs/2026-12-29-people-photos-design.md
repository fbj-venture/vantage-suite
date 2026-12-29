# People: photos of people, and leaving households

Issue #86.

## Photos

- Upload, Replace and Remove on the person's page. A People editor may do this for anyone, and each
  person with People access for their own record. The server enforces this.
- Any JPEG, PNG or WebP may be chosen. The browser crops it to a square about its middle, shows a
  preview, and resizes it to at most 800 × 800.
- The full photo is in the private file storage. The person's record holds its storage key, not a
  URL: a fresh link is made each time it is read.
- A 128 × 128 thumbnail is held, base64 encoded, in a second new column on the person.
- The server checks the type, size and shape of both.
- The full photo shows on the person's page. Thumbnails show in People search results, recently
  viewed, birthdays, anniversaries and household members. Without a photo, the person icon.
- Photos appear only inside People: never in Serving, Admin or emails. This applies to everyone, so
  children need no special case. Parental consent is handled outside the app.
- Replacing or removing a photo deletes the old file.

## Households

A "Remove from household" button beside "Move" takes the person out of that household. They may
belong to none.

## Recent people

Clicking the edit button on the search, skill search or recent people card adds the person to recent
people, or moves them to the top, as choosing a search result does.

## Birthdays and anniversaries

The badge is in the danger colour when the date is today, and a warning colour (amber) when it is one
to three days ahead. Other days are plain.

## Not included

Drag-to-adjust cropping, and importing photos from Planning Center.

## Testing

Test first: who may change a photo, the image checks, the cropping, and replacing and removing
files.
