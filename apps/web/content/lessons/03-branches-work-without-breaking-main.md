---
id: l3
order: 3
title: Branches: work without breaking main
summary: Make your changes on a branch so main always works.
minutes: 10
---

## Why branches? {#l3s1}

`main` is the version everyone trusts. A branch is your own copy where you can experiment safely.

## Create a branch {#l3s2}

Name it after what you're doing, like `fix/typo-in-readme`.

```command
git switch -c fix/typo-in-readme
```

## Check where you are {#l3s3}

The branch with a `*` is the one you're on.

```command
git branch
```
