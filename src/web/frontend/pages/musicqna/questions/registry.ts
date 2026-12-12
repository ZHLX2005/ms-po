// 问题注册表：新增一个概念 = 在对应子目录写一份 QuestionSpec，然后在这里登记。
// 页面、filter、键盘深链都只依赖 QUESTION 列表，不写死任何一道题。
import type { QuestionSpec } from '../types';
import { chordQuestions } from './chords';
import { compareQuestions } from './compare';
import { intervalQuestions } from './intervals';
import { keyQuestions } from './keys';
import { keySignatureQuestions } from './key-signature';
import { quizQuestions } from './quiz';
import { rhythmQuestions } from './rhythm';
import { scaleQuestions } from './scales';
import { scenarioQuestions } from './scenarios';
import { transposeScenario } from './scenario-transpose';
import { fifthsScenario } from './scenario-fifths';
import { scoreAnatomyScenario } from './scenario-score-anatomy';
import { keyRecognitionScenario } from './scenario-key-recognition';
import { keyOrderScenario } from './scenario-key-order';
import { staffQuestions } from './staff';
import { staffReadingQuestions } from './staff-reading';
import { timbreQuestions } from './timbre';

export const QUESTIONS: QuestionSpec[] = [
  // 场景题排最前：列表页会把它们单独置顶成「知识点」宽卡
  ...scenarioQuestions,
  ...transposeScenario,
  ...fifthsScenario,
  ...scoreAnatomyScenario,
  ...keyRecognitionScenario,
  ...keyOrderScenario,
  ...scaleQuestions,
  ...chordQuestions,
  ...intervalQuestions,
  ...rhythmQuestions,
  ...keyQuestions,
  ...keySignatureQuestions,
  ...staffQuestions,
  ...staffReadingQuestions,
  ...timbreQuestions,
  ...compareQuestions,
  ...quizQuestions,
];

export const QUESTION_TAGS = Array.from(new Set(QUESTIONS.flatMap((q) => q.tags))).sort();

export function findQuestion(slug: string | undefined): QuestionSpec | undefined {
  return QUESTIONS.find((q) => q.slug === slug);
}

export function defaultQuestion(): QuestionSpec {
  return QUESTIONS[0]!;
}

export const SETTINGS_SLUG = 'settings';
export const COOKBOOK_SLUG = 'cookbook';

