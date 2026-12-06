import { useSession } from '@/lib/session';
import { VocabularyContent } from './partials/VocabularyContent';

export default function Vocabulary() {
  const id = useSession((s) => s.user?.id);
  return id ? <VocabularyContent key={id} id={id} /> : null;
}
