# Release signing keys

Public halves of the keys that sign alvidaa releases. `./alvidaa update` accepts
a release signed by either one.

- `main.pub` signs every release.
- `backup.pub` is for emergencies. Its private key is kept offline, and signs the
  release that replaces `main.pub` if the main key is lost or stolen.

Create keys with [`scripts/new-release-key.sh`](../../../scripts/new-release-key.sh)
and sign with [`scripts/sign-release.sh`](../../../scripts/sign-release.sh).
Private keys never go in the repository or on GitHub.
