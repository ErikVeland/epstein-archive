import { Button } from '@client/design-system/components/Button';
import { Input } from '@client/design-system/components/forms/Input';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '@client/components/common/SEO';
import styles from './ShreddedPage.module.css';

const fbiInterviewReports = [
  { id: 'EFTA01245620', set: 9, interview: 1 },
  { id: 'EFTA02858481', set: 12, interview: 2 },
  { id: 'EFTA02858491', set: 12, interview: 3 },
  { id: 'EFTA02858495', set: 12, interview: 4 },
] as const;

function InterviewCorrespondence() {
  const [stage, setStage] = useState<'closed' | 'confirmed' | 'open'>('closed');
  const open = stage === 'open';

  return (
    <section className={styles.warning} aria-labelledby="interview-warning">
      <h2 id="interview-warning">Content warning · Adults only</h2>
      <p id="interview-risk">
        This email contains graphic descriptions of alleged sexual assault and extreme violence
        against children. The allegations are unverified.
      </p>
      {!open && (
        <label>
          <Input
            type="checkbox"
            checked={stage === 'confirmed'}
            onChange={(event) => setStage(event.target.checked ? 'confirmed' : 'closed')}
          />{' '}
          I am 18 or older and understand the content warning.
        </label>
      )}
      <Button
        type="button"
        aria-describedby="interview-risk"
        aria-expanded={open}
        disabled={stage === 'closed'}
        onClick={() => setStage(open ? 'closed' : 'open')}
      >
        {open ? 'Hide details and links' : 'Show details and source links'}
      </Button>
      {open && (
        <div data-nosnippet="">
          <h3>28 August 2019 · Interview Of Purported Epstein Victim</h3>
          <p>
            Investigators exchanged emails about an interview. On page 2, the writer reports that
            the interviewee provided no supporting evidence or witnesses to contact. The emails do
            not establish that the alleged events occurred.
          </p>
          <Link to="/documents/1214495">View archive record EFTA00147661</Link>
          {' · '}
          <a href="https://www.justice.gov/epstein/files/DataSet%209/EFTA00147661.pdf">
            Open DOJ PDF (3 pages)
          </a>
        </div>
      )}
    </section>
  );
}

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
        <Link to="/data-set-12">Browse all 175 DOJ Data Set 12 records</Link>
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
      <section aria-labelledby="fbi-interview-reports">
        <h2 id="fbi-interview-reports">FBI interviews: sexual assault allegation against Trump</h2>
        <p>
          In 2019, the FBI interviewed the same witness four times. She told agents that Donald
          Trump tried to sexually assault her when she was about 13 to 15 years old. The first
          interview provides context; the later reports record or discuss the allegation.
        </p>
        <p>
          These are FBI interview summaries (FD-302s), not sworn testimony or findings. They
          document what the witness told investigators; they do not establish that the alleged
          conduct occurred.
        </p>
        <ol>
          {fbiInterviewReports.map(({ id, set, interview }) => (
            <li key={id}>
              <a href={`https://www.justice.gov/epstein/files/DataSet%20${set}/${id}.pdf`}>
                FBI interview {interview} · {id} (DOJ PDF)
              </a>
            </li>
          ))}
        </ol>
        <a href="https://www.govinfo.gov/content/pkg/USCOURTS-dcd-1_26-cv-01417/pdf/USCOURTS-dcd-1_26-cv-01417-2.pdf#page=19">
          Federal court order identifying the four reports
        </a>
      </section>
      <section aria-labelledby="fbi-golf-course-tip">
        <h2 id="fbi-golf-course-tip">
          FBI tip received 21 June 2021 · Allegations concerning a Trump golf course
        </h2>
        <p>
          An FBI National Threat Operations Center intake records a caller’s allegation that Donald
          Trump knew about and funded parties involving sexual exploitation of minors. The caller
          claimed to possess recordings of Trump, Jeffrey Epstein and Ghislaine Maxwell discussing
          the parties, and said the recordings had been sent to a lawyer. The caller also alleged
          witnessing Robin Leach kill a girl at a party, and claimed that victims of several alleged
          killings were buried on the property.
        </p>
        <p>
          This is a record of an unverified tip, not an FBI finding, a sworn statement or proof of a
          crime. The intake does not contain the alleged recordings or independent corroboration of
          the claims. A separate FBI tip summary includes a similar golf-course allegation from
          another complainant whom investigators deemed not credible; that assessment does not
          establish the credibility of this caller.
        </p>
        <ul>
          <li>
            <Link to="/documents/127261">
              FBI tip intake · EFTA01249507–08 (archive record, 2 pages)
            </Link>
            {' · '}
            <a href="https://www.justice.gov/epstein/files/DataSet%209/EFTA01249507.pdf">DOJ PDF</a>
          </li>
          <li>
            <Link to="/documents/317467">
              Related FBI tip summary · EFTA01660651 (archive record)
            </Link>
          </li>
        </ul>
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
      <section aria-labelledby="released-correspondence">
        <h2 id="released-correspondence">Released correspondence: context and open questions</h2>
        <h3 id="torture-video-email">24 April 2009: Epstein refers to a “torture video”</h3>
        <p>
          Epstein wrote that he had seen and liked a video he called a “torture video.” The public
          copy redacts the recipient. A House Oversight Committee report says members who saw the
          unredacted record identified the recipient as Sultan Ahmed bin Sulayem.
        </p>
        <p>The email does not show what the video depicted, who made it or who sent it.</p>
        <ul>
          <li>
            <a href="https://www.justice.gov/epstein/files/DataSet%2010/EFTA01827430.pdf">
              Epstein’s email · EFTA01827430 (DOJ PDF)
            </a>
          </li>
          <li>
            <a href="https://oversight.house.gov/wp-content/uploads/2026/11/A-Review-of-the-Federal-Governments-Mishandling-of-the-Jeffrey-Epstein-and-Ghislaine-Maxwell-Criminal-Investigations_OGR-Maj-Report.pdf#page=126">
              House Oversight report · recipient attribution and email excerpt
            </a>
          </li>
        </ul>
        <h3 id="trump-melania-email">
          9 November 2016: an email recalling Trump’s first meeting with Melania
        </h3>
        <p>
          A sender whose name is redacted told Epstein they flew on Donald Trump’s plane on the
          weekend Trump met Melania. The email records the sender’s recollection. It does not say
          Epstein introduced them, independently establish where they met or allege a crime.
        </p>
        <a href="https://www.justice.gov/epstein/files/DataSet%209/EFTA01062797.pdf">
          Email to Epstein · EFTA01062797 (DOJ PDF)
        </a>
      </section>
      <InterviewCorrespondence />
    </article>
  );
}
