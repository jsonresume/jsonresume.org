import { describe, expect, it } from 'vitest';
import { NOTICEABLE, placeOf, reportOf } from './shifts';

/** Just enough of an Element for placeOf and reportOf. */
interface Fake {
  nodeType: number;
  tagName: string;
  parentElement: Fake | null;
  children: Fake[];
  getAttribute: (name: string) => string | null;
}
const el = (tagName: string, parent: Fake | null, className = ''): Fake => {
  const node: Fake = {
    nodeType: 1,
    tagName,
    parentElement: parent,
    children: [],
    getAttribute: (name) => (name === 'class' ? className : null),
  };
  parent?.children.push(node);
  return node;
};
const asElement = (fake: Fake) => fake as unknown as Element;

const rect = (y: number, height: number, width = 100) =>
  ({ x: 0, y, width, height } as DOMRectReadOnly);

const body = el('BODY', null);
const root = el('DIV', body);
el('HEADER', root);
const main = el('MAIN', root);
el('SECTION', main);
const table = el('DIV', main, '_96v9uh0 _96v9uh1');

describe('placeOf', () => {
  it('names each step by tag and place among its siblings, from body', () => {
    expect(placeOf(asElement(table))).toBe('div:0>main:1>div:1');
  });
});

describe('reportOf', () => {
  const shift = (value: number, startTime: number, hadRecentInput = false) => ({
    value,
    startTime,
    hadRecentInput,
    path: '/schema',
    scrollY: 0,
    sources: [
      {
        node: asElement(table),
        previousRect: rect(400, 300),
        currentRect: rect(460, 320),
      },
    ],
  });

  it('says nothing for shifts below the noticeable line', () => {
    expect(reportOf([shift(NOTICEABLE / 2, 900)])).toBeNull();
    expect(reportOf([])).toBeNull();
  });

  it('leaves out shifts right after input, as CLS does', () => {
    expect(reportOf([shift(0.3, 900, true)])).toBeNull();
  });

  it('names the largest shift and the element that moved', () => {
    expect(
      reportOf([shift(0.04, 300), shift(0.081234, 2400)], 'navigate')
    ).toEqual({
      cls: 0.1212,
      largest: 0.0812,
      at: 2400,
      path: '/schema',
      scrollY: 0,
      navigation: 'navigate',
      sources: 1,
      place: 'div:0>main:1>div:1',
      className: '_96v9uh0 _96v9uh1',
      topBefore: 400,
      topAfter: 460,
      heightBefore: 300,
      heightAfter: 320,
    });
  });

  it('picks the source that moved most in view over a bigger one', () => {
    const small = el('SPAN', main);
    const report = reportOf(
      [
        {
          ...shift(0.2, 100),
          scrollY: 1200,
          sources: [
            {
              node: asElement(table),
              previousRect: rect(0, 641),
              currentRect: rect(0, 641),
            },
            {
              node: asElement(small),
              previousRect: rect(300, 10, 10),
              currentRect: rect(340, 10, 10),
            },
          ],
        },
      ],
      'reload'
    );
    expect(report).toMatchObject({
      place: 'div:0>main:1>span:2',
      scrollY: 1200,
      navigation: 'reload',
      sources: 2,
      topBefore: 300,
      topAfter: 340,
    });
  });

  it('picks the biggest source when none moved in view', () => {
    const small = el('SPAN', main);
    const report = reportOf([
      {
        ...shift(0.2, 100),
        sources: [
          {
            node: asElement(small),
            previousRect: rect(0, 10, 10),
            currentRect: rect(0, 10, 10),
          },
          {
            node: asElement(table),
            previousRect: rect(400, 300),
            currentRect: rect(400, 300),
          },
        ],
      },
    ]);
    expect(report?.place).toBe('div:0>main:1>div:1');
  });

  it('reports a text node source without a place', () => {
    const text = { nodeType: 3 } as unknown as Node;
    const report = reportOf([
      {
        ...shift(0.2, 100),
        sources: [
          { node: text, previousRect: rect(0, 20), currentRect: rect(30, 20) },
        ],
      },
    ]);
    expect(report).toMatchObject({
      place: null,
      className: null,
      topAfter: 30,
    });
  });
});
