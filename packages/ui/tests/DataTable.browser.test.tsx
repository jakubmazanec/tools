import {describe, expect, test} from 'vitest';
import {render} from 'vitest-browser-react';
import {page} from 'vitest/browser';

import {createColumnHelper, DataTable, defaultTheme, ThemeProvider} from '../source/main.js';

type Person = {name: string; age: number};

let columnHelper = createColumnHelper<Person>();
let columns = [
  columnHelper.accessor('name', {header: 'Name'}),
  columnHelper.accessor('age', {header: 'Age'}),
];
let data = [
  {name: 'Bob', age: 30},
  {name: 'Alice', age: 25},
  {name: 'Carol', age: 40},
];

function getRows(container: HTMLElement) {
  return [...container.querySelectorAll('tbody tr')].map((row) => row.textContent);
}

describe(DataTable, () => {
  test('sorts rows by a column', async () => {
    let {container} = await render(
      <ThemeProvider theme={defaultTheme}>
        <DataTable clientSorting columns={columns} data={data} />
      </ThemeProvider>,
    );

    await page.getByRole('button', {name: 'Name'}).click();

    expect(getRows(container)).toEqual(['Alice25', 'Bob30', 'Carol40']);
  });

  test('filters rows by the search', async () => {
    let {container} = await render(
      <ThemeProvider theme={defaultTheme}>
        <DataTable clientSearch hideFilters columns={columns} data={data} />
      </ThemeProvider>,
    );

    await page.getByRole('textbox').fill('Carol');
    await page.getByRole('button', {name: 'Filter'}).click();

    expect(getRows(container)).toEqual(['Carol40']);
  });

  test('pages through rows', async () => {
    let {container} = await render(
      <ThemeProvider theme={defaultTheme}>
        <DataTable
          clientPagination
          columns={columns}
          data={Array.from({length: 51}, (_, index) => ({name: `Person ${index}`, age: index}))}
        />
      </ThemeProvider>,
    );

    expect(getRows(container)).toHaveLength(50);

    await page.getByRole('button', {name: 'Next page'}).click();

    expect(getRows(container)).toEqual(['Person 5050']);
  });
});
