import {describe, expect, test} from 'vitest';
import {render} from 'vitest-browser-react';

import {
  Checkbox,
  Combobox,
  defaultTheme,
  Form,
  Listbox,
  Radio,
  RadioGroup,
  ThemeProvider,
} from '../source/main.js';

describe(Form, () => {
  test('submits the values of its controls', async () => {
    let {container} = await render(
      <ThemeProvider theme={defaultTheme}>
        <Form>
          <Checkbox checked aria-label="Agree" name="agree" />
          <RadioGroup aria-label="Priority" defaultValue="high" name="priority">
            <Radio aria-label="High" value="high" />
          </RadioGroup>
          <Listbox defaultValue="done" items={[{value: 'done', label: 'Done'}]} name="status" />
          <Combobox
            defaultValue="apples"
            items={[{value: 'apples', label: 'Apples'}]}
            name="fruit"
          />
        </Form>
      </ThemeProvider>,
    );
    let form = container.querySelector('form');

    expect(form && Object.fromEntries(new FormData(form))).toEqual({
      agree: 'on',
      priority: 'high',
      status: 'done',
      fruit: 'apples',
    });
  });
});
