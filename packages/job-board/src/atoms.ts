import { optionParam, textParam } from '@repo/url-state';
import { Atom } from 'effect/reactivity';
import { type JobFilters, readFilters } from './filters';

/**
 * The filters as strings, each kept in the URL (?q=, ?where=, ?level=,
 * ?pay=, ?in= for the country someone lives in).
 */
export const jobQueryAtom = Atom.make('');
export const jobWhereAtom = Atom.make<string | null>(null);
export const jobSeniorityAtom = Atom.make<string | null>(null);
export const jobPayAtom = Atom.make<string | null>(null);
export const jobOpenToAtom = Atom.make<string | null>(null);
export const jobIndustryAtom = Atom.make<string | null>(null);

export const jobUrlBindings = [
  textParam('q', jobQueryAtom),
  optionParam('where', jobWhereAtom),
  optionParam('level', jobSeniorityAtom),
  optionParam('pay', jobPayAtom),
  optionParam('in', jobOpenToAtom),
  optionParam('industry', jobIndustryAtom),
];

/** The filters, read from the strings; anything unknown is ignored. */
export const jobFiltersAtom = Atom.make(
  (get): JobFilters =>
    readFilters({
      q: get(jobQueryAtom),
      where: get(jobWhereAtom),
      level: get(jobSeniorityAtom),
      pay: get(jobPayAtom),
      in: get(jobOpenToAtom),
      industry: get(jobIndustryAtom),
    })
);
