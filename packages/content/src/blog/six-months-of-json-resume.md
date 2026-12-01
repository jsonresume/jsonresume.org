---
title: Six months of JSON Resume
date: 2026-12-01
author: The JSON Resume Team
description: A new jsonresume.org, a resume without an account, an editor, 228 themes, schema 1.x additions, jobs from Hacker News, and JSON Resume for AI assistants.
---

The last six months were the busiest in JSON Resume's history. jsonresume.org is a new site, the registry and the homepage are one place, and you can now write, check and publish a resume without ever leaving it. Your GitHub gist still works exactly as before.

Here is what's new.

## Start without an account

[/start](/start) turns whatever you have into a JSON Resume: a PDF, a Word file, a LinkedIn export, pasted text, or even a scanned page or a photo of one. You check what was read, see it in a theme, and only then decide whether to save it. If you leave before signing up, your draft is still there when you come back.

## An editor, with history

Signed in, the [editor](/dashboard/editor) shows your resume beside a live preview in any theme. It also gives you:

- **Version history**, with who saved each version, a diff, and restore.
- **Versions for a job**, each at its own address: `/@you/frontend-engineer`.
- **An ATS check** whose every issue takes you straight to the field.
- **Private details.** Your email, phone or street address can stay off your public page, or the whole page can stay private while you keep using your account.
- **Older field names.** The editor offers to rename fields written with their pre-1.0 names.

If your resume lives in a gist, the editor saves to the gist, which stays the source of truth. Sign in with GitHub and your page is yours to manage.

## Themes and downloads

There are now [228 themes](/themes), each with its own page. Signed in, you can preview every one on your own resume and switch with one click. Any resume can be downloaded as a PDF (`/@you.pdf`, with an option to fit onto one page), a Word document (`/@you.docx`), a QR code, or RenderCV, besides JSON, YAML and text.

## The schema

The schema grew carefully, and only by adding to it, so every existing resume stays valid:

- **Locations** as a structured object.
- **Inline Markdown** in resume prose, rendered the same way by 44 core themes.
- **Career breaks** as work entries, and `work[].type` for how a role was held.
- **Languages and scales:** `meta.language` and `meta.translations` (one document per language), and language scales.
- **More detail:** richer publications, certificate IDs, references, a root `objective`, and a `custom` object for your own data.

Alongside it are a [job schema](/schema) and a company schema. The [specification](/spec) now has a conformance suite that every implementation can run. The Rust crate covers JSON Resume 1.x.

## Jobs

Every month's Hacker News "Who is hiring?" posts are on [/jobs](/jobs). Each post is read into a structured job, with its own page and one for each company hiring. Signed in, every job is judged against your resume: apply, stretch, skip or ruled out. An opt-in weekly email sends you the new ones worth applying for.

[Pathways](/dashboard/pathways) builds on the same data. It shows where people with resumes like yours went next, the skills between you and a role, and a plan to get there.

## For AI assistants and apps

jsonresume.org is now an [MCP server](/mcp), listed in the official MCP Registry. Claude, ChatGPT, Cursor, Codex and other assistants can connect, read your resume, edit a section, check it, match it to jobs, and more. Each connection asks for your permission first. An assistant or app can also suggest a change for you to accept instead of saving it.

For developers:

- **Sign-in for your app:** jsonresume.org is an OAuth and OpenID Connect provider.
- **Webhooks** tell your app when a resume changes.
- **Bulk reads:** an API key reads public resume files in bulk.
- **An [apps directory](/apps)** lists what people have built.
- **For AI:** `/llms.txt` describes the site.

## A monthly report

From today, if people read your resume last month, you get a short email early in the month: how many read it, and from where. One click stops it or changes it.

## For developers and theme authors

`resume-cli` is back and modernized ([docs](/cli)). It can:

- **import** a resume from a PDF, Word file, LinkedIn export or text;
- **audit** a resume for ATS-friendliness;
- **export** to Markdown and plain text;
- **validate** with errors that point at the exact path.

Theme authors get `@jsonresume/theme-kit`, `@jsonresume/types` and a scaffolder that generates a new theme.

## Thank you

[/contributors](/contributors) now credits all 1,720 people who have contributed to JSON Resume, with a link to what each of them did. Over 3,500 people's resumes are in [Explore](/explore).

If you have a `resume.json` in a gist, nothing changes: it is still at `jsonresume.org/@your-github-name`. If you don't have one yet, [start here](/start).

The JSON Resume Team
