---
id: l2
order: 2
title: Clone a repo and look around
summary: Download a project to your laptop and find your way around it.
minutes: 10
---

## Clone the sandbox {#l2s1}

Cloning copies the repository, with its whole history, to your machine.

```command
git clone https://github.com/codeladder-sandbox/playground.git
```

## See the history {#l2s2}

Each line is a commit: an id, an author and a message.

```command
git log --oneline -5
```

## Read the README first {#l2s3}

The README tells you what the project does and how to run it. Always start there.
