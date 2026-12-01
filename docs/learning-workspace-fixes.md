# Study AI+ learning workspace fixes

## Quiz Generator and Completed Quizzes
Open Quiz Generator to a gallery of saved quizzes with Create Quiz above the cards. Save generated questions before starting a quiz so students can reopen it after a refresh. Keep completed attempts and scores on the history page under Completed Quizzes.

## Saved study material
Save successful summaries in the student's local IndexedDB library. Offer saved material when creating another activity so students can reuse a summary without a second generation request. In Ask Mr Know, allow students to select a document, quiz or flashcard deck before chatting. Allow general questions with or without a selected source.

## Session layout
Place the Code Wiz title in a compact top header. Give the code and result their own readable panels and keep the action buttons below them in normal page flow. Use a compact Interactive Tutor heading and a larger lesson display that can expand for longer content and stack on small screens.

## Dashboard review reminder
Derive the due count and review destination from the student's saved flashcards and current review schedule. Update the notification after reviews, edits and deletions, and hide it when no cards are due.

## Acceptance checks
Create a quiz, reload the gallery and open the saved questions. Select a saved summary for another activity. Open a general chat and a chat with saved material. Check the tutor display and Code Wiz controls at desktop and narrow widths. Review a due card and verify the dashboard reflects the new schedule.

## Verification

The browser checks used an isolated Chrome profile and mocked AI responses. They covered generating a quiz from a stored summary, reopening the quiz from its card, and displaying a tutor-generated quiz in the same gallery. A saved summary opened after reload. Ask Mr Know preselected the linked summary and offered general chat, quizzes and flashcard decks.

At 390 px and 1440 px widths, the Code Wiz toolbar accepted pointer input and the Interactive Tutor showed its lesson text and quiz control. Explain Code displayed a returned explanation. Reviewing a due card in a second tab removed the notification from the open dashboard.

Quizzes and summaries persist across reloads in this browser profile. Clearing site data removes local records.
