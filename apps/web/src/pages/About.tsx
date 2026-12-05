export default function About() {
  return (
    <article className="about">
      <p className="eyebrow">A NOTE FROM THE BOOKSHELF</p>
      <h1>Big stories belong to everyone.</h1>
      <p>
        EasyReading helps English learners explore classic books through
        summaries at three reading levels. Choose the language that feels right
        today.
      </p>
      <h2>Stories and sources</h2>
      <p>
        Our original source texts come from{' '}
        <a href="https://www.gutenberg.org/">Project Gutenberg</a> and are
        public domain in the United States. Copyright terms vary by country;
        check the source and your local rules before reusing a text.
      </p>
      <h2>A little care with AI</h2>
      <p>
        Summaries are generated with AI and may contain errors, omit details, or
        simplify the author’s meaning. They are learning aids. Refer to the
        original book for the author’s full story. Reading levels are
        approximate, not a formal CEFR assessment.
      </p>
      <h2>Cover art</h2>
      <p>
        Book covers are provided by the{' '}
        <a href="https://openlibrary.org/dev/docs/api/covers">
          Open Library Covers API
        </a>
        . Cover availability and accuracy vary. A missing cover never stops a
        story.
      </p>
      <h2>Vocabulary attribution</h2>
      <p>
        Vocabulary guidance uses the{' '}
        <a href="https://www.newgeneralservicelist.com/">
          New General Service List (NGSL)
        </a>{' '}
        by Charles Browne, Brent Culligan, and Joseph Phillips, licensed under{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        . Beginner targets the first 1,000 words; Intermediate uses the wider
        list. See the repository’s wordlist attribution for version and source
        details.
      </p>
      <h2>Meet Pip</h2>
      <p>
        Our curious pixel bookworm, plants, and sparks are original SVG drawings
        created for EasyReading. A small companion for a growing reading habit.
      </p>
    </article>
  );
}
