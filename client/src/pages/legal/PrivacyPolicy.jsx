import { useTranslation } from "react-i18next";
import { legalLastUpdated } from "@tobeatraveller/shared";
import RichText from "../../components/RichText";
import { usePageMeta } from "../../hooks/usePageMeta";
import LegalPage, { Section } from "./LegalPage";

const PrivacyPolicy = () => {
  const { t, i18n } = useTranslation();

  const lp = (key, vars) => t(`legalPrivacy.${key}`, vars);

  usePageMeta({ title: lp("documentTitle"), description: lp("metaDescription") });

  return (
    <LegalPage updatedOn={lp("lastUpdated", { date: legalLastUpdated(i18n.resolvedLanguage) })}>
      <Section title={lp("s1Title")}>
        <p><RichText text={lp("s1Body")} /></p>
      </Section>

      <Section title={lp("s2Title")}>
        <p>{lp("s2Intro")}</p>
        <ul>
          {lp("s2Items", { returnObjects: true }).map((item, i) => (
            <li key={i}><RichText text={item} /></li>
          ))}
        </ul>
      </Section>

      <Section title={lp("s3Title")}>
        <p>{lp("s3Intro")}</p>
        <ul>
          {lp("s3Items", { returnObjects: true }).map((item, i) => <li key={i}>{item}</li>)}
        </ul>
        <p>{lp("s3Body2")}</p>
        <p>{lp("s3Body3")}</p>
      </Section>

      <Section title={lp("s4Title")}>
        <p>{lp("s4Intro")}</p>
        <ul>
          {lp("s4Items", { returnObjects: true }).map((item, i) => (
            <li key={i}><RichText text={item} /></li>
          ))}
        </ul>
      </Section>

      <Section title={lp("s5Title")}>
        <p>{lp("s5Body")}</p>
      </Section>

      <Section title={lp("s6Title")}>
        <p>{lp("s6Intro")}</p>
        <ul>
          {lp("s6Items", { returnObjects: true }).map((item, i) => (
            <li key={i}><RichText text={item} /></li>
          ))}
        </ul>
        <p><RichText text={lp("s6Body2")} /></p>
        <p><RichText text={lp("s6Body3")} /></p>
      </Section>

      <Section title={lp("s7Title")}>
        {lp("s7Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lp("s8Title")}>
        <p>{lp("s8Body")}</p>
      </Section>

      <Section title={lp("s9Title")}>
        <p>{lp("s9Body")}</p>
      </Section>

      <Section title={lp("s10Title")}>
        <p>{lp("s10Body")}</p>
      </Section>

      <Section title={lp("s11Title")}>
        <p><RichText text={lp("s11Body")} /></p>
      </Section>
    </LegalPage>
  );
};

export default PrivacyPolicy;
