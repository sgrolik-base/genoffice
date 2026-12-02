# GenOffice Presenter: custom standalone build

This fork adds temporary live presentation overlays and selective private-note emphasis.
Overlay text, shapes, pen and highlighter marks last for the current show only;
they do not modify the PPTX. Deliberate notes emphasis is saved in PPTX notes.
The upstream code remains Apache-2.0; LICENSE, NOTICE and generated third-party
notices travel with the custom app. This is an unsigned custom build, not an
official Genspark release.

## Build

Use Windows x64, Node >=22.12 and npm >=10. Install dependencies once with
`npm ci`. From the repository root:

```powershell
powershell -NoProfile -File scripts/build-presenter.ps1 -UpstreamTag v0.13.886 -Revision 1
```

The wrapper runs slides and PPTX-engine tests and typechecks, builds only the
standalone slides workspace, generates notices, and packages a ZIP plus
`win-unpacked`. `-Target dir` skips ZIP compression. It does not build the suite,
Sheets Rust engine or official installer. Downloading Electron/build tools may
require network access. No icon asset is provided: the binary retains the generic
Electron icon. Version metadata identifies `genoffice-presenter`, product
`GenOffice Presenter`, executable `GenOfficePresenter.exe`, app ID
`cz.sgrolik.genoffice.presenter`. Electron derives a separate userData directory
from the custom app identity (normally `%APPDATA%/GenOffice Presenter`). No file associations,
protocol handlers or upstream update feed are registered.

Each build gets a new directory under `release/presenter/`. `manifest.json`
records checks, upstream tag/SHA, custom SHA, dirty status and SHA256 hashes of
all packaged files. A dirty source build is labeled as such; commit it before
publishing or running the update wrapper. `FAILED.json` means it is not an
installable verified build. Test/build evidence does not establish visible UI
or real external-display behavior.

## Explicit per-user install

Use the complete build directory, not only the ZIP. Inspect its manifest first:

```powershell
powershell -NoProfile -File scripts/install-presenter.ps1 -BuildDirectory 'C:\path\to\release\presenter\version-build' -Launch
```

The installer verifies the recorded hashes, copies the unpacked app to a new
version directory inside `C:\Users\s.grolik\AppData\Local\Programs\GenOfficePresenter`,
and creates the user's `GenOffice Presenter` Start menu shortcut. It does not
request administrator rights, replace the official suite, claim PPTX defaults,
stop running processes, or delete an earlier build. The optional launch removes
inherited `CLAUDE_CODE*`, `ELECTRON_RUN_AS_NODE` and `GENOFFICE_USER_DATA` overrides.
If Windows/MDM blocks execution, stop and report the block; do not bypass it.
There is no NSIS installer, unattended installation or scheduled updater.

For rollback, open the older version's executable or run this install command
against its preserved build directory to repoint the custom shortcut. Exit only
the custom app before manually removing its version directory. Its user data
is independent from the official suite and is not removed automatically.

## Manual upstream update

Commit the current custom changes first. Select an explicit stable upstream tag:

```powershell
powershell -NoProfile -File scripts/update-presenter.ps1 -Tag v0.13.887 -Revision 1
```

The tag above is an example, not a claim that the release exists. The command
requires a clean `custom/*` branch and the official public HTTPS `upstream`
remote. It unshallows an initial shallow clone when necessary, fetches the
explicit tag without force, creates `custom/upgrade-<tag>-<timestamp>` from the
current custom branch, and merges the tag. Merge conflicts or any failed check
stop the command; inspect `git status` on the retained upgrade branch. Resolve
the merge deliberately or switch back to the original branch when safe. The
script never resets, deletes branches, rewrites remotes, publishes or installs.
Successful builds still require the separate explicit install command and UI
verification. Keep previous build directories for rollback. There is no polling,
daemon, scheduled task or automatic release selection.
