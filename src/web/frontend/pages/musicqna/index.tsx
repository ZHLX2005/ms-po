// 知识问答：两层全屏页。
//   #/musicqna            问题库 —— 搜索 / 标签 / 全部问题
//   #/musicqna/<slug>     一题一页 —— 讲解 + 演示 + 钢琴
//   #/musicqna/cookbook   Cookbook 手册
// 键盘与钢琴设置已经沉到更内层的 #/music-keys（旧的 #/musicqna/settings 仍然认）。
import { Navigate, useParams } from 'react-router-dom';
import QuestionIndex from './components/QuestionIndex';
import QuestionStage from './components/QuestionStage';
import { COOKBOOK_SLUG, QUESTIONS, QUESTION_TAGS, SETTINGS_SLUG, findQuestion } from './questions/registry';
import '../../assets/music-stage.css';
import './style.css';

export default function MusicQnaPage() {
  const { slug } = useParams();

  if (!slug) return <QuestionIndex questions={QUESTIONS} tags={QUESTION_TAGS} />;
  if (slug === SETTINGS_SLUG) return <Navigate to="/music-keys" replace state={{ from: '/musicqna' }} />;

  const question = findQuestion(slug);
  const cookbook = slug === COOKBOOK_SLUG;
  // 未知 slug 不再悄悄跳到第一题——回问题库，让用户自己挑
  if (!question && !cookbook) return <Navigate to="/musicqna" replace />;

  return <QuestionStage question={question} cookbook={cookbook} />;
}
