/**
 * The parts of a resume's text the rules can find without a model: its
 * sections by their headings, and the person's name, headline and contact
 * details from the lines above the first heading.
 */

export type SectionKey =
  | 'summary'
  | 'work'
  | 'education'
  | 'skills'
  | 'projects'
  | 'languages'
  | 'certificates'
  | 'awards'
  | 'volunteer'
  | 'interests'
  | 'other';

/** Sections a heading names but that hold lists, not a resume's core. */
const EXTRA: ReadonlyArray<SectionKey> = [
  'languages',
  'certificates',
  'awards',
  'volunteer',
  'interests',
  'other',
];

/** Words that make a line a job title ("Education & Outreach Manager"). */
export const TITLE =
  /\b(engineer|developer|manager|programmer|designer|analyst|nurse|teacher|director|lead|head|specialist|consultant|assistant|intern|officer|scientist|architect|accountant|associate|representative|coordinator|administrator|technician|writer|editor|chef|electrician|therapist|pharmacist|lawyer|paralegal|recruiter|advocate|founder|owner|president|vp|executive|supervisor|researcher|fellow|professor|lecturer|tutor|planner|auditor|controller|strategist|producer|physician|secretary|receptionist|clerk|mechanic|operator)\b/i;

const HEADINGS: ReadonlyArray<[SectionKey, RegExp]> = [
  [
    'summary',
    /^((professional|career|personal) )?(summary|profile|objective)$|^(about( me)?|personal statement|profile summary|summary of qualifications)$|^(perfil( profesional| profissional)?|profil|kurzprofil|sobre m[ií]m?|à propos)$/i,
  ],
  [
    'work',
    /^((work|professional|relevant|relevant work|career) )?(experiences?|employment( history)?|work history|career( history)?|internships?)$|^professional background$|^((berufs)?erfahrung|experiencia( laboral| profesional)?|exp[ée]riences?( professionnelles?)?|experi[êe]ncia( profissional)?|esperienza( lavorativa| professionale)?|werkervaring|경력|職歴|経歴|工作经历|工作经验)$/i,
  ],
  [
    'education',
    /^(education( history)?|(academic|educational) (background|qualifications?)|academics|qualifications|education and training)$|^(ausbildung|bildung|educaci[óo]n|formaci[óo]n( acad[ée]mica)?|formation|[ée]ducation|forma[çc][ãa]o|educa[çc][ãa]o|istruzione|formazione|opleiding|학력|学歴|教育背景|教育经历)$/i,
  ],
  [
    'skills',
    /^((technical|key|core|professional) )?(skills|competencies|expertise|technologies|skill ?set|proficiencies)$|^(kenntnisse|f[äa]higkeiten|kompetenzen|competencias|habilidades|comp[ée]tences|compet[êe]ncias|competenze|vaardigheden|기술|スキル|技能)$/i,
  ],
  ['projects', /^(projects|selected projects|personal projects)$/i],
  [
    'languages',
    /^(languages|language skills|language proficiency|sprachen|idiomas|langues|lingue|talen|언어|言語|语言)$/i,
  ],
  ['certificates', /^(certifications?|certificates|licen[cs]es)$/i],
  ['awards', /^(awards|achievements|honou?rs)$/i],
  ['volunteer', /^(volunteer( experience|ing|work)?|volunteering)$/i],
  ['interests', /^(interests|hobbies)$/i],
  [
    'other',
    /^(publications|references|activities|courses|training|extracurricular activities)$/i,
  ],
];

const match = (text: string) => HEADINGS.find(([, re]) => re.test(text))?.[0];

/**
 * A line that is a section heading, and which section: decorated ("— SKILLS
 * —", "■ Education:"), letter-spaced ("E X P E R I E N C E") or two in one
 * ("Skills & Tools", "Education and Certifications": the first names it,
 * unless it is one of the other sections).
 */
export const headingOf = (line: string): SectionKey | undefined => {
  // A list item ("• Languages", "- Skills") is content, even as one word.
  if (/^[•▪◦·*–-]\s/.test(line) && !/[*–—=_#-]$/.test(line)) return undefined;
  // "03 / Skills", "2. Experience", "01 Education": the section's number
  // isn't its name. Not "10 Experience" or "3 Awards", lines in a list.
  const unnumbered = line.replace(/^\s*(\d{1,2}\s*[/.):–—-]|0\d(?=\s))\s*/, '');
  const plain = unnumbered
    .replace(/[^\p{L}\p{N}\s&/]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const text = /^(\S ){3,}\S$/u.test(plain) ? plain.replace(/ /g, '') : plain;
  if (text.length === 0 || text.length > 40) return undefined;
  const whole = match(text);
  if (whole || TITLE.test(text)) return whole;
  // Not "Training & Development" or "Languages & Frameworks": lines in a
  // list. "Honors & Awards", "Licenses and Certifications": both name one.
  const parts = text.split(/\s*(?:&|\/|\band\b)\s*/i).map(match);
  const first = parts[0];
  if (first === undefined || !EXTRA.includes(first)) return first;
  return parts.every((p) => p !== undefined && EXTRA.includes(p))
    ? first
    : undefined;
};

/** The text's lines under each heading; `top` is everything before the first. */
export const sectionsOf = (lines: ReadonlyArray<string>) => {
  const out: Record<SectionKey | 'top', string[]> = {
    top: [],
    summary: [],
    work: [],
    education: [],
    skills: [],
    projects: [],
    languages: [],
    certificates: [],
    awards: [],
    volunteer: [],
    interests: [],
    other: [],
  };
  let at: SectionKey | 'top' = 'top';
  for (const line of lines) {
    const heading = headingOf(line);
    if (heading) at = heading;
    else out[at].push(line);
  }
  return out;
};

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const PHONE = /\+?\(?\d[\d ().-]{6,}\d/;
const URL =
  /\b(https?:\/\/)?(www\.)?[\w-]+(\.[\w-]+)+\/[^\s|,;]*|\bhttps?:\/\/[^\s|,;]+/gi;

const isContact = (line: string) =>
  EMAIL.test(line) ||
  PHONE.test(line) ||
  /https?:\/\/|www\.|linkedin|github/i.test(line);

const PARTICLES = new Set(
  'de da del della der van von la le bin al dos du y'.split(' ')
);

/** A person's name: two to five capitalised words (particles aside), nothing else. */
export const looksLikeName = (line: string) => {
  // A document's own title, above the name.
  if (/^(curriculum vitae|r[eé]sum[eé]|cv)$/i.test(line)) return false;
  if (
    line.length > 50 ||
    !/^[\p{L}][\p{L}'’.-]*( [\p{L}][\p{L}'’.-]*){1,4}$/u.test(line)
  )
    return false;
  const words = line.split(' ');
  const capitals = words.filter((w) => /^\p{Lu}/u.test(w)).length;
  return (
    capitals >= 2 &&
    words.every((w) => /^\p{Lu}/u.test(w) || PARTICLES.has(w.toLowerCase()))
  );
};

/** Name, headline, email, phone, website and profiles from the top lines. */
export const basicsOf = (top: ReadonlyArray<string>, all: string) => {
  const nameAt = top.findIndex(looksLikeName);
  const name = nameAt >= 0 ? top[nameAt] : undefined;
  const label = (nameAt < 0 ? [] : top.slice(nameAt + 1)).find(
    (l) => !isContact(l) && l.length <= 80 && !/\d{4}/.test(l)
  );
  const urls = [...(top.join(' ').match(URL) ?? [])].map((u) =>
    /^https?:/i.test(u) ? u : `https://${u}`
  );
  const profile = (network: string, host: RegExp) => {
    const url = urls.find((u) => host.test(u));
    return url ? [{ network, url }] : [];
  };
  // "London, UK" or "Madrid, ES tomas@…": what's left of a contact line.
  const city = top
    .filter(isContact)
    .flatMap((l) =>
      l
        .replace(EMAIL, ' | ')
        .replace(PHONE, ' | ')
        .replace(URL, ' | ')
        .split(/\s*[|•·]\s*/)
    )
    .map((p) => p.trim())
    .find((p) => /^[\p{L} .'-]+(, [\p{L} .'-]+)*$/u.test(p) && p.length <= 40)
    ?.split(',')[0]
    ?.trim();
  return {
    ...(name && { name }),
    ...(city && { location: { city } }),
    ...(label && { label }),
    ...(EMAIL.exec(all)?.[0] && { email: EMAIL.exec(all)?.[0] }),
    ...(PHONE.exec(top.join(' '))?.[0] && {
      phone: PHONE.exec(top.join(' '))?.[0]?.trim(),
    }),
    ...(urls.find((u) => !/linkedin|github/i.test(u)) && {
      url: urls.find((u) => !/linkedin|github/i.test(u)),
    }),
    profiles: [
      ...profile('LinkedIn', /linkedin\.com/i),
      ...profile('GitHub', /github\.com/i),
    ],
  };
};
