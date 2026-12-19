import { Link } from 'react-router-dom';
import { SEO } from '@client/components/common/SEO';
import styles from './ShreddedPage.module.css';

export default function EvidenceSpotlightPage() {
  return (
    <article className={styles.page}>
      <SEO
        title="Most Incriminating Evidence"
        description="Selected primary records and what they establish in the Epstein and Maxwell cases."
        url="https://epstein.academy/evidence-spotlight"
      />
      <Link to="/">← Archive home</Link>
      <header>
        <h1>Most Incriminating Evidence</h1>
        <p>
          A conviction, a charge and a mention in a file mean different things. Being named in a
          document is not evidence of wrongdoing.
        </p>
      </header>
      <section>
        <h2>Maxwell conviction upheld</h2>
        <p>
          The Second Circuit upheld Ghislaine Maxwell’s federal conviction in 2024. Its opinion
          describes the evidence at trial and why the court affirmed the judgment.
        </p>
        <a href="https://www.govinfo.gov/app/details/USCOURTS-ca2-22-01426/USCOURTS-ca2-22-01426-0">
          Read the Second Circuit opinion
        </a>
      </section>
      <section>
        <h2>Epstein’s 2019 federal charges</h2>
        <p>
          Federal prosecutors charged Jeffrey Epstein with sex trafficking of minors and conspiracy.
          He died before trial; these charges did not result in a federal conviction.
        </p>
        <a href="https://www.justice.gov/usao-sdny/page/file/1183116/dl?inline=">
          Read the indictment
        </a>
        {' · '}
        <a href="https://www.justice.gov/usao-sdny/programs/victim-witness-services/united-states-v-jeffrey-epstein-19-cr-490-rmb">
          See the case record
        </a>
      </section>
    </article>
  );
}
