---
description: Verify staging deploy and fix code if needed
agent: check-deployment
---

Check deployment for $ARGUMENTS.

Watch the deploy GHA run, check RO kubectl health, diagnose failures, fix code in the repo if needed, then propose e2e and wait for my confirm before running it.