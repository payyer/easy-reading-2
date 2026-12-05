# Database design

PostgreSQL 16, managed by Prisma. `Level` is `BEGINNER | INTERMEDIATE | ADVANCED`
(the same values as the shared Zod schema); `Role` is `USER | ADMIN`.

```mermaid
erDiagram
    Book ||--o{ Summary : has
    Summary ||--o{ Chapter : contains
    User ||--o{ ReadingProgress : tracks
    Chapter ||--o{ ReadingProgress : records
    User ||--o{ Bookmark : saves
    Book ||--o{ Bookmark : receives
    User ||--o{ SavedWord : learns
    User ||--o{ RefreshToken : authenticates
    Chapter |o--o{ SavedWord : contextualizes

    Book {
        string id PK
        string slug UK
        string title
        string author
        int publishedYear "nullable"
        string genre "indexed"
        string description
        string coverUrl "nullable"
        int gutenbergId UK
        datetime createdAt
        datetime updatedAt
    }
    Summary {
        string id PK
        string bookId FK "unique with level"
        Level level
        string overview
        datetime createdAt
        datetime updatedAt
    }
    Chapter {
        string id PK
        string summaryId FK "unique with order"
        int order
        string title
        json quiz "default [], shared question/options/answer contract"
        string content
        int wordCount
        float readabilityScore
        int estimatedMinutes
        datetime createdAt
        datetime updatedAt
    }
    User {
        string id PK
        string email UK
        string googleSub UK "required, Google subject"
        string displayName
        Role role "default USER"
        Level preferredLevel "default BEGINNER"
        datetime createdAt
        datetime updatedAt
    }
    ReadingProgress {
        string userId PK,FK
        string chapterId PK,FK "indexed"
        float progressPercent "0 to 100, default 0"
        datetime updatedAt
    }
    RefreshToken {
        string id PK
        string userId FK "indexed"
        string tokenHash UK
        string familyId "indexed"
        datetime expiresAt
        datetime usedAt "nullable"
        datetime revokedAt "nullable"
    }
    Bookmark {
        string userId PK,FK
        string bookId PK,FK "indexed"
        datetime createdAt
    }
    SavedWord {
        string userId PK,FK
        string word PK
        boolean mastered "default false"
        string definition
        string contextSentence
        string chapterId FK "nullable, indexed"
        datetime createdAt
        datetime updatedAt
    }
```

String IDs use Prisma-generated CUIDs. Composite primary keys enforce uniqueness
for reading progress, bookmarks, and saved words without extra IDs. Composite
unique indexes on summaries and chapters also index their parent foreign keys;
each remaining foreign key has an index or leads a composite primary key.

Deleting a book cascades to its summaries, chapters, bookmarks, and chapter
progress. Deleting a summary cascades to its chapters and their progress.
Deleting a chapter sets saved words' `chapterId` to null, preserving definitions
and context sentences. Deleting a user cascades only to that user's records.
Upserts in the seed preserve existing book, summary, and chapter IDs.

Accounts use Google Identity Services only. `googleSub` is the required unique
identity; email remains unique contact data and is never used to link identities.
The Google-only migration runs after the initial and refresh-token migrations,
locks User and fails if any users exist. It does not delete or silently convert
existing accounts. The seed creates no users. Refresh tokens contain only hashes;
deleting a user cascades to every token in their refresh families.

Unknown publication years and unavailable covers are nullable. A Gutenberg ID is
required because this catalog uses Project Gutenberg books. `progressPercent`
supports fractional scroll positions; the initial SQL migration adds the database
CHECK constraint for the inclusive range 0–100. Preserve that custom constraint
when authoring later migrations. Prisma manages `updatedAt` on client writes;
direct SQL writers must supply/update it themselves.

The seed provides an original two-chapter condensed retelling of Alice at each
level, with progressively longer sentences and more complex vocabulary. Word
counts are computed from content (contractions and hyphenated words count once),
and reading time is rounded up at 150 words per minute, with a one-minute minimum.
Readability scores are editorial estimates in the task's Flesch bands, not measured
scores. Formal Flesch and NGSL vocabulary validation belongs to Phase 3.

Phase 7 adds `Chapter.quiz` (JSONB, non-null, default empty array) and
`SavedWord.mastered` (boolean, default false) through the additive
`20261205000000_learning` migration. It preserves the custom ReadingProgress
CHECK constraint and the SavedWord `ON DELETE SET NULL` relation. Quiz JSON is
validated at the API boundary; invalid legacy values become an empty quiz.
Each nonempty quiz has 3–5 questions, exactly four nonempty options and a zero-based
answer index (0–3). Pipeline imports store the same quiz on all three levels;
questions must be answerable from every level. Seed questions follow the same rule.
Saved words remain unique by user and normalized lowercase word. Saving again
updates definition/context/chapter without resetting mastered. List queries use
an alphabetical word cursor and fetch at most 101 rows (100 returned plus next).
