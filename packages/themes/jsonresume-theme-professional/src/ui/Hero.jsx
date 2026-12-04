import styled from 'styled-components';
import {
  FaMapPin,
  FaEnvelope,
  FaGithub,
  FaTwitter,
  FaPhoneAlt,
  FaLink,
  FaLinkedin,
} from 'react-icons/fa';
import Section from './Section.jsx';

const Title = styled.div`
  font-size: 3rem;
  text-align: center;
  margin-top: 20px;
  margin-bottom: 20px;
`;

const Label = styled.div`
  font-size: 1.75rem;
  text-align: center;
  margin-top: -10px;
  margin-bottom: 20px;
`;

const BasicInfo = styled.div`
  display: flex;
  gap: 10px 20px;
  justify-content: center;
  flex-wrap: wrap;
`;

const Info = styled.div`
  display: flex;
  align-items: center;
  font-size: 1.5rem;
  svg {
    color: #000;
    margin-right: 5px;
    width: 10px;
  }

  a {
    color: inherit;
    text-decoration: none;
    &:hover {
      color: #000;
    }
  }
`;

const HeroComponent = ({ basics = {} }) => {
  // Every field is optional: a resume with a name and nothing else
  // crashed here ("Cannot read properties of undefined (reading 'find')").
  const { name, label, url, location, profiles = [], phone, email } = basics;
  const place = [location?.city, location?.countryCode].filter(Boolean);

  const profile = (network) =>
    profiles.find((p) => p?.network?.toLowerCase() === network);
  const linkedin = profile('linkedin');
  const github = profile('github');
  const twitter = profile('twitter');

  return (
    <Section>
      <Title>{name}</Title>
      {label && <Label>{label}</Label>}
      <div className="secondary">
        <BasicInfo>
          {place.length > 0 && (
            <Info>
              <FaMapPin />
              {place.join(', ')}
            </Info>
          )}
          {email && (
            <Info>
              <FaEnvelope />
              {email}
            </Info>
          )}
          {phone && (
            <Info>
              <FaPhoneAlt />
              {phone}
            </Info>
          )}
          {url && (
            <Info>
              <FaLink />
              <a target="_blank" href={url}>
                {url}
              </a>
            </Info>
          )}
          {linkedin && (
            <Info>
              <FaLinkedin />
              <a
                href={
                  linkedin.url || `https://linkedin.com/in/${linkedin.username}`
                }
              >
                {linkedin.username}
              </a>
            </Info>
          )}
          {github && (
            <Info>
              <FaGithub />
              <a href={github.url || `https://github.com/${github.username}`}>
                {github.username}
              </a>
            </Info>
          )}
          {twitter && (
            <Info>
              <FaTwitter />
              <a
                href={twitter.url || `https://twitter.com/${twitter.username}`}
              >
                {twitter.username}
              </a>
            </Info>
          )}
        </BasicInfo>
      </div>
    </Section>
  );
};

export default HeroComponent;
