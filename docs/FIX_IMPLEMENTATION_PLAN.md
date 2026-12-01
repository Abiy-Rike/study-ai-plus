# Study AI+ V2.0 — Feature Fix & Modernization Implementation Plan

This document details the architectural, UI/UX, and data flow fixes addressing the 7 requirements and 5 screenshots.

---

## 1. Requirement Breakdown & Affected Files

### Task 1: Quiz Generator Card Gallery & Top "Create Quiz" Button
- **File**: `src/components/quiz-gallery.tsx`, `src/app/(main)/quiz-session/new/page.tsx`, `src/lib/db/quizzes.ts`
- **Fix**:
  - Add a prominent `Create Quiz` button at the top header of Quiz Generator.
  - Display all generated quizzes as interactive cards with title, question count, creation date, and actions: "Take Quiz", "Review Questions", "Delete".
  - Allow creating a quiz directly from saved AI Summaries or from raw text/PDF/Word.

### Task 2: Permanent AI Summaries & Cross-Feature Reuse
- **File**: `src/app/(main)/knowledge-base/manage/page.tsx`, `src/app/(main)/knowledge-base/view/[id]/page.tsx`, `src/components/content-uploader.tsx`
- **Fix**:
  - Guarantee that all AI summaries generated are stored permanently in `db.summaries`.
  - Add cross-feature action buttons on each summary card:
    - "Generate Quiz" -> `/quiz-session/new?create=1&summaryId=[id]`
    - "Create Flashcards" -> `/flashcards?summaryId=[id]`
    - "Ask Mr Know" -> `/ask-mr-know/chat?kbId=[id]`
    - "Interactive Tutor" -> `/interactive-tutor/session?summaryId=[id]`
  - In Quiz Generator, add a "From Stored Summary" selector so any summary can generate a quiz in 1 click.

### Task 3: Code Wiz Session Layout Overhaul (Screenshot 1)
- **File**: `src/app/(main)/code-wiz/session/page.tsx`
- **Fix**:
  - Move "Code Wiz Session" title into a compact top header, removing the giant banner card that wasted screen space.
  - Increase the workable editor and AI output panel heights to `h-[50vh]` with dedicated scrollbars.
  - Relocate all action buttons (`Explain Code`, `Debug & Fix`, `Refactor`, `Practice Exercises`, `Save to Library`, `Download`) into a dedicated bottom toolbar with guaranteed z-index and click handlers.

### Task 4: Interactive Tutor Display Stage (Screenshot 2)
- **File**: `src/components/tutor-scene-display.tsx`, `src/app/(main)/interactive-tutor/session/page.tsx`
- **Fix**:
  - Reduce wasted title space in the interactive tutor card.
  - Make the presentation stage expansive and responsive (`min-h-[22rem] max-h-[36rem]`).
  - Render the educational explanation and concepts cleanly in the main body with full markdown and paragraph support.

### Task 5: Rename to "Completed Quizzes" (Screenshot 3)
- **File**: `src/app/(main)/history/page.tsx`, `src/components/layout/main-nav.tsx`
- **Fix**:
  - Rename page title from "Learning History & Records" to "Completed Quizzes".
  - Rename sidebar navigation link to "Completed Quizzes".
  - Rename tab to "Completed Quizzes".

### Task 6: Ask Mr Know Open Chat & Preconfigured Sources (Screenshot 4)
- **File**: `src/ai/flows/ask-mr-know-flow.ts`, `src/app/(main)/ask-mr-know/chat/page.tsx`
- **Fix**:
  - Update system prompt to allow ANY academic/programming question (e.g., "what is OOP") without refusing.
  - Add a study source selector dropdown in the chat header allowing students to preconfigure/attach any saved Summary, Quiz, Flashcard Deck, or study in General Tutor mode.

### Task 7: Dashboard "Review Now" Real-Time Sync (Screenshot 5)
- **File**: `src/app/(main)/dashboard/page.tsx`, `src/lib/db/repository.ts`
- **Fix**:
  - Update dashboard metrics dynamically on mount, route changes, window focus, and custom storage events.
  - Reflect the exact number of due flashcards accurately; hide or show "All caught up" when count is 0.
