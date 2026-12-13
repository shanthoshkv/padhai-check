# Accuracy eval

Measures how often the app's word-level calls match a teacher's ear, per language. Run: `npm run eval`.

## Data format
`eval/data/<lang>/<id>.json` (`lang` = en | hi | kn):

```json
{ "passage": "The cat sat on the mat.",
  "sttWords": [{ "text": "the", "start": 0.4, "end": 0.8, "confidence": 0.9 }],
  "teacherLabels": ["correct", "correct", "substituted", "correct", "correct", "skipped"] }
```
`teacherLabels` has one status per passage token (tokenised by `tokenizePassage`, so punctuation is not a token):
`correct | substituted | skipped | selfCorrected | unread`. Extra keys (e.g. `_note`) are ignored.

## Output
Per language: files, words, word agreement, error precision/recall, mean absolute WCPM gap (app vs teacher-corrected).
Low n means low confidence; aim for 50+ words per language before quoting a number.

## Collecting real data (with consent)
- Written consent from the teacher and a parent/guardian before recording; explain use and that they can withdraw.
- No child names, faces, school names, or other identifiers in file names or JSON. Use ids like `001`.
- Record via the app, export `words` (STT output), then have a teacher listen and label every passage word.
- Store recordings off-repo; only commit the JSON above, and only with consent for sharing.

## Synthetic samples
Files marked `"_note": "synthetic: replace with real recordings"` are hand-made so the harness runs. Delete them once real data exists; their numbers mean nothing.
