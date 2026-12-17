# Library lunch texts

One shared text each day, chosen from a Google Sheet and sent by MacroDroid on your phone.

The site shows today's message, the full list, and the numbers that will receive it. It does not send SMS. MacroDroid keeps the schedule you already use, reads today's payload from a script on the sheet, and texts each number.

A missed day moves on. After the last message, the list starts over.

## Sheet

The live spreadsheet is [Library lunch](https://docs.google.com/spreadsheets/d/1ZCqAVDprxSWNnJGzHRjzAf6wW4gQNVS-mQ6kBO-g7eo/edit). Row 1 is the header. Data starts on row 2.

**Messages:** `message`, optional `active`. A blank active cell is included. `no`, `false`, `0`, or `n` skips the row.

**Phones:** `phone`, optional `name`, optional `active`, with the same skip rule. Format `phone` as plain text. Duplicate numbers are texted once, using the first cell.

**Settings:** `key` and `value`.

- `anchorDate` (required, `YYYY-MM-DD`, typed as plain text). That date sends the first message.
- `timezone` (optional, default `America/Denver`).
- `days` (optional, default `all`). Set `weekdays` to send Monday through Friday only. Weekends send nothing, and Monday continues with the next message.

If `anchorDate` is missing, nothing is texted.

## Clasp

The Apps Script project id is `179lvnOV0LZlqDzSi53XE9AzMc9Za2K40-vzrB1F5f2BV9bQTwpvW4X3n`.

After any change to `apps-script/`, push it:

```bash
npx clasp login
npm run script:push
```

`clasp login` is once per machine. It writes `~/.clasprc.json`. Do not commit that file. `npm run script:push` runs `clasp push --force`. If a web app deployment already exists, redeploy it so the phone runs the new version.

## Script

The phone cannot sign in to this site. A private site would answer MacroDroid with a sign-in page, so the phone calls a Google Apps Script attached to the spreadsheet instead.

1. In the sheet, open **Extensions → Apps Script**. The code is pushed there with clasp.
2. If the editor is empty, paste [`apps-script/Code.gs`](apps-script/Code.gs) and save.
3. In Project Settings, add a script property named `LUNCH_TOKEN`. Pick a long random value.
4. **Deploy → New deployment → Web app.** Execute as **Me**. Who has access: **Anyone**.
5. Copy the URL that ends in `/exec`.

Apps Script cannot read a custom header, so the token is the `token` query parameter. After later edits, deploy a new version.

The site and the script use the same day rule. With anchor `2026-12-16` and three messages, `2026-12-18` selects the third. With `days` set to `weekdays`, Saturday `2026-12-19` sends nothing and Monday `2026-12-21` sends the first message again.

## Connect the site

The published app reads these from [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets):

- `LUNCH_SCRIPT_URL` — the `/exec` URL
- `LUNCH_SCRIPT_TOKEN` — the same value as `LUNCH_TOKEN`

Until both are set, the site shows labeled sample notes and 555 numbers.

To run it on your own computer:

```bash
npm install
npm run dev
```

The dev server is [http://127.0.0.1:4327](http://127.0.0.1:4327). Put the two variables in `.env.local` if you want the local server to read your sheet. `.env.local` stays on that computer. The published app does not see it.

```bash
npm test
npm run lint
npm run build
```

## MacroDroid

Import [`public/Library_Lunch_Texts.macro`](public/Library_Lunch_Texts.macro). The site also offers that file on Setup. The phone has to be on at noon, and MacroDroid needs JSON Parse and Iterate Dictionary/Array.

1. Import the file.
2. In the macro's local variables, set `lunch_token` to the same value as the script property `LUNCH_TOKEN`.
3. `lunch_url` is the web app address that ends in `/exec`. Change it if you deploy a new URL.
4. Allow SMS when Android asks. On a phone with two SIMs, open the Send SMS action and pick the SIM.
5. Run it once with a single test number before the full list.

The macro reads today's payload, texts `{lv=lunch[message]}` to each number in `phones`, and waits 2 seconds between texts. `skip: true` sends nothing and stays quiet. An empty phone list stays quiet. A notification appears only when the HTTP status is not 200 or `ok` is false.

The Send SMS action asks MacroDroid to save each text in the messaging app. Current MacroDroid builds ignore that option, so a test may not show up as a conversation. The MacroDroid log still records each number.
