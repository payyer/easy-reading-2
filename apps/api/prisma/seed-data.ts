import type { Level } from '@easyreading/shared';

export const READING_WORDS_PER_MINUTE = 150;

/** Count word tokens, keeping contractions and hyphenated words together. */
export function countWords(content: string): number {
  return content.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export const seedQuizzes = [
  [
    {
      question: 'Who does Alice follow?',
      options: ['A rabbit', 'A queen', 'A dog', 'A king'],
      answer: 0,
    },
    {
      question: 'What does the rabbit carry?',
      options: ['A book', 'A watch', 'A cake', 'A cup'],
      answer: 1,
    },
    {
      question: 'What forms a pool?',
      options: ['Rain', 'Tea', 'Alice’s tears', 'Milk'],
      answer: 2,
    },
  ],
  [
    {
      question: 'Where does Alice meet confusing guests?',
      options: ['A school', 'A tea party', 'A boat', 'A shop'],
      answer: 1,
    },
    {
      question: 'Who controls the garden game?',
      options: ['Her sister', 'The rabbit', 'The queen', 'The cat'],
      answer: 2,
    },
    {
      question: 'Where is Alice when she wakes?',
      options: ['Beside her sister', 'At court', 'In a tree', 'In the garden'],
      answer: 0,
    },
  ],
];
function chapter(
  order: number,
  title: string,
  content: string,
  readabilityScore: number,
) {
  const wordCount = countWords(content);
  return {
    order,
    title,
    content,
    quiz: seedQuizzes[order - 1]!,
    wordCount,
    readabilityScore,
    estimatedMinutes: Math.max(
      1,
      Math.ceil(wordCount / READING_WORDS_PER_MINUTE),
    ),
  };
}

interface SeedSummary {
  level: Level;
  overview: string;
  chapters: ReturnType<typeof chapter>[];
}

// Original retellings, written for this seed, of the public-domain story.
// Readability scores are editorial estimates, not Phase 3 validator results.
export const seedBook = {
  slug: 'alices-adventures-in-wonderland',
  title: "Alice's Adventures in Wonderland",
  author: 'Lewis Carroll',
  publishedYear: 1865,
  genre: 'Fantasy',
  description:
    'A curious girl enters a dream world where size, language, and rules keep changing.',
  coverUrl: null,
  gutenbergId: 11,
};

export const seedSummaries: SeedSummary[] = [
  {
    level: 'BEGINNER',
    overview:
      'Alice follows a white rabbit into a strange world. She meets talking animals and a queen. At last, she wakes up. Her trip was a dream.',
    chapters: [
      chapter(
        1,
        'Down the Hole',
        `Alice sits by her sister near the water. She feels bored. Then a white rabbit runs past her. It has a watch. Alice runs after it and falls down a deep hole.

She lands in a room with many doors. A small key opens one tiny door. She sees a lovely garden through it. But she is too big to go inside. A drink makes her small. Some cake makes her big again. She cries, and her tears form a pool. Later, she gets small and swims in it. She meets a mouse and some birds. They all run to get dry.`,
        94,
      ),
      chapter(
        2,
        'A Strange Dream',
        `Alice meets more strange animals. A large cat smiles at her. It tells her about two places to visit. She goes to a tea party. The people there ask odd questions. Their answers do not help her.

Then Alice enters the garden. A queen wants to play a game. The game has no clear rules. The queen gets angry and shouts at everyone. Later, Alice goes to a trial about some missing food. The king and queen do not listen well. Alice grows big again. She tells them their rules make no sense. A pack of cards flies at her. Then she wakes up by her sister. It was all a dream.`,
        92,
      ),
    ],
  },
  {
    level: 'INTERMEDIATE',
    overview:
      'When Alice follows an unusual rabbit, she enters a world where familiar rules fail. Her changing size and confusing conversations challenge her confidence, but she eventually questions the unfair adults around her. The adventure ends when she wakes beside her sister.',
    chapters: [
      chapter(
        1,
        'An Unexpected Journey',
        `While Alice rests beside her sister, a rabbit carrying a watch suddenly catches her attention. She follows it underground and discovers a hall whose doors seem impossible to open. Beyond one small entrance lies a beautiful garden, which she desperately wants to explore.

However, the food and drink she finds keep changing her size in surprising ways. She becomes so upset that her tears create a pool, where she later swims with animals. After reaching dry ground, they hold a strange race in which everyone receives a prize. Further meetings leave Alice uncertain about who she is, because even her own body seems unreliable. A caterpillar offers advice about a mushroom that can help her control these changes.`,
        73,
      ),
      chapter(
        2,
        'Learning to Question the Rules',
        `A smiling cat gives Alice directions, although its advice makes the world seem even stranger. At a tea party, she meets guests who interrupt her and refuse to explain themselves. Their conversation goes in circles, so she leaves and finally reaches the garden she wanted.

There, the Queen of Hearts controls a game whose rules change whenever she becomes angry. Alice watches people obey the queen because they are afraid of her terrible threats. Later, a trial about stolen tarts shows how little the royal court cares about evidence. As Alice grows larger, she becomes brave enough to challenge the court and its unfair decisions. The cards rush toward her, but she wakes beside her sister before they can reach her.`,
        70,
      ),
    ],
  },
  {
    level: 'ADVANCED',
    overview:
      'Alice’s descent into Wonderland transforms ordinary childhood curiosity into an encounter with unstable identity, evasive language, and arbitrary authority. As familiar assumptions repeatedly collapse, her initial bewilderment gradually gives way to resistance, culminating in a rejection of the royal court’s absurd proceedings before she awakens.',
    chapters: [
      chapter(
        1,
        'Identity beneath the Surface',
        `Distracted from the uneventful afternoon she shares with her sister, Alice pursues a watch-carrying rabbit whose improbable behaviour promises an escape from boredom. Her descent deposits her among locked doors, establishing a pattern in which apparently straightforward desires encounter increasingly elaborate obstacles.

The garden visible beyond a miniature doorway becomes an elusive destination, while successive transformations undermine the bodily stability she has previously taken for granted. Her distress produces a pool of tears that, after another reduction in size, becomes an environment she must physically navigate alongside unfamiliar creatures.

Conversations offer little reassurance: the animals misunderstand her intentions, and the caterpillar’s questioning exposes the inadequacy of explanations grounded in an unchanging sense of self. Nevertheless, learning to regulate her size through pieces of mushroom gives Alice a practical means of negotiating a world whose conventions remain obscure.`,
        47,
      ),
      chapter(
        2,
        'The Fragility of Authority',
        `Although the Cheshire Cat appears more accommodating than many of Wonderland’s inhabitants, its guidance leads Alice toward encounters that further destabilise ordinary expectations of meaning. At the tea party, conversational rituals become mechanisms of exclusion, as interruptions and circular arguments prevent any mutually intelligible exchange from developing.

In the royal garden, the Queen of Hearts controls a game whose changing rules reveal a political hierarchy sustained less by coherent principles than by habitual submission to intimidation. During the subsequent trial over stolen tarts, procedural absurdity exposes the distance between the court’s theatrical claims to justice and its indifference to evidence.

As her physical stature increases, Alice’s willingness to accept these performances diminishes, allowing her to challenge pronouncements that previously appeared overwhelming or beyond dispute. Her dismissal of the assembled cards dissolves their apparent authority, and the threatening scene gives way to an awakening beside her sister.`,
        44,
      ),
    ],
  },
];
