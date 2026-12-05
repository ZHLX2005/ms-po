// 跟手练习：两层全屏页，靠路径分层，不靠侧栏切换。
//   #/music-practice        曲目库 —— 一屏看到所有谱子
//   #/music-practice/<id>   单曲目练习页 —— 谱面 / 控制条 / 钢琴，全屏专注
//
// 后端只存谱子（music-practice.score.*，由 agent 识别后落盘）；
// 练习体验全在前端：示范播放、跟手判对错、拖动进度、分句 / A–B 循环、变速、节拍器。
import { useParams, useSearchParams } from 'react-router-dom';
import PracticeLibrary from './components/PracticeLibrary';
import PracticeStage from './components/PracticeStage';
import { useScores } from './useScores';
import '../../assets/music-stage.css';
import './style.css';

export default function MusicPracticePage() {
  const { scoreId } = useParams();
  const [params] = useSearchParams();
  // 老的深链（?score=<id>）继续认，免得收藏的链接失效
  const id = scoreId || params.get('score') || '';
  const store = useScores();

  return id ? (
    <PracticeStage id={id} scores={store.scores} loading={store.loading} />
  ) : (
    <PracticeLibrary scores={store.scores} storedIds={store.storedIds} loading={store.loading} error={store.error} refresh={store.refresh} />
  );
}
