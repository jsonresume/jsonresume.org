import {
  AppPage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@jsonresume/ui';
import { useAtom } from '@effect/atom-react';
import { pathwaysQuestion } from '@repo/api/pathways';
import { optionParam, useAtomsInUrl } from '@repo/url-state';
import { Atom } from 'effect/reactivity';
import { useEffect } from 'react';
import { useSession } from '../session';
import { CareerMap } from './career/CareerTab';
import { Copilot } from './Copilot';
import { Directions } from './Directions';
import { Swipe } from './Swipe';
import { pathwaysEvent, type AskedFrom } from './tracking';
import { useCopilot } from './useCopilot';

type Tab = 'copilot' | 'tree' | 'directions' | 'swipe';
const tabs: ReadonlyArray<string> = ['copilot', 'tree', 'directions', 'swipe'];

/** ?tab=tree|directions|swipe opens on that tab; the copilot is the default. */
const tabParamAtom = Atom.make<string | null>(null);
/**
 * ?do= (with ?job= or ?variant=) puts one of Pathways' known questions to
 * the copilot on arrival (a job page's "Write a cover letter"), then
 * leaves the URL so a reload doesn't ask again. Only those: a question in
 * a link is sent as the person's own, and the copilot can change their
 * resume and account, so free text there (the old ?ask=) is never sent.
 */
const doParamAtom = Atom.make<string | null>(null);
const jobParamAtom = Atom.make<string | null>(null);
const variantParamAtom = Atom.make<string | null>(null);
const bindings = [
  optionParam('tab', tabParamAtom),
  optionParam('do', doParamAtom),
  optionParam('job', jobParamAtom),
  optionParam('variant', variantParamAtom),
];

/**
 * /dashboard/pathways: where your career could go. A copilot that knows
 * your resume and today's jobs (and can change both), the tree of what your
 * skills and experience lead to, the directions open to you, and the
 * matching jobs to sort one by one.
 */
export function PathwaysPage() {
  const user = useSession();
  const copilot = useCopilot(user.username);
  useAtomsInUrl(bindings);
  const [tabParam, setTabParam] = useAtom(tabParamAtom);
  const [action, setAction] = useAtom(doParamAtom);
  const [job, setJob] = useAtom(jobParamAtom);
  const [variant, setVariant] = useAtom(variantParamAtom);
  const tab: Tab = tabs.includes(tabParam ?? '')
    ? (tabParam as Tab)
    : 'copilot';
  const setTab = (next: Tab) => setTabParam(next === 'copilot' ? null : next);
  const ask = (question: string, from: AskedFrom = 'map') => {
    setTab('copilot');
    copilot.send(question, from);
  };
  useEffect(() => {
    if (!action || copilot.busy) return;
    const question = pathwaysQuestion({ do: action, job, variant });
    setAction(null);
    setJob(null);
    setVariant(null);
    if (question) ask(question, 'link');
    // Once per question in the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  return (
    <AppPage
      title="Pathways"
      description="Where your career could go next, from your resume and the jobs open today."
      fill={tab === 'copilot'}
    >
      <Tabs
        value={tab}
        onValueChange={(v) => {
          pathwaysEvent('pathways_tab', { tab: v });
          setTab(v as Tab);
        }}
      >
        <TabsList aria-label="Pathways">
          <TabsTrigger value="copilot">Copilot</TabsTrigger>
          <TabsTrigger value="tree">Tree</TabsTrigger>
          <TabsTrigger value="directions">Directions</TabsTrigger>
          <TabsTrigger value="swipe">Sort jobs</TabsTrigger>
        </TabsList>
        <TabsContent value="copilot">
          <Copilot copilot={copilot} />
        </TabsContent>
        <TabsContent value="tree">
          <CareerMap onAsk={ask} />
        </TabsContent>
        <TabsContent value="directions">
          <Directions onAsk={ask} />
        </TabsContent>
        <TabsContent value="swipe">
          <Swipe />
        </TabsContent>
      </Tabs>
    </AppPage>
  );
}
