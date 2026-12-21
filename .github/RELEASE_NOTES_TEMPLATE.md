# KotoLog release notes template

Use this as the starting point for `WHATS-NEW.md` after the release changes have
been merged into `staging` and the user has approved the draft.

```markdown
### ✨ Update Besar KotoLog v{{VERSION}}!

{{INTRODUCTION: Explain the user-facing value of this release in one or two sentences.}}

**Yang baru di versi ini:**

* 📝 **{{FEATURE_TITLE_1}}** — {{Describe a user-facing benefit supported by the merged changes.}}
* ⏳ **{{FEATURE_TITLE_2}}** — {{Describe a user-facing benefit supported by the merged changes.}}
* 📱 **{{FEATURE_TITLE_3}}** — {{Describe a user-facing benefit supported by the merged changes.}}

> **Cara pasang:** Download APK di bagian **Assets** di bawah, buka di HP Android kamu, dan lanjutkan sesi imersimu.
```

Before release, replace every placeholder, remove the draft marker from
`WHATS-NEW.md`, and ensure the notes name the exact version from `package.json`.

## Update `README.md` in the same approved change

When the release notes are approved, update these README items to the same
version:

- Version badge text and its `alt` text.
- Download button URL and badge/alt text, using
  `https://github.com/nopaleinhere/kotolog/releases/download/v{{VERSION}}/kotolog-v{{VERSION}}-release.apk`.
- The APK filename and release-tag URL under `## Cara Pasang`.
- User-facing feature descriptions that are made outdated by the approved
  release highlights; keep changes limited to affected sections.

The production workflow checks the version badge, APK download URL, filename,
and release-tag URL against `package.json` before it publishes.
