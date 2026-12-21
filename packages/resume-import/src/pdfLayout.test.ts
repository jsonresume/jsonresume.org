import { describe, expect, it } from 'vitest';
import { pageLines, type TextItem } from './pdfLayout';

/** An item of text at x, y, 10 points high, 6 points a character. */
const at = (str: string, x: number, y: number, height = 10): TextItem => ({
  str,
  x,
  y,
  width: str.length * 6,
  height,
});

/** Lines of a column, top down from y, 20 points apart. */
const column = (x: number, y: number, lines: string[]) =>
  lines.map((line, i) => at(line, x, y - i * 20));

describe('a PDF page in reading order', () => {
  it('reads a sidebar before the main column, even when drawn late', () => {
    const sidebar = column(40, 780, ['CONTACT', 'ada@example.com', 'SKILLS']);
    const list = column(40, 700, ['Go', 'Rust', 'SQL', 'Python']);
    const main = column(240, 790, [
      'Ada Lovelace',
      'Engineer',
      'WORK EXPERIENCE',
      'Analytical Engines',
      'Wrote the first program for the engine.',
      'Kept the notes the machine was built from.',
    ]);
    // The list is drawn after the main column, as a browser may paint it.
    const lines = pageLines([...sidebar, ...main, ...list]);
    expect(lines).toEqual([
      'CONTACT',
      'ada@example.com',
      'SKILLS',
      'Go',
      'Rust',
      'SQL',
      'Python',
      'Ada Lovelace',
      'Engineer',
      'WORK EXPERIENCE',
      'Analytical Engines',
      'Wrote the first program for the engine.',
      'Kept the notes the machine was built from.',
    ]);
  });

  it('keeps one column whole: dates at the right, full lines between', () => {
    const page = [
      at('Senior Engineer, Acme', 40, 700),
      at('2020 - 2024', 480, 700),
      at('Built the billing system used by two thousand people.', 40, 680),
      at('Engineer, Beta', 40, 660),
      at('2016 - 2019', 480, 660),
      at('Wrote the mobile app that the shops use every day.', 40, 640),
      at('Engineer, Gamma', 40, 620),
      at('2014 - 2016', 480, 620),
      at('Kept the warehouse software running through two moves.', 40, 600),
      at('Intern, Delta', 40, 580),
      at('2013 - 2014', 480, 580),
    ];
    expect(pageLines(page)).toEqual([
      'Senior Engineer, Acme 2020 - 2024',
      'Built the billing system used by two thousand people.',
      'Engineer, Beta 2016 - 2019',
      'Wrote the mobile app that the shops use every day.',
      'Engineer, Gamma 2014 - 2016',
      'Kept the warehouse software running through two moves.',
      'Intern, Delta 2013 - 2014',
    ]);
  });

  it('keeps dates in a margin beside their entry, as drawn', () => {
    const entries = ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon'];
    const page = entries.flatMap((name, i) => [
      at(`Engineer at ${name} Corporation Limited`, 150, 700 - i * 40),
      at(`${2020 - i * 2} - ${2022 - i * 2}`, 40, 701 - i * 40),
      at('Built and ran the systems.', 150, 680 - i * 40),
    ]);
    expect(pageLines(page).slice(0, 2)).toEqual([
      'Engineer at Acme Corporation Limited 2020 - 2022',
      'Built and ran the systems.',
    ]);
  });

  it('reads a header that spans the columns first', () => {
    const header = at(
      'Ada Lovelace, engineer and writer, who wrote the first program',
      40,
      800
    );
    const left = column(40, 760, [
      'Skills',
      'TypeScript',
      'PostgreSQL',
      'Kubernetes',
    ]);
    const right = column(240, 750, [
      'Experience',
      'Acme Corporation',
      'Beta Industries',
      'Gamma Labs',
    ]);
    expect(pageLines([...left, ...right, header])).toEqual([
      header.str,
      'Skills',
      'TypeScript',
      'PostgreSQL',
      'Kubernetes',
      'Experience',
      'Acme Corporation',
      'Beta Industries',
      'Gamma Labs',
    ]);
  });

  it('keeps spaces drawn as items, and puts a list marker first', () => {
    const page = [
      at('NOAH', 40, 700, 40),
      { ...at(' ', 40 + 24, 700, 0), width: 2 },
      at('FISCHER', 40 + 26, 700, 40),
      at('Manage 25 accounts.', 60, 600),
      at('▸', 45, 600),
    ];
    expect(pageLines(page)).toEqual(['NOAH FISCHER', '▸ Manage 25 accounts.']);
  });

  it('keeps a superscript on its line', () => {
    const page = [
      at('Ranked 1', 40, 700),
      at('st', 88, 704, 7),
      at('of 300 teams', 102, 700),
    ];
    expect(pageLines(page)).toEqual(['Ranked 1st of 300 teams']);
  });

  it('keeps a dash ending a left line in the left column', () => {
    const left = column(40, 705, [
      'Engineer 2019',
      'PostgreSQL',
      'Kubernetes',
      'Terraform',
    ]);
    const dash = at('–', 288, 705);
    const right = column(300, 700, [
      'Acme Corporation',
      'Beta Industries',
      'Gamma Labs',
      'Delta Group',
    ]);
    const lines = pageLines([
      ...left.slice(0, 1),
      dash,
      ...left.slice(1),
      ...right,
    ]);
    expect(lines.slice(0, 2)).toEqual(['Engineer 2019 –', 'PostgreSQL']);
    expect(lines[4]).toBe('Acme Corporation');
  });

  it("files a marker at the right column's edge in that column", () => {
    const left = column(40, 705, [
      'TypeScript',
      'PostgreSQL',
      'Kubernetes',
      'Terraform',
    ]);
    const right = column(306, 700, [
      'Acme Corporation',
      'Beta Industries',
      'Gamma Labs',
      'Delta Group',
    ]);
    // Drawn just after its item's text, as browsers draw list markers.
    const marker = { ...at('•', 300, 680), width: 0 };
    const lines = pageLines([
      ...left,
      ...right.slice(0, 2),
      marker,
      ...right.slice(2),
    ]);
    expect(lines).toEqual([
      'TypeScript',
      'PostgreSQL',
      'Kubernetes',
      'Terraform',
      'Acme Corporation',
      '• Beta Industries',
      'Gamma Labs',
      'Delta Group',
    ]);
  });

  it('reads text drawn twice on itself once', () => {
    const page = [
      at('Rachel Thompson', 66, 727, 36),
      at('Rachel Thompson', 66, 729, 36),
      at('Engineering Manager', 66, 690),
    ];
    expect(pageLines(page)).toEqual(['Rachel Thompson', 'Engineering Manager']);
  });

  it('puts the largest line on the first page first, with its headline', () => {
    const sidebar = column(40, 780, [
      'CONTACT',
      'noah@example.com',
      'LANGUAGES',
      'French',
    ]);
    const page = [
      ...sidebar,
      at('Noah Fischer', 240, 760, 28),
      at('ACCOUNT MANAGER', 240, 720, 18),
      ...column(240, 680, [
        'PROFILE',
        'I keep customers.',
        'EXPERIENCE',
        'Alpenstack',
      ]),
    ];
    expect(pageLines(page, true).slice(0, 3)).toEqual([
      'Noah Fischer',
      'ACCOUNT MANAGER',
      'CONTACT',
    ]);
    // Not on later pages, and not when no line stands out.
    expect(pageLines(page)[0]).toBe('CONTACT');
    const plain = column(40, 780, [
      'Ada Lovelace',
      'Engineer',
      'Experience',
      'Acme',
    ]);
    expect(pageLines(plain, true)).toEqual([
      'Ada Lovelace',
      'Engineer',
      'Experience',
      'Acme',
    ]);
  });

  it('moves no heading, title, stat or low line ahead of the name', () => {
    const body = column(40, 700, [
      'Built the billing system.',
      'Ran the team.',
      'Shipped weekly.',
      'Hired four people.',
    ]);
    const cases = [
      [at('Rachel Thompson', 40, 800, 14), at('PROFILE', 40, 770, 15), ...body],
      [
        at('Rachel Thompson', 40, 800, 14),
        at('Senior Engineer', 40, 770, 16),
        ...body,
      ],
      [at('Rachel Thompson', 40, 800, 14), at('98%', 40, 770, 22), ...body],
      [
        at('Rachel Thompson', 40, 800, 14),
        ...body,
        at('Acme Corp', 40, 500, 22),
      ],
    ];
    for (const page of cases)
      expect(pageLines(page, true)).toEqual(pageLines(page));
  });

  it('reads a split name left to right, and leaves a caption or company be', () => {
    const body = column(40, 700, [
      'Built the billing system.',
      'Ran the team.',
      'Shipped weekly.',
      'Hired four people.',
    ]);
    const split = [
      at('Thompson', 108, 760, 20),
      at('Rachel', 66, 760, 20),
      ...body,
    ];
    expect(pageLines(split, true)[0]).toBe('Rachel Thompson');
    const caption = [
      at('Rachel Thompson', 40, 740, 20),
      ...body,
      at('Lisbon Summit Keynote', 40, 600, 26),
      at('Last line.', 40, 338),
    ];
    expect(pageLines(caption, true)).toEqual(pageLines(caption));
    const company = [
      at('Rachel Thompson', 40, 760, 20),
      at('Acme Corp', 300, 760, 20),
      ...body,
    ];
    expect(pageLines(company, true)).toEqual(pageLines(company));
  });

  it('lifts a section heading drawn after its section, in its own column', () => {
    const jobs = column(45, 600, [
      'Senior Account Manager',
      'Alpenstack',
      'Feb 2021',
      'Data platform for banks.',
    ]);
    const page = [...jobs, at('EXPERIENCE', 45, 625, 12)];
    expect(pageLines(page)[0]).toBe('EXPERIENCE');
    // Not a heading, or a narrow column's heading beside the main one: as drawn.
    const late = [...jobs, at('Account Executive', 45, 625, 12)];
    expect(pageLines(late).at(-1)).toBe('Account Executive');
    const side = [...jobs, at('Skills', 431, 625, 12)];
    expect(pageLines(side).at(-1)).toBe('Skills');
  });

  it('lifts no heading across columns, past a footer or to the wrong line', () => {
    const footer = [
      at('Page 1 of 2', 45, 20),
      at('EXPERIENCE', 45, 720, 12),
      ...column(45, 700, ['Built things', 'Shipped more', 'Led people']),
    ];
    expect(pageLines(footer)).toEqual([
      'Page 1 of 2',
      'EXPERIENCE',
      'Built things',
      'Shipped more',
      'Led people',
    ]);
    const gap = [
      at('Acme Corp', 45, 700),
      at('Built things', 45, 680),
      at('Old job line', 45, 300),
      at('Go', 45, 460),
      at('Rust', 45, 440),
      at('SKILLS', 45, 480, 12),
    ];
    expect(pageLines(gap)).toEqual([
      'Acme Corp',
      'Built things',
      'Old job line',
      'SKILLS',
      'Go',
      'Rust',
    ]);
    const across = [
      at('Remote', 300, 660),
      ...column(45, 640, [
        'Acme Corp',
        'Built the thing',
        'Led a team',
        'Shipped it',
      ]),
      at('EDUCATION', 300, 690, 12),
      at('BSc Physics', 300, 670),
    ];
    expect(pageLines(across).slice(1, 5)).toEqual([
      'Acme Corp',
      'Built the thing',
      'Led a team',
      'Shipped it',
    ]);
  });

  it('reads a page drawn a letter at a time quickly', () => {
    const page = Array.from({ length: 120 }, (_, row) =>
      Array.from({ length: 160 }, (_, i) =>
        at('ab'[i % 2] ?? 'a', 40 + i * 3, 800 - row * 6, 5)
      )
    ).flat();
    const started = performance.now();
    expect(pageLines(page)).toHaveLength(120);
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
