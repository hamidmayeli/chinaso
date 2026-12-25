import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import GameTabs from '../components/GameTabs';
import { useKind } from '../components/useKind';
import { unlockAudio } from '../components/sounds';
import { Bottom, Header, Icon, Screen } from '../components/ui';
import { STARTED_HERE, useBack } from '../components/useBack';
import { lessonTexts } from '../i18n/lessons';
import { useLanguage } from '../i18n/useLanguage';
import Lesson from '../tutorial/Lesson';
import { kindOf, LESSON_IDS, LESSONS, loadLearned, type LessonId } from '../tutorial/lessons';

/** All lessons, with the ones done ticked off. */
export function Lessons() {
  const { t, num, language } = useLanguage();
  const navigate = useNavigate();
  const { back, replace } = useBack('/');
  const kind = useKind();
  const ids = LESSONS[kind];
  const [learned] = useState(() => loadLearned() ?? []);
  const next = ids.find(id => !learned.includes(id));
  const open = (id: LessonId) => {
    unlockAudio();
    void navigate(`/learn/${id}`);
  };
  return (
    <Screen>
      <Header title={t('learn')}>{t('learnText')}</Header>
      <GameTabs value={kind} onChange={other => replace(`/learn?game=${other}`)} />
      <ol className="flex flex-col gap-2 pb-2">
        {ids.map((id, i) => (
          <li key={id}>
            <button type="button" onClick={() => open(id)} className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-start ${id === next ? 'bg-white text-ink' : 'bg-deep'}`}>
              <span className="w-6 text-center font-title text-2xl">{num(i + 1)}</span>{' '}
              <b className="min-w-0 flex-1">{lessonTexts[language].lessons[id].title}</b>
              {learned.includes(id) && <>{' '}<span className="sr-only">{t('learned')}</span><Icon path="M5 13l5 5L20 7" className="size-5.5 text-fresh" /></>}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => void navigate(`/rules?game=${kind}`)} className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-xl bg-line px-3.5 py-2 text-start">
        <span className="grid w-6 place-items-center"><Icon path="M12 6.500C10 5 7 4.500 3 5v13.500c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500V5c-4-.5-7 0-9 1.500zM12 6.500V20" /></span>
        <b className="min-w-0 flex-1">{t('howToPlay')}</b>
        <Icon path="M9 5l7 7-7 7" className="size-5.5 shrink-0 rtl:-scale-x-100" />
      </button>
      <div className="sticky bottom-0 mt-auto">
        <Bottom>
          <div className="flex gap-2">
            <button type="button" className="btn btn-quiet flex-1" onClick={back}>{t('back')}</button>
            <button type="button" className="btn btn-main flex-1" onClick={() => open(next ?? ids[0])}>{t(next && next !== ids[0] ? 'goOnLearning' : 'startLearning')}</button>
          </div>
        </Bottom>
      </div>
    </Screen>
  );
}

export function LessonPage() {
  const { lesson } = useParams();
  const id = LESSON_IDS.find(other => other === lesson);
  const { back, replace } = useBack(id ? `/learn?game=${kindOf(id)}` : '/learn');
  const [attempt, setAttempt] = useState(0);
  if (!id) return <Navigate to="/learn" replace state={STARTED_HERE} />;
  const ids = LESSONS[kindOf(id)];
  const next = ids.at(ids.indexOf(id) + 1);
  return (
    <Lesson key={`${lesson} ${attempt}`} id={id} onAgain={() => setAttempt(attempt + 1)} onClose={back}
      onNext={id !== ids.at(-1) ? () => replace(`/learn/${next}`) : null} />
  );
}
