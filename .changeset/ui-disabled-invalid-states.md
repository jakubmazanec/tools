---
'@jakubmazanec/ui': patch
---

BREAKING: Fixed various bugs and inconsistencies.

- Disabled controls now look and behave consistently.
- `disabled` and `invalid` are no longer theme variants.
- Controls inside a disabled `Fieldset`, `Field` or `RadioGroup` are now disabled too; `Field`,
  `CheckboxField` and `RadioField` got a `disabled` prop.
- `Input`, `Textarea`, `Checkbox` and `RadioGroup` got an `invalid` prop. Invalid controls,
  including those with Conform errors, now show a danger border.
- A disabled `Button` with a custom `as`, e.g. a link, can no longer be focused, clicked or opened.
- `Button` types now accept function children.
- The `Input` clear button now works in a controlled `Input`, keeps the focus in the input and is
  hidden when the `Input` is disabled.
- `Checkbox` inside a `CheckboxField` with `name` now respects `checked` and `onChange`.
- The `Listbox` filter text is no longer submitted with the form.
