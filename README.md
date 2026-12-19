# Strongly Connected Components

**Live:** https://professor-jeff.github.io/scc-explorer/

A single-file, in-browser exercise for COMP 220. Students get a random
directed graph and put its vertices into groups, one group per strongly
connected component: select vertices (in the picture or the panel) and make a
group, drag chips between groups, undo, start over. **Submit** produces a link
that records the graph, the student's name, the final groups and every step
with timing; opening it plays the answer back (step, scrub, play).

## Links

All state lives in the URL hash.

| Purpose | Link |
| --- | --- |
| Practice (random graph, Check and Show answer available) | `https://professor-jeff.github.io/scc-explorer/` |
| Exam, same graph for everyone | `…/#s=FINAL-A&n=10&lock=1` |
| Exam, a different graph per student (random code `r` assigned on first open) | `…/#s=FINAL-A&n=10&lock=1&per=1` |

Parameters: `s` seed, `n` vertices (3–16), `lock=1` exam mode (asks for a
name, hides New graph / **Seal (`z`).** Every link with answers carries a keyed checksum over all
the other fields (graph, name, every step and its timing, submit time).
Playback shows a red "edited after it was created" warning when it fails, and
the editing page refuses to load hand-typed answers (it would otherwise
re-seal them). It keeps honest people honest; the key is in the page, so
someone who reads the code can forge it. Playback also notes links without
`lock=1` (practice-mode links).

**Saved work (exam links).** Inside a Canvas iframe a reload or moving
between quiz questions reloads the original link, so exam work is also kept
in the browser's localStorage (`scc_work|seed|n|lock|per`) and restored when
the bare exam link opens again, with a "Not you? Start fresh" button for
shared lab computers.

Check / Show answer), `per=1` per-student graph,
`t0` start time (ms, base 36; set on first open, kept through reloads), `name`, `a` action log, `z` seal, `p=1` playback, `at` submit time (ms, base 36).

Action log: `<seconds since previous step><op><payload>` joined by `_`:
`n3.5.7` new group, `m2:3.5` move into group 2 (`mx:` = unassign), `d2`
dissolve group 2, `r` start over, `u` undo, `e` end self-test.

Check names, under each wrong group, the move that fixes it ("💡 Perhaps
you should move 2 out of group A?", "drag 3 into group C?", "merge group B
into group A?"), like the dojos' practice hints.

Check / Show answer / grading are offered only for practice seeds (six
lowercase letters/digits, no `lock`/`per`). For any other seed they need the
instructor key (footer "instructor" link); the page stores only its SHA-256.

## Test me (self-test)

Practice pages have a **Test me** button: a fresh random graph with
`test=1`. Check, Show answer, the condensed views, demo links and the 💡
hints stay hidden until the student presses **End test** (grouping is never
"finished" on its own; the button warns if vertices are still unassigned).
Then a **test report** shows the exam-style score (SCCs identified exactly),
time, undos / dissolves / start overs, and the Check lines with their hints;
the answer views come back for a review. End test is logged (`e`) and is
skipped by Undo.

Exam protection does not depend on hiding this: answers are offered only for
practice seeds (six lowercase letters/digits) or with the key, and exam
seeds like `F26-FINAL-1` never qualify. **Never use a six-character
lowercase seed for an exam**: deleting `lock=1` would turn it into a
practice graph. A Test me link submitted as an exam answer is flagged red
in the grader (*not exam*, *self-test*). Like `r` and `t0`, `test` is added
to the seal only when present, so older links keep their seals and adding
or removing `test=1` by hand breaks the seal.

## Demo links

`#demo=1&s=<seed>&n=<n>&dz=<seal>` plays a **correct answer** that the page
computes itself: one new group per SCC, starting each time from the lowest
unassigned vertex. Each step is shown click by click: a pointer selects each
member (it lights up as selected), then clicks **＋ New group**. A narration
line explains why the group is one SCC (the start vertex reaches every member
and each reaches it back) and names a vertex that is left out and why
(reached but can't get back, or the other way round). It autoplays (Slow /
Normal / Fast); the step list is hidden. The **Demo link…** button (next to
Show answer: practice graphs, or with the instructor key) makes one for the
graph on screen. Demo links reveal the answer, so they are refused (falling
back to the plain exercise) when edited, when they carry `lock`/`per`, or
when a non-practice seed has no valid `dz` (keyed in `scc-core.js`,
honest-people-honest). The click-by-click display and speed control also apply
to ordinary playback of submitted links.

## Deploying

Edit `index.html` and push to `main`. GitHub Pages redeploys within about a minute.

## Files

- `index.html`: the exercise. Views: Show answer → Condensed graph (true
  SCCs as a DAG); Condense my groups / student's groups (each group as one
  node; cycles between groups and groups that aren't strongly connected in
  red; follows the playback slider; gated like Check).
   The name is asked for only at Submit, in an
  inline box (no pop-ups).
- `scc-core.js`: shared logic (graph generator, SCCs, step replay, seal,
  grading, condensed-view drawing) used by both pages, so they always agree.
- `grade.html` (local only, not in this repository): batch grader (instructor key required). Drop in the Canvas
  quiz's Student Analysis CSV (Quiz Statistics → Student Analysis) or paste
  links; get one row per student with score, points, mistakes, time, steps
  a "Groups condensed" thumbnail (click to enlarge; cycle and not-strongly-connected counts also in the CSV), and flags (edited, not exam, wrong code/variant, name mismatch, duplicate
  link/graph/steps, too fast, late), plus a CSV download. Nothing is uploaded.
  Sending scores to Canvas: browsers block github.io from writing to Canvas, so
  a bookmarklet ("SCC → Canvas", drag from section 4) does it on the quiz page
  with the instructor's session. Tick rows in the Post column, Copy grades for
  Canvas, open the quiz, click the bookmark, paste, Review (read-only), Post.
  Each score goes to the essay answer containing that exact link (matched by
  its seal) on the student's latest finished attempt, via the Quiz Submissions
  API; already-scored answers are skipped unless overwrite is ticked.
- Canvas clock checks (the page is client-side, so a determined student can
  forge a link; these catch the careless ways): the CSV's `submitted` time is
  Canvas's own, and a link whose submit time is more than 5 min later is
  flagged red ("link made … after the Canvas submit"). The bookmarklet's
  Review also checks each link's start and submit times against that
  attempt's `started_at`/`finished_at` (±5 min for device clocks) and does
  not post rows outside it. Re-drag the bookmarklet after updating the grader.
  (KS Dojo's "same as built-in run" and "even timing" flags are not used here:
  a clean answer is one step per group, about 4 steps, which the "too fast"
  flag already covers, and is too short to judge timing.)
