import { renderResumeDocument } from '@jsonresume/core/ssr';
import Resume from './Resume.jsx';

export function render(resume) {
  return renderResumeDocument(<Resume resume={resume} />, {
    fonts: [
      'https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&family=Inter:wght@500;600;700&display=swap',
    ],
    title: resume?.basics?.name ? `${resume.basics.name} - Resume` : 'Resume',
    includeTokensCss: false,
  });
}

export default { render };
