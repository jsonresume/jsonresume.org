import styled from 'styled-components';
import Projects from './Projects.jsx';
import Hero from './Hero.jsx';
import Summary from './Summary.jsx';
import Education from './Education.jsx';
import Work from './Work.jsx';
import Certificates from './Certificates.jsx';
import Publications from './Publications.jsx';
import Awards from './Awards.jsx';
import Skills from './Skills.jsx';
import Interests from './Interests.jsx';
import Languages from './Languages.jsx';
import References from './References.jsx';
import Volunteer from './Volunteer.jsx';

const Layout = styled.div`
  max-width: 660px;
  margin: 0 auto;
  line-height: calc(1ex / 0.32);
  margin-bottom: 40px;
`;

// Every part of a resume is optional, and null where a tool wrote one:
// basics as an object, each section as a list, or left out.
const object = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const list = (v) => (Array.isArray(v) ? v : undefined);

const Resume = ({ resume: given }) => {
  const resume = object(given);
  const basics = object(resume.basics);
  return (
    <Layout>
      <Hero basics={basics} />
      <Summary basics={basics} />
      <Work work={list(resume.work)} />
      <Projects projects={list(resume.projects)} />
      <Education education={list(resume.education)} />
      <Certificates certificates={list(resume.certificates)} />
      <Publications publications={list(resume.publications)} />
      <Awards awards={list(resume.awards)} />
      <Volunteer volunteer={list(resume.volunteer)} />
      <Languages languages={list(resume.languages)} />
      <Skills skills={list(resume.skills)} />
      <Interests interests={list(resume.interests)} />
      <References references={list(resume.references)} />
    </Layout>
  );
};

export default Resume;
