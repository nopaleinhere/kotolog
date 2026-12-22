# Datadog Android crash reporting

KotoLog uses Datadog's Android SDK only to report Android JVM and NDK crashes.
Automatic view tracking, user interactions, long tasks, non-fatal ANRs,
anonymous user tracking, and Datadog SDK telemetry are disabled. Fatal ANRs may
be reported on Android 11+ by the OS exit-reason API. KotoLog does not attach
profile names, immersion titles, notes, or custom user attributes.

The integration remains disabled until both configuration values are supplied:

- `DATADOG_CLIENT_TOKEN`
- `DATADOG_RUM_APPLICATION_ID`

## Create the Datadog application

1. In Datadog US5, create an Android application under **Error Tracking >
   Settings > Browser and Mobile**.
2. Record the generated RUM application ID and client token.
3. Use the same Datadog US5 site (`https://us5.datadoghq.com`) for the app.

Use the Datadog **client token**, not an API key. The client token is embedded
in the app binary by design; an API key must never be embedded in the app.

## Configure builds

Add the two values above as secrets only in the GitHub Actions `production`
environment. Datadog crash reporting is enabled only in production release
builds; development and debug builds remain disabled even if values are present.

If using Doppler, store the values only in the `prd` config and sync them to the
GitHub Actions `production` environment. Do not add them to `development` or
commit them.

For a local production release build, set both environment variables before
running Gradle. If neither value is set, the app logs that Datadog crash
reporting is disabled and continues to start normally. If only one value is
set, startup logs an explicit configuration error and continues with crash
reporting disabled.

Crash reports include technical exception details such as stack traces and
exception messages. Avoid placing user-generated text or personal data in
exception messages.

The Android release build currently has code minification disabled, so the
Datadog Gradle mapping-upload plugin is not needed. If minification is enabled
later, configure symbol/mapping upload before relying on deobfuscated reports.
