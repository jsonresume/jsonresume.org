// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { THEME_USAGE_SOURCE } from '@jsonresume/theme-metadata';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { UsageNote } from './UsageNote';

afterEach(cleanup);

it('explains only the order chosen', () => {
  const { rerender, container } = render(<UsageNote sort={null} />);
  expect(screen.getByText(/passes the ATS check/)).toBeInTheDocument();
  expect(container).not.toHaveTextContent('public resumes');

  rerender(<UsageNote sort="usage" />);
  const population = THEME_USAGE_SOURCE.population.toLocaleString('en');
  expect(
    screen.getByText(
      new RegExp(`${population} public resumes, unchanged defaults included`)
    )
  ).toBeInTheDocument();

  rerender(<UsageNote sort="chosen" />);
  expect(
    screen.getByText(/leaving out unchanged defaults/)
  ).toBeInTheDocument();

  rerender(<UsageNote sort="name" />);
  expect(container).toBeEmptyDOMElement();
});
