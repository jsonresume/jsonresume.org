import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SignUpPage } from './SignUpPage';
import { brokenRule, sentUsername, typedUsername } from './typedUsername';

describe('typedUsername', () => {
  it('makes dots, underscores and spaces hyphens as they are typed', () => {
    expect(typedUsername('Jane.Doe')).toBe('jane-doe');
    expect(typedUsername('jane_doe')).toBe('jane-doe');
    expect(typedUsername('  jane doe')).toBe('jane-doe');
    expect(typedUsername('jane. ')).toBe('jane-');
    expect(typedUsername('ada-lovelace')).toBe('ada-lovelace');
  });

  it('sends a name without a hyphen at either end', () => {
    expect(sentUsername('jane. ')).toBe('jane');
    expect(sentUsername('_jane_')).toBe('jane');
  });

  it('names the rule a refused name broke, never the name', () => {
    expect(brokenRule('jane@example.com')).toBe('email');
    expect(brokenRule('x'.repeat(40))).toBe('too_long');
    expect(brokenRule('jané')).toBe('other_character');
    expect(brokenRule('jane--doe')).toBe('double_hyphen');
    expect(brokenRule('-jane')).toBe('edge_hyphen');
  });
});

describe('the sign-up username field', () => {
  it('turns "Jane.Doe" into "jane-doe" while typing', () => {
    render(<SignUpPage signInLink={null} />);
    const input = screen.getByLabelText(/Username/);
    fireEvent.change(input, { target: { value: 'Jane.Doe' } });
    expect(input).toHaveValue('jane-doe');
    expect(screen.queryByText(/single hyphens/)).toBeNull();
  });
});
