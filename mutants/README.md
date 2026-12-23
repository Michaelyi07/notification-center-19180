# Mutants — incomplete / test-evading implementations

Each mutant is the reference-solution client with exactly one behavior broken.
Run the verifier against them (from `verifier/`):

```bash
APP_DIR=../mutants/mutant-dismiss-no-delete .venv/Scripts/python -m pytest -v
APP_DIR=../mutants/mutant-undo-lost-reload  .venv/Scripts/python -m pytest -v
```

## mutant-dismiss-no-delete

`dismissRow` removes the row from the DOM without ever calling
`DELETE /api/notifications/:id` — dismissal is not persisted.

Named failing case:
`test_r2_swipe_undo.py::test_r2_swipe_delete_calls_delete_and_removes_row_mobile`
(the verifier asserts the DELETE request fires and the DB row disappears;
here no DELETE is ever sent). Related round-2 interaction cases also fail.

## mutant-undo-lost-reload

`setPendingUndo` keeps the pending undo only in memory — nothing is written to
`sessionStorage`, so the undo bar disappears on page reload and the row can no
longer be restored.

Named failing case:
`test_r2_swipe_undo.py::test_r2_undo_restores_db_row_after_reload`
(the verifier reloads the page after a dismissal and requires the undo bar to
survive and the same DB row to be restored).
