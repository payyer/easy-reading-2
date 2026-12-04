declare module 'wink-lemmatizer' {
  const lemma: {
    noun(s: string): string;
    verb(s: string): string;
    adjective(s: string): string;
  };
  export default lemma;
}
