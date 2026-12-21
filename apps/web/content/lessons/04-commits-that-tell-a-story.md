---
id: l4
order: 4
title: Commits that tell a story
summary: Small commits with clear messages make reviewers happy.
minutes: 12
---

## Stage your change {#l4s1}

Staging chooses which changes go into the next commit.

```command
git add README.md
```

## Write a good message {#l4s2}

Use the imperative mood and say *why*: `Fix typo in setup steps` beats `changes`.

```command
git commit -m "Fix typo in setup steps"
```

## One idea per commit {#l4s3}

If your message needs the word *and*, it's probably two commits.
