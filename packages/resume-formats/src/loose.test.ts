import { describe, expect, it } from 'vitest';
import { withSchemaNames } from './loose';
import { asJsonResume } from './reactive';

describe('a resume written without the schema names', () => {
  it('leaves a schema resume as it is, the same object', () => {
    const resume = {
      basics: { name: 'Ada', summary: 'Writes programs.' },
      work: [{ name: 'Engines', company: 'Engines', position: 'Programmer' }],
      education: [{ institution: 'Home', gpa: '4.0' }],
      projects: [{ name: 'Notes', summary: 'On the engine' }],
    };
    expect(withSchemaNames(resume)).toBe(resume);
  });

  it('reads chatbot-style sections, entries, dates and contact details', () => {
    const loose = {
      personal_information: {
        name: 'Grace Hopper',
        title: 'Admiral',
        location: 'Arlington, VA',
        contact: { email: 'grace@example.com', phone: '555-0100' },
      },
      summary: 'Compilers and COBOL.',
      professional_experience: [
        {
          organization: 'US Navy',
          role: 'Officer',
          duration: 'Dec 1943 – Aug 1986',
          responsibilities: ['Led the Mark I programming team'],
        },
      ],
      education: [
        {
          institution: 'Yale',
          degree: 'PhD',
          field: 'Mathematics',
          year: '1934',
        },
      ],
      certifications: [{ title: 'Commission', issuer: 'Navy', year: 1943 }],
      personal_interests: ['Clocks'],
    };
    expect(asJsonResume(loose)).toMatchObject({
      basics: {
        name: 'Grace Hopper',
        label: 'Admiral',
        email: 'grace@example.com',
        phone: '555-0100',
        location: { city: 'Arlington, VA' },
        summary: 'Compilers and COBOL.',
      },
      work: [
        {
          name: 'US Navy',
          position: 'Officer',
          startDate: '1943-12',
          endDate: '1986-08',
          highlights: ['Led the Mark I programming team'],
        },
      ],
      education: [{ studyType: 'PhD', area: 'Mathematics', endDate: '1934' }],
      certificates: [{ name: 'Commission', issuer: 'Navy', date: '1943' }],
      interests: [{ name: 'Clocks' }],
    });
  });

  it('never replaces what the schema names already hold', () => {
    const resume = {
      basics: { name: 'Ada', summary: 'Mine' },
      summary: 'Not this',
      work: [{ name: 'Kept', position: 'Kept', role: 'Not this' }],
      experience: [{ company: 'Not this either' }],
    };
    const read = withSchemaNames(resume);
    expect(read['basics']).toEqual({ name: 'Ada', summary: 'Mine' });
    expect(read['work']).toEqual(resume.work);
  });

  it('writes dates from other names as the schema does, or leaves them out', () => {
    const read = withSchemaNames({
      education_and_training: [
        { institution: 'Uni', completion_date: '08/2020' },
        { institution: 'Night school', completion_date: 'someday' },
      ],
    });
    expect(read['education']).toEqual([
      { institution: 'Uni', completion_date: '08/2020', endDate: '2020-08' },
      { institution: 'Night school', completion_date: 'someday' },
    ]);
  });

  it('reads a school year range, and leaves text list items as they are', () => {
    const read = withSchemaNames({
      education: [{ institution: 'Uni', years: '2015-2019' }, 'Night classes'],
    });
    expect(read['education']).toEqual([
      {
        institution: 'Uni',
        years: '2015-2019',
        startDate: '2015',
        endDate: '2019',
      },
      'Night classes',
    ]);
  });
});

describe('a resume wrapped by an export', () => {
  it('is read from inside { data }, and a schema resume is left as it is', () => {
    const wrapped = {
      export_type: 'resume',
      schema_version: '2',
      warnings: [{ field: 'x', message: 'y' }],
      data: {
        contact: { full_name: 'Grace Hopper', phone: '555-0100' },
        summary: 'Compilers.',
        experience: [{ company: 'Navy', role: 'Officer' }],
      },
    };
    expect(asJsonResume(wrapped)).toMatchObject({
      basics: {
        name: 'Grace Hopper',
        phone: '555-0100',
        summary: 'Compilers.',
      },
      work: [{ company: 'Navy', position: 'Officer' }],
    });
    const schema = {
      basics: { name: 'Ada' },
      data: { basics: { name: 'Not this' } },
    };
    expect(asJsonResume(schema)).toBe(schema);
  });
});

describe('what is left as the schema means it', () => {
  it('never shows a top-level objective as the summary', () => {
    const read = withSchemaNames({
      basics: { name: 'Ada' },
      objective: 'Lead a data team',
      work: [{ name: 'Engines' }],
    });
    expect(read['basics']).toEqual({ name: 'Ada' });
  });

  it("reads a school's single full date as when it ended", () => {
    const read = withSchemaNames({
      education: [{ institution: 'Uni', year: '2020-05-01' }],
    });
    expect(read['education']).toEqual([
      { institution: 'Uni', year: '2020-05-01', endDate: '2020-05-01' },
    ]);
  });
});
