import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowRight, Check, Loader2, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, type SelectOption } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { generateQuiz, type GeneratedQuizQuestion } from "@/services/api";

type Question = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string | null;
};

type Filiere = {
  id: string;
  label: string;
  description: string;
  tone: string;
};

type Difficulty = "facile" | "moyen" | "difficile";

const FILIERES: Filiere[] = [
  {
    id: "informatique",
    label: "Génie Informatique",
    description: "Algorithmique, logique, mathématiques et culture numérique.",
    tone: "blue",
  },
  {
    id: "electrique",
    label: "Génie Électrique",
    description: "Électricité, électronique et physique appliquée.",
    tone: "amber",
  },
  {
    id: "mecanique",
    label: "Génie Mécanique",
    description: "Mécanique, matériaux et physique générale.",
    tone: "mint",
  },
];

const DIFFICULTIES: SelectOption<Difficulty>[] = [
  { value: "facile", label: "Facile" },
  { value: "moyen", label: "Moyen" },
  { value: "difficile", label: "Difficile" },
];

const QUESTION_COUNT = 5;

export function Quiz() {
  const [filiere, setFiliere] = useState<Filiere | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("moyen");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const stateTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (filiere && !loading) stateTitle.current?.focus();
  }, [filiere, current, finished, loading]);

  const score = useMemo(
    () => answers.reduce((acc, ans, i) => acc + (ans === questions[i]?.correctIndex ? 1 : 0), 0),
    [answers, questions],
  );

  function reset() {
    setFiliere(null);
    setQuestions([]);
    setError(null);
    setCurrent(0);
    setAnswers([]);
    setSelected(null);
    setFinished(false);
  }

  async function startQuiz(f: Filiere) {
    setFiliere(f);
    setLoading(true);
    setError(null);
    setQuestions([]);
    setCurrent(0);
    setAnswers([]);
    setSelected(null);
    setFinished(false);
    try {
      const data = await generateQuiz(f.label, QUESTION_COUNT, difficulty);
      const cleaned: Question[] = (data.questions || [])
        .filter((q: GeneratedQuizQuestion) => q.options && q.options.length >= 2)
        .map((q) => ({
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        }));
      if (cleaned.length === 0) throw new Error("Aucune question générée.");
      setQuestions(cleaned);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Échec de génération du quiz.");
    } finally {
      setLoading(false);
    }
  }

  function validate() {
    if (selected === null) return;
    const nextAnswers = [...answers, selected];
    setAnswers(nextAnswers);
    setSelected(null);
    if (current + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrent((c) => c + 1);
    }
  }

  if (!filiere) {
    return (
      <PageContainer className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-surface px-4 py-3 shadow-soft">
          <div>
            <h2 className="text-lg font-bold leading-tight tracking-tight">Choisissez votre filière</h2>
            <p className="mt-1 text-sm text-muted">Le quiz est généré selon la filière et la difficulté sélectionnées.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-muted">Difficulté</span>
            <Select label="Difficulté" value={difficulty} options={DIFFICULTIES} onChange={setDifficulty} className="min-w-32" />
          </div>
        </div>

        <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FILIERES.map((program) => (
            <Card key={program.id} data-tone={program.tone} className="aurora-feature relative flex flex-col">
              <div className="quiz-art relative h-40 overflow-hidden rounded-t-2xl border-b sm:h-48 xl:h-56">
                <img src={`/quiz/${program.id}.webp`} alt="" width={640} height={427} className="absolute inset-0 h-full w-full object-contain p-2 sm:p-3" />
              </div>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{program.label}</CardTitle>
                <p className="text-sm leading-relaxed text-muted">{program.description}</p>
              </CardHeader>
              <CardContent className="mt-auto pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => startQuiz(program)}
                  aria-label={`Générer un quiz IA · ${program.label}`}
                  className="w-full justify-between gap-2 bg-surface-muted px-3 text-primary after:absolute after:inset-0 after:rounded-2xl"
                >
                  <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" aria-hidden="true" /> Générer un quiz IA</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    );
  }

  if (loading || error) {
    return (
      <PageContainer className="grid content-start justify-items-center pt-6 sm:pt-12">
        <Card className="w-full max-w-md text-center">
          <CardHeader className="items-center pt-6">
            <span className="aurora-icon h-11 w-11 rounded-xl" data-tone={filiere.tone}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <AlertCircle className="h-5 w-5" aria-hidden="true" />}
            </span>
            <h2 ref={stateTitle} tabIndex={-1} className="mt-2 text-lg font-bold tracking-tight">
              {loading ? "Génération du quiz…" : "Le quiz est indisponible"}
            </h2>
            <p className="text-sm text-muted">{filiere.label} · {difficulty}</p>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted" role="status">Les questions sont en cours de préparation.</p>
            ) : (
              <>
                <p className="notice mb-3 justify-center" data-state="error" role="alert">{error}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => startQuiz(filiere)} className="gap-2"><RotateCcw className="h-4 w-4" aria-hidden="true" /> Réessayer</Button>
                  <Button variant="ghost" onClick={reset}>Retour</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);

    return (
      <PageContainer className="max-w-4xl space-y-4">
        <Card className="aurora-feature" data-tone={filiere.tone}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="aurora-icon h-12 w-12 rounded-xl"><Trophy className="h-6 w-6" aria-hidden="true" /></span>
              <div>
                <h2 ref={stateTitle} tabIndex={-1} className="text-lg font-bold">Résultat du quiz</h2>
                <p className="text-sm text-muted">{filiere.label} · {difficulty}</p>
              </div>
            </div>
            <div className="tabular-nums">
              <p className="text-2xl font-bold leading-none text-primary">{score} / {questions.length}</p>
              <p className="mt-1 text-xs text-muted">{pct} % de bonnes réponses</p>
            </div>
          </CardContent>
        </Card>

        <section aria-labelledby="quiz-review">
          <h2 id="quiz-review" className="mb-2 text-base font-bold">Correction</h2>
          <ol className="grid gap-2">
            {questions.map((question, index) => {
              const correct = answers[index] === question.correctIndex;
              return (
                <li key={index}>
                  <Card className="flex items-start gap-3 p-3">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${correct ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                      {correct ? <Check className="h-4 w-4" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                      <h3 className="text-sm font-bold">{index + 1}. {question.question}</h3>
                      <p className={`text-xs font-semibold ${correct ? "text-success" : "text-danger"}`}>{correct ? "Bonne réponse" : "Réponse incorrecte"}</p>
                      <p className="text-sm text-muted">Votre réponse · {question.options[answers[index]]}</p>
                      {!correct && <p className="text-sm text-success">Réponse attendue · {question.options[question.correctIndex]}</p>}
                      {question.explanation && <p className="text-sm leading-relaxed text-muted">{question.explanation}</p>}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ol>
        </section>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={reset}>Changer de filière</Button>
          <Button className="gap-2" onClick={() => startQuiz(filiere)}><Sparkles className="h-4 w-4" aria-hidden="true" /> Nouveau quiz IA</Button>
        </div>
      </PageContainer>
    );
  }

  const question = questions[current];

  return (
    <PageContainer className="max-w-4xl space-y-3">
      <Card className="p-3 sm:p-4" data-tone={filiere.tone}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{filiere.label}</Badge>
            <span className="text-xs font-semibold tabular-nums text-muted">Question {current + 1} sur {questions.length}</span>
          </div>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Changer de filière
          </Button>
        </div>
        <div role="progressbar" aria-label="Questions répondues" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={current} className="h-2 overflow-hidden rounded-full bg-surface-muted">
          <div className="h-full rounded-full bg-gradient-brand transition-[width] duration-200" style={{ width: `${(current / questions.length) * 100}%` }} />
        </div>
      </Card>

      <Card>
        <CardHeader>
          <h2 ref={stateTitle} tabIndex={-1} className="text-lg font-bold leading-snug">{question.question}</h2>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2" role="group" aria-label="Réponses proposées">
            {question.options.map((option, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setSelected(index)}
                aria-pressed={selected === index}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-surface-muted/50 p-2.5 text-left text-sm font-medium transition-colors hover:border-primary/50 hover:bg-accent-soft aria-pressed:border-focus aria-pressed:bg-accent-soft"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border bg-surface text-xs font-bold text-primary" aria-hidden="true">
                  {String.fromCharCode(65 + index)}
                </span>
                <span className="min-w-0 [overflow-wrap:anywhere]">{option}</span>
                {selected === index && <Check className="ml-auto h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="mt-3 flex justify-end">
            <Button className="gap-2" disabled={selected === null} onClick={validate}>
              {current + 1 >= questions.length ? "Terminer le quiz" : "Question suivante"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
