# Publish guides to Wiki.js

> Direct publishing supports **Wiki.js 2.x** and has experimental support for
> the [Wiki.js 3 Vega API](https://github.com/requarks/wiki/tree/05fe49577224753bb25750de564ddf4c4d802dcf/server/graph).

StepForge can publish a guide as a Wiki.js page, with its screenshots uploaded
to the wiki. Publishing the same guide again updates that page, so its address
never changes.

If you'd rather upload by hand, **Export → Wiki.js** still makes a Markdown
file and a folder of screenshots.

## Publish directly to Wiki.js 3

[Connect your wiki](#connect-your-wiki), then choose **Share → Publish to Wiki.js**.
StepForge detects the version automatically and uses Wiki.js 3 Markdown
for direct publishing. You don't need to export a file or enter a site ID.
If you upgraded a connected Wiki.js 2 site, sign out and reconnect first.

- Use a test wiki and a non-sensitive guide first. Vega is in development.
  Check access to drafts and uploaded images separately, including as a
  signed-out visitor. A draft can have publicly accessible screenshots.
- Use the site address, such as `https://wiki.example.com`. The proxy must
  allow POST requests to `/_graphql`, including multipart uploads. StepForge
  resolves the site by hostname, as the Wiki.js editor does.
- Prefer username and password. StepForge also accepts API keys on builds
  that support them. Some Vega builds can reject keys during authentication.
- Use an ASCII page path and choose a new page or an existing Markdown page.
  StepForge won't convert a page from another editor. To schedule a page,
  enter **both** dates. Leave both blank to publish immediately.
- StepForge uses a separate asset folder starting with `sf` for each page
  and language. Identical images in that folder are reused. Changed images
  get new names, so older revisions retain their screenshots. If publishing
  stops after an upload, those files can remain on the wiki.

## Export a Markdown file for Wiki.js 3

Choose **Export → Wiki.js** and turn on **Use Wiki.js 3 Markdown**.
StepForge adds IDs such as `{#step-2}` to linked headings. This keeps step
links and the optional contents list working when the wiki disables raw HTML.

Set **Wiki asset folder** to the folder where you will upload the images,
such as `/guides/images`. Upload the exported screenshots there and paste
the Markdown into the page editor. Leave **Add page metadata** off when
pasting. The metadata is for file-based sync.

This option targets the [Vega Markdown renderer](https://github.com/requarks/wiki/blob/vega/server/renderers/markdown.mjs).
Wiki.js 3 is in development and its behavior may change.

## Connect your wiki

1. Open **Settings → Accounts → Publishing → Wiki.js**.
2. Type your wiki's address, such as `wiki.example.com`, and choose
   **Continue**. You can also paste the address of any page on the wiki.
3. Sign in with one of these:
   - **Your username and password**, the ones you use on the wiki's own
     sign-in page. If the wiki has more than one way to sign in with a
     password (for example its own accounts and your company directory),
     choose which under **Sign in with**. If your account uses
     [two-step verification](#two-step-verification), StepForge then asks
     for a code.
   - **An [API key](#api-keys)**. Paste it in and choose **Connect**.

StepForge stores your password or API key encrypted with your operating
system's credential store. With a password, StepForge signs in again by itself
whenever Wiki.js needs it to.

Use an API key instead of a password when:

- the wiki only offers single sign-on (for example Microsoft, Google or Okta).
  StepForge says so after **Continue**;
- Wiki.js asks you to change your password, or to set up two-step
  verification. StepForge can't complete those steps; do them on the wiki in
  your browser, or use an API key.

## Two-step verification

If your account uses two-step verification, signing in takes your password
and then the 6-digit code from your authenticator app:

1. Enter your username and password and choose **Sign in**.
2. StepForge shows a **Verification code** field. Enter the code your app
   shows now and choose **Verify**.

You don't need a code each time you publish. StepForge keeps your Wiki.js
session encrypted like your password. Wiki.js 2 renews it while you use it.
Wiki.js 3 may ask for a new code when its token expires.

StepForge asks for a code again when Wiki.js has ended your session, for
example on Wiki.js 2 after about two weeks without publishing, or if an administrator
signed you out. **Publish to Wiki.js** then asks for the code and carries on,
and **Settings → Accounts → Publishing → Wiki.js** shows a code field.

If the wiki requires two-step verification and you haven't set it up yet, set
it up on the wiki in your browser first, then sign in here.

## API keys

On Wiki.js 2, API keys are made by a Wiki.js administrator, and act for a group of users
rather than a person.

1. Sign in to the wiki as an administrator and open **Administration → API
   Access**. (StepForge's **Open API Access on your wiki** link goes there.)
2. If API access is off, turn it on first.
3. Choose **New API Key**. Name it `StepForge`, choose when it expires, and
   give it full access or a group that can write pages and upload files
   (`write:pages` and `write:assets`) where your guides go.
4. Copy the key. Wiki.js only shows it once.
5. Paste it into **Settings → Accounts → Publishing → Wiki.js** in StepForge.

When the key expires or is revoked, publishing says Wiki.js didn't accept it:
make a new one, then **Sign out** and connect again with it.

## Publish a guide

Choose **Share → Publish to Wiki.js** in the editor, or **Publish to
Wiki.js** from a guide's menu in the library. Then check:

- **Path**: where the page goes, such as `guides/reset-a-password`. It
  starts as `guides/` (or the last folder you published to) followed by the
  guide's title. Use letters, numbers, dashes and underscores, with `/`
  between folders. Wiki.js keeps a few first words for itself, such as `login`
  or a language code like `en`.
- **Title**: the page title. It starts as the guide's title, with its
  [placeholders](GETTING_STARTED.md) filled in.
- **Language**: the page's language code. It starts as the one in
  [Settings](#publishing-settings), `en` unless you changed it.
- **Visibility**: **Published** or **Not published**. On Wiki.js 2, a page that isn't
  published is saved on the wiki, but only people who can edit pages there can
  open it. Readers see Wiki.js's "unauthorized" page until it's published,
  from StepForge or with the **Published** switch in the page's properties on
  the wiki.
- **Publishing period** (optional, for a published page): **Visible from** and
  **Visible until** dates. Wiki.js 3 requires both dates for a schedule.
  On Wiki.js 2, outside them the page behaves as if it isn't
  published; Wiki.js hides it from the start of the **Visible until** day, and
  checks the dates each time someone opens the page.
- **Tags**: separated by commas, such as `how-to, vpn`. They're added to the
  page's tags; tags added on the wiki stay.

Choose **Publish**. When it's done, StepForge shows the page's link, and says
when the page isn't published.

Before anything is sent, StepForge checks the guide's screenshots for private
details and blurs what it finds ([how](GETTING_STARTED.md#find-private-details)).
Choose **Review** to check the blurs.

The page is written in Markdown. On Wiki.js 2, its screenshots go in a
folder with the same path as the page (for example
`guides/reset-a-password/step-001.png`), so step titles never end up in file
names.

### Publishing again

StepForge remembers each guide's page, so publishing again updates the same
page and links to the latest screenshots. Wiki.js keeps the old version in the page's
history.

If someone edited the page on the wiki since you last published it, StepForge
asks first and shows the edit time and author when available: "This page was edited on the
wiki by Jane Doe on Oct 20 since you last published. Publishing will replace
those edits."

- **Open page** shows the page in your browser, so you can see the edits
  (the page's history lists them). The question stays open.
- **Publish anyway** replaces the page with the guide.
- **Cancel** keeps the wiki's version.

StepForge also asks before replacing a page it didn't publish from this
guide. Tags added to the page on the wiki are kept when it's updated.

Publishing again starts with the visibility, publishing period and tags the
guide was last published with, not the settings for new pages. Change them in
the dialog to publish a page that wasn't published, or to take one down
without deleting it. Pages published with StepForge before these choices
existed start as **Published**.

## Publishing settings

**Settings → Accounts → Publishing → Wiki.js → Publishing** sets what **Publish to
Wiki.js** starts with for a guide that hasn't been published yet:

- **New pages**: **Not published** (the default) or **Published**. With
  **Not published**, StepForge saves a draft. Check your wiki's access rules
  before uploading sensitive content.
- **Tags for new pages**: tags to add to every new page, separated by commas.
- **Language for new pages**: the language code new pages start with, such as
  `en` or `pt-br`.

You can still change all of these in the dialog each time you publish.

## Permissions

To publish, your account (or the API key's group) needs to be allowed to write
pages and upload files (`write:pages` and `write:assets`) at the page's path.
For Wiki.js 3, allow page reads, folder creation and asset access in the
separate screenshot folder as well. If publishing says you don't have permission, ask your wiki administrator to
check your group's permissions and page rules in **Administration → Groups**.

Wiki.js limits the size of uploaded files (5 MB by default). If a screenshot is
larger, an administrator can raise the limit.

## Sign out

**Sign out** removes the saved password or API key from this computer. Pages
you published stay on the wiki. To cut off an API key completely, revoke it in
**Administration → API Access**.
