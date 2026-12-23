# Learning design

**Goal:** a curious beginner can go from "what is a chip?" to explaining how sand, fabs, GPUs, data centers, models, agents and policy connect. Practitioners can go deeper without leaving the same page.

## Structure
- **Depth modes** (Beginner / Intermediate / Advanced) switch descriptions everywhere through `DepthText`. Advanced mode reveals equations and technical detail. The choice persists in localStorage.
- **Paths:**
  - 8 layer paths (L1–L8).
  - 8 journeys:
    - A: From sand to intelligence.
    - B: Inside a fab.
    - C: Inside an AI computer.
    - D: How a model learns.
    - E: AI becomes an agent.
    - F: Robots and autonomy.
    - G: Energy and sustainability.
    - H: Industry and governance.
  - A practitioner end-to-end path.
- **Lessons** (47): hook → objectives → short explanation paragraphs → a worked example → an embedded diagram or lab → recap → quiz → glossary terms and links to related entities and the atlas. Each lesson belongs to one domain plus optional subdomains, so atlas pages link back to it ("learn this").
- **Quizzes** (103 items): multiple choice, ordering (keyboard move-up and move-down buttons), matching and numeric with tolerance. Each option carries a "why" explanation, revealed after grading. Grading happens server-side, so answers are not in the page payload.
- **Mastery:** a lesson counts as mastered when every one of its quiz items has a recorded latest attempt and at least 80% of those latest attempts are correct.
- **Flashcards:** built from the glossary (142 terms) and use Leitner boxes with intervals of 0/1/3/7/14 days.
- **Labs and explainers** (21): manipulable models with visible assumptions and units. Each one answers a single question, such as "When is a matrix multiply memory-bound?"
- **Printing:** lessons have a print layout with source addresses and the quiz questions, without answers.
- **Resume:** the home page shows "Continue learning" from the guest state.

## Principles applied
- Concrete before abstract: hook and worked example first, then mechanism, then equation (advanced only). Layer panels add a one-line analogy.
- Misconceptions are handled in quiz feedback: every wrong option explains *why* it is wrong.
- Retrieval practice through quizzes and flashcards, with spaced repetition.
- Honesty about uncertainty: evidence badges are part of the lesson UI, not hidden on a separate page.
- Accessible by default: keyboard operation, text alternatives for every diagram, and reduced-motion support.

## Gaps
Lesson copy is an editorial draft. It has not been reviewed by subject-matter experts or tested with learners. Adaptive sequencing and an assessment-validity study are in the backlog.
