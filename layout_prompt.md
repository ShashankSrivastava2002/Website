

## Goal

Make Experience and Projects read like a strong CV: company or project name,
title, dates, then short achievement bullets a recruiter understands without
clicking. Every bullet can optionally expand inline to show engineering detail,
as a bonus for curious readers, never as the only place a fact lives.

Move the 3D robot off the reading sections ( in a creative manner)

## Step 1: Robot placement

- Show the robot on **Home, About and Contact** only. Hide it on Experience and
  Projects (`lab` in code) at every width.
- Below 1100px show it on **Home only**. It must never appear partly hidden behind panels.
- On About, keep it a robot unless the owner input says otherwise. Remove the
  morph into the human character, the "TAP TO REVEAL" control and the related
  state in `page.tsx` if the morph is dropped.
- Remove the empty middle column the figure used on Experience and Projects.
  Those sections become one centred reading column, max width about 760px.
- Hide or fade the robot layer while those sections are current, without a
  visible jump. Respect reduced motion.
- Do not load or render 3D work for hidden sections that would cost frames.

## Step 2: Experience as CV-style entries

Replace the card grid, company rail and case-study dialog for Experience.

**Each company entry:**
- Title · City · Dates on one line
- One plain-English line describing the team's scope, if supported by content
- **Delhivery: 4–5 bullets. InteligenAI: 3–4 bullets.**
- Stack chips: max six, after the bullets

**Bullet writing rules:**
- One sentence, max about 25 words, starting with the result or outcome.
- Readable by a non-technical recruiter. Explain or avoid acronyms and internal
  names (MCP, RAG, NER, Bifrost, SOP); put precise terms in the details.
- Every bullet must make its point without being expanded.

**Suggested Delhivery and Inteligenai bullets** 
- From the existing points just make simple one liner bullet points describing the project well. 

Remove the "Emma" generative project from Experience.

## Step 3: Projects as the same entries

Same component as Experience. Each project:
- Name · Date · Type (Competition, Hackathon, Study)
- 2–3 bullets following the same writing rules
- Links: GitHub (only URLs that resolve; the VAE repo is `Vae_implementation`),
  demo if one exists. Show readable labels, never raw repo names such as
  `ass-evaluate`.
- Stack chips, max five

Order: JED Red-Team, Groot, VAE. Remove Code Converter and Object Semantic
Separator from the site entirely, including the converter's owner note in
`content.ts`.

## Step 4: Expandable bullets

Every bullet expands inline to show detail. It is optional: reading only the
bullets must lose nothing.

**Behaviour:**
- Every bullet in Experience and Projects is expandable, so behaviour is
  consistent. If a bullet has no detail content, write none rather than invent
  some; such bullets get no control.
- Only a small trailing control is clickable: a chevron with the visible text
  "Details". The bullet text itself is **not** clickable, so people can
  select and copy it.
- The control is a real `<button>` with `aria-expanded` and `aria-controls`.
  Enter and Space toggle it. Visible focus style.
- The detail opens directly below its bullet. No modal, no page jump.
- Several bullets may be open at once. The open/closed state is not persisted.
- Animate height and opacity in at most 200ms; instantly with reduced motion.
- With JavaScript off, the detail content still exists in the HTML (for
  example `hidden` attribute toggled by JS, or `<details>`), and printing
  shows bullets only.

**Detail content:**
- Reuse the existing `points`, leads, `hardPart` and notes from `content.ts`,
  minus `inferred` points.
- Show the schematic (`src/components/diagrams`) inside the detail when the
  area has one. Lazy-render it only when opened.
- Keep detail short: 2–5 sub-points or a short paragraph, plus the diagram.

**Data shape:** model each bullet in `content.ts` as
`{ text: string; detail?: { points?: RichText[]; diagram?: string; diagramAlt?: string } }`
and update TypeScript types and components accordingly. Delete the old card,
rail and dialog code for these two sections once nothing references it.

## Step 5: Visual spec

- Light palette and teal accent as now. Space Grotesk.
- Company and project names 22–24px, title/date line 15px muted, bullets 16px
  with 1.6 line height, detail text 15px. No visible text under 13px.
- Bullet markers in the accent colour. 32px between bullets is too much: use
  10–12px; 56px between entries; 96px between sections (56px on mobile).
- Dates in the right column on desktop, under the title on mobile.
- Full contrast for all entries. No greyed-out "inactive" state.
- Fix diagram labels to at least 12px with AA contrast.

## Step 6: Navigation and structure

- Nav labels: Experience, Projects (not Lab), About, Contact, plus CV.
- Keep the section ids working: old `#work` and `#lab` links must still land on
  the right section.
- Each section has an `h2`; companies and projects are `h3`.
- Update chat prompts and any code that referred to removed cards, dialogs or
  the old section names.

## Acceptance checklist

- [ ] Robot is never visible on Experience or Projects, at any width
- [ ] Below 1100px, robot appears on Home only and is never partly hidden
- [ ] Reading only bullets, a recruiter learns company, title, dates and
      achievements; nothing important exists only inside a detail
- [ ] Bullet text can be selected and copied without expanding anything
- [ ] Every Details control works with mouse, keyboard and screen reader
- [ ] No `inferred` content, Code Converter, Object Separator or Emma project
- [ ] Titles match the owner input everywhere in the repo, including the CV text
      if a new CV is supplied
- [ ] No horizontal overflow or overlaps at 360, 390, 768, 1024, 1280, 1470px
- [ ] `#work` and `#lab` deep links still work
- [ ] Build and type check pass; no console errors
- [ ] `git status` shows uncommitted changes only

## Final report

List changed and deleted files, every bullet as finally written, content omitted
for lack of confirmation, title mismatches found, test results, and anything not
tested. Do not claim a check passed unless you ran it.
