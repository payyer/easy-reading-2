import type { Chapter } from '@easyreading/shared';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
export function ChapterQuiz({ quiz }: { quiz: Chapter['quiz'] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [graded, setGraded] = useState(false);
  if (!quiz.length) return null;
  const score = quiz.filter((q, i) => answers[i] === q.answer).length;
  return (
    <section
      className="mx-auto my-10 max-w-prose space-y-5"
      aria-label="Kiểm tra đọc hiểu"
    >
      <h2 className="text-xl leading-7 font-bold">Kiểm tra đọc hiểu</h2>
      {quiz.map((q, i) => (
        <fieldset key={i} className="space-y-2" disabled={graded}>
          <legend>
            {i + 1}. {q.question}
          </legend>
          {q.options.map((option, j) => (
            <label key={j} className="block">
              <input
                type="radio"
                name={`quiz-${i}`}
                checked={answers[i] === j}
                onChange={() => setAnswers((a) => ({ ...a, [i]: j }))}
              />{' '}
              {option}
            </label>
          ))}
          {graded && (
            <p className="font-semibold">
              <strong>{answers[i] === q.answer ? 'Đúng' : 'Chưa đúng'}.</strong>{' '}
              Đáp án đúng: {q.options[q.answer]}
            </p>
          )}
        </fieldset>
      ))}
      {graded ? (
        <div role="status">
          <Mascot
            mood={
              score === quiz.length
                ? 'happy'
                : score === 0
                  ? 'confused'
                  : 'surprised'
            }
          />
          <p>
            Kết quả: {score}/{quiz.length}
          </p>
          <Button
            onClick={() => {
              setAnswers({});
              setGraded(false);
            }}
          >
            Làm lại
          </Button>
        </div>
      ) : (
        <Button
          disabled={Object.keys(answers).length !== quiz.length}
          onClick={() => setGraded(true)}
        >
          Chấm điểm
        </Button>
      )}
    </section>
  );
}
