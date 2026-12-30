import { ArrowRight, Sparkles } from 'lucide-react';
import { advanceQuiz, answerQuiz, type Difficulty, type QuizCard } from '@/lib/daviEngine';

export default function TopicQuiz({ quiz, onChange, onFinish }: {
  quiz: QuizCard;
  onChange: (quiz: QuizCard) => void;
  onFinish: (rating: Difficulty) => void;
}) {
  return (
    <section className="lesson-quiz-wrap">
      {quiz.finished ? (
        <div className="quiz-card done">
          <div className="quiz-header">
            <span className="quiz-badge"><Sparkles size={12} /> Quiz concluído</span>
            <span className="quiz-counter">{quiz.correctCount}/{quiz.questions.length}</span>
          </div>
          <p className="quiz-question">Como você achou o tema <strong>{quiz.topicTitle}</strong>?</p>
          <div className="quiz-rating">
            <button onClick={() => onFinish('hard')}>Difícil</button>
            <button onClick={() => onFinish('ok')}>No ponto</button>
            <button onClick={() => onFinish('easy')}>Fácil</button>
          </div>
        </div>
      ) : (
        <div className="quiz-card">
          <div className="quiz-header">
            <span className="quiz-badge"><Sparkles size={12} /> Quiz da Davi</span>
            <span className="quiz-counter">{quiz.currentIndex + (quiz.answered ? 0 : 1)}/{quiz.questions.length}</span>
          </div>
          <p className="quiz-question">{quiz.questions[quiz.currentIndex].prompt}</p>
          <div className="quiz-options">
            {quiz.questions[quiz.currentIndex].options.map((option, index) => (
              <button
                key={option}
                className={'quiz-option' + (quiz.answered ? (index === quiz.questions[quiz.currentIndex].answerIndex ? ' correct' : index === quiz.selected ? ' wrong' : '') : '')}
                disabled={quiz.answered}
                onClick={() => onChange(answerQuiz(quiz, index))}
              >
                {option}
              </button>
            ))}
          </div>
          {quiz.answered && (
            <div className="quiz-next-row">
              <small>{quiz.questions[quiz.currentIndex].hint}</small>
              {!quiz.finished && (
                <button className="quiz-next" onClick={() => onChange(advanceQuiz(quiz))}>Próxima <ArrowRight size={14} /></button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
