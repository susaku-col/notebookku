# Merge the education studio and VoiceStudio

## Product changes
- Make `app-blueprint-guide-main` the application foundation and replace the blank home screen with the five-stage Indonesian education-video studio described in its source.
- Bring VoiceStudio into the narration workflow: voice profile/design choices, recording and audio upload, playback, and scene-linked narration management.
- Include the VoiceStudio Python model package and its license files as a separate source package; do not run it inside the web app.
- Keep model generation clearly unavailable until a compatible Python/GPU service is connected; the uploaded VoiceStudio archive contains model code, not a deployable service or credentials.

## Migration and verification
- Preserve the target project's pinned TanStack versions while bringing over compatible application dependencies and code.
- Enable Lovable Cloud for private accounts, saved projects, and media storage; migrate the source schema, with prior records and users pending because no exports were supplied.
- Keep secrets out of the repository, implement the application workflow, and verify key studio steps, build logs, and applicable tests.
- Record the migration ledger and architecture decisions, and leave the real VoiceStudio inference service and any missing source records as explicit follow-up actions.