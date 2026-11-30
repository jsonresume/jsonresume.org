import Section from './Section.jsx';
import Experience from './Experience.jsx';

const Education = ({ education }) => {
  if (!education) {
    return null;
  }

  return (
    <div>
      <Section title="Education">
        {education.map((e, key) => {
          let subTitle =
            e.studyType && e.area
              ? `${e.studyType} in ${e.area}`
              : e.studyType || e.area;

          if (e.score) {
            subTitle = `${subTitle} (${e.score})`;
          }

          return (
            <Experience
              title={e.institution}
              subTitle={subTitle}
              startDate={e.startDate}
              endDate={e.endDate}
              highlights={e.courses}
              key={key}
            />
          );
        })}
      </Section>
    </div>
  );
};

export default Education;
