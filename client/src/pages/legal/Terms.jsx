import { useTranslation } from "react-i18next";
import { legalLastUpdated } from "@tobeatraveller/shared";
import RichText from "../../components/RichText";
import { usePageMeta } from "../../hooks/usePageMeta";
import LegalPage, { Section } from "./LegalPage";

const Terms = () => {
  const { t, i18n } = useTranslation();

  const lt = (key, vars) => t(`legalTerms.${key}`, vars);

  usePageMeta({ title: lt("documentTitle"), description: lt("metaDescription") });

  return (
    <LegalPage updatedOn={lt("lastUpdated", { date: legalLastUpdated(i18n.resolvedLanguage) })}>
      <Section title={lt("s1Title")}>
        {lt("s1Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s2Title")}>
        {lt("s2Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s3Title")}>
        <ul>
          {lt("s3Items", { returnObjects: true }).map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </Section>

      <Section title={lt("s4Title")}>
        {lt("s4Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
        <p>{lt("s4Warrant")}</p>
        <ul>
          {lt("s4Items", { returnObjects: true }).map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </Section>

      <Section title={lt("s5Title")}>
        <p>{lt("s5Intro")}</p>
        <ul>
          {lt("s5Items", { returnObjects: true }).map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </Section>

      <Section title={lt("moderationTitle")}>
        {lt("moderationBody", { returnObjects: true }).map((paragraph, i) => (
          <p key={i}><RichText text={paragraph} /></p>
        ))}
      </Section>

      <Section title={lt("s6Title")}>
        <p><RichText text={lt("s6Body")} /></p>
      </Section>

      <Section title={lt("subscriptionsTitle")}>
        <p>{lt("subscriptionsIntro")}</p>
        <ul>
          {lt("subscriptionsItems", { returnObjects: true }).map((item, i) => (
            <li key={i}><RichText text={item} /></li>
          ))}
        </ul>
        {lt("subscriptionsWithdrawal", { returnObjects: true }).map((paragraph, i) => (
          <p key={i}><RichText text={paragraph} /></p>
        ))}
      </Section>

      <Section title={lt("s7Title")}>
        <p><RichText text={lt("s7Body")} /></p>
      </Section>

      <Section title={lt("s8Title")}>
        {lt("s8Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s9Title")}>
        {lt("s9Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s10Title")}>
        {lt("s10Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s11Title")}>
        {lt("s11Body", { returnObjects: true }).map((p, i) => <p key={i}>{p}</p>)}
      </Section>

      <Section title={lt("s12Title")}>
        <p>{lt("s12Body")}</p>
      </Section>

      <Section title={lt("s13Title")}>
        <p>{lt("s13Body")}</p>
      </Section>

      <Section title={lt("s14Title")}>
        <p><RichText text={lt("s14Body")} /></p>
      </Section>
    </LegalPage>
  );
};

export default Terms;
