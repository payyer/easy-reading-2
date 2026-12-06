import { useSession } from '@/lib/session';
import { ContinueReading } from './partials/ContinueReading';
import { BooksSection } from './partials/BooksSection';
import { CallToAction } from './partials/CallToAction';
import { DemoSection } from './partials/DemoSection';
import { HeroSection } from './partials/HeroSection';
import { LevelsSection } from './partials/LevelsSection';
import { VocabularySection } from './partials/VocabularySection';

const homeClasses = [
  'group-data-[motion=off]/motion:**:animate-none! group-data-[motion=off]/motion:**:transition-none!',
  'group-data-[motion=off]/motion:**:before:animate-none! group-data-[motion=off]/motion:**:after:animate-none!',
  '[&_img]:render-pixelated [&_a]:text-inherit **:focus-visible:outline-3 **:focus-visible:outline-dashed',
  '**:focus-visible:outline-offset-8 [&_section[id]]:scroll-mt-20 [&_[data-cefr]]:bg-leaf [&_[data-cefr]]:text-on-color',
  '[&_[data-cefr=C1]]:bg-berry [&_[data-cefr=A2]]:bg-sky w-full min-h-screen bg-bg text-ink font-pixel-vi text-ui leading-6',
].join(' ');

export default function Home() {
  const user = useSession((s) => s.user);

  return (
    <div className={homeClasses}>
      <HeroSection />
      {user && (
        <div className="max-w-310 p-8 m-auto">
          <ContinueReading />
        </div>
      )}

      <LevelsSection />

      <DemoSection />

      <BooksSection />

      <VocabularySection />

      <CallToAction user={user} />
    </div>
  );
}
