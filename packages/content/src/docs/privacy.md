---
title: Privacy policy
description: What jsonresume.org keeps about you, why, who helps us run it, how long it's kept, and how to see, change or delete it.
---

_Last updated 20 December 2026._

JSON Resume is an open-source project, and jsonresume.org is run by its maintainers. This policy covers jsonresume.org, its API and its MCP server (the connection that lets apps such as ChatGPT and Claude use your account). We keep only what the site needs to work, we don't sell data, and we don't show ads.

## What we keep, and why

**Your account.** Your email address, your username, and your password stored as a one-way hash (never the password itself). If you sign in with GitHub: your GitHub user id, login and avatar URL, and the GitHub access token GitHub gives us, encrypted, with the permissions you granted (your profile, your email and, if you allow it, your gists). We use these to sign you in and to read and save your resume gist.

**Your resume.** The resume you save here, or a copy of your `resume.json` gist, refreshed when your page is visited. Your resume is published at `jsonresume.org/@username` once your account is confirmed: it's meant to be public, so don't put anything in it you wouldn't share. If you keep a public `resume.json` gist on GitHub, its page at `jsonresume.org/@your-github-login` works without an account. Public resumes are listed in [Explore](/explore), where anyone can search them by name, headline, place and skills; an account can take its resume out.

**Who reads your resume.** When someone views a resume page, we record the page or format read, the theme, the time, how long the page was visible and how far down it was read, the site they came from, their country (from Cloudflare), and their device type and browser. Visitors are counted with a hash that changes every day. We don't set cookies for this and don't store IP addresses. These numbers are shown only to the resume's owner. Owners viewing their own page aren't counted. Resume pages load most of their theme's fonts and libraries from our server, not from Google Fonts or other public CDNs, so those services aren't told who reads a resume; a photo in a resume still loads from where it's hosted.

**How the site is used.** To learn which pages and features help people, the site (not resume pages) sends page views, clicks and errors to PostHog, with your country (from Cloudflare); on job pages, also whether you copied an email address, a link or other text, never the text itself. When you're signed in, these, and what you do with your account through the site, the API or an app (signing up, saving your resume, making a key, connecting an app, which MCP tool an app called and which app called it), are tied to your account's id and username, never your email or resume. PostHog runs here without cookies or anything stored in your browser: like our resume statistics, it counts visitors with a hash that changes every day. It doesn't record your screen, and it sends nothing when your browser asks sites not to track you (Do Not Track). Deleting your account doesn't reach into PostHog's history; [email us](mailto:thomasalwyndavis@gmail.com) and we'll delete it there too.

**Feedback.** Now and then, after you've looked around, the site asks one short question in a small card in the corner (never on resume pages, and never while you're signing in or editing). If you answer, we keep the face you picked, anything you choose to write, the page you were on and, if you're signed in, your account. What you write stays in our own database; PostHog only counts what happened to the card (shown, answered, commented on, skipped, closed, left open with how long, or a send that failed), with the face, the part of the site, whether you opened it yourself or it was shown again, and whether you ticked the reply box. Your browser remembers that you answered or closed it, so it isn't asked again; nothing else is kept there. The Feedback link at the foot of every page opens it whenever you like. After you import a resume on /start, the preview also asks whether we read it right, with the same faces and optional comment; it's kept the same way as the card's answers. If you're signed in and tick "You can email me about this", someone from the project may reply by hand to your account's email; otherwise we never write to you about it. An app you connect can send feedback for you only when you ask it to. Deleting your account deletes your feedback.

**Jobs.** Job posts come from public Hacker News "Who is hiring?" threads. When you use jobs matched to your resume, the text of your resume is sent to OpenAI to make an embedding (a list of numbers describing it), which we keep, keyed by a hash of that text, so we don't need to send it again. To judge how well each job fits you, the text of your resume (without references) is sent to OpenAI with the job posts; we keep each job's score, the role that fits and a one-line reason, keyed by a hash of your resume, for 60 days. We also keep what you mark about jobs (interested, maybe, applied, not for me), any note or reason you give, where you made the mark and the decision we showed you then; what you tell us you want from a job (pay, where you'll work, industries, skills, your direction), with each change to it; and the decision we made on each job for you, so we can check our decisions against yours. If you turn on the weekly jobs email (it is off unless you do), we email you jobs that fit on Mondays and keep which jobs we sent you, so none is sent twice; every email has a link that turns it off.

**Career paths.** When you save your resume, or open your dashboard, its text is sent to OpenAI to read what each entry shows (its kind of role and level, and its skills, each with a short quote of your own words) and the resume's main strengths. Your job titles are sent too, to sort them into kinds of role. We keep these readings keyed by a hash of the resume, not by your account, and delete them once they haven't been used for 60 days; the job titles are kept on their own, without who wrote them. When you ask the Pathways copilot something, your messages, and what it looks up in your account to answer, are sent to OpenAI; we don't keep the conversation. Plans you save in Pathways are kept with your account.

**Importing a resume.** When you import a resume (a PDF, a Word document, a photo or screenshot, or pasted text), what it says is sent to OpenAI to turn it into JSON Resume: its text, or for a scan, photo or screenshot the file itself. A LinkedIn data export is read here and sent nowhere. We don't keep the file or its text: we keep a hash of it, when it was imported and how long reading took, and for 30 days the resume read from it, so the same file isn't read twice.

**Apps and keys.** For each app you connect (MCP clients such as ChatGPT or Claude) and each API key you make: its name, when it was made and last used, and a one-way hash of the key or token. We never keep keys or tokens in a form we could read back.

**Signing in.** A cookie keeps you signed in, another tells the site you are (so it can show the right buttons), and a short-lived one protects signing in with GitHub. No tracking or advertising cookies.

**Server logs.** Our servers log requests, including IP addresses, for security and to find problems. These logs are kept for at most 30 days.

## Who helps us run it

- **OVH** hosts our server and database, in Canada.
- **Cloudflare** carries traffic to the site and stores our database backups.
- **GitHub** signs you in when you choose it, and holds your gist.
- **OpenAI** reads job posts to tidy them, reads resumes you import, reads resumes to judge how jobs fit them and to map career paths, answers the Pathways copilot, and makes embeddings of resumes for matching. OpenAI doesn't use API data to train its models.
- **Resend** sends our emails: account emails (confirming your address, resetting your password, a welcome, a reminder if your page is still empty), the monthly report of who read your resume, and, if you turn it on, the weekly jobs email.
- **PostHog** counts how the site is used, in the United States.

They process data only to provide those services to us.

## How long we keep it

Your account and everything in it are kept until you delete your account. Deleting it (in [Settings](/dashboard/settings)) removes your account, saved resume, reader statistics, job marks, keys and connected apps at once, and frees your username. Job fits and career readings are kept by a hash of the resume rather than by account, so they go on their own: job fits 60 days after they were made, career readings 60 days after they were last used. Accounts whose email address is never confirmed are deleted after 7 days, or after 30 days if a resume was saved in them. Database backups are kept for 30 days, so deleted data is gone from them within 30 days too. Copies of gist resumes shown without an account are refreshed from GitHub and go when the gist goes.

## Your choices

- See and download your resume at any time (`/@username.pdf`, `.docx`, `.json`, `.yaml`, `.txt`, `.md` or `.rendercv`), and edit it in the [editor](/dashboard/editor).
- Take your resume out of [Explore](/explore), the public search of resumes, in [Settings](/dashboard/settings#explore). Your page stays public either way.
- Disconnect apps and revoke API keys in [Settings](/dashboard/settings).
- Revoke our GitHub access in your GitHub settings, under Applications.
- Delete your account in [Settings](/dashboard/settings).
- Ask what we hold about you, or anything else about privacy, by email at [thomasalwyndavis@gmail.com](mailto:thomasalwyndavis@gmail.com). For questions that needn't be private, [GitHub](https://github.com/jsonresume/jsonresume.org/issues) or [Discord](https://discord.gg/GTZtn8pTXC) work too.

## Children

jsonresume.org isn't meant for children under 13, and we don't knowingly collect their data.

## Changes

When this policy changes, we'll update it here and change the date at the top. The history of every change is in our [public repository](https://github.com/jsonresume/jsonresume.org).
