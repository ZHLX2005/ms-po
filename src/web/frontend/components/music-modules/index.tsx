// 两个音乐模块的切换条。
// 知识问答（Q&A）与跟手练习是**并列的独立模块**，各自一条路由、各自一个页面目录；
// 这里只在左栏顶部给出入口，模块之间不共享任何内容或状态。
import { NavLink } from 'react-router-dom';

export type MusicModuleId = 'qna' | 'practice';

const ITEMS: { id: MusicModuleId; to: string; label: string; hint: string }[] = [
  { id: 'qna', to: '/musicqna', label: '知识问答', hint: '一题一页 · 讲解' },
  { id: 'practice', to: '/music-practice', label: '跟手练习', hint: '五线谱 · 跟弹' },
];

export default function MusicModules({ active }: { active: MusicModuleId }) {
  return (
    <nav className="mm-switch" aria-label="音乐模块">
      {ITEMS.map((it) => (
        <NavLink key={it.id} to={it.to} className={`mm-item${it.id === active ? ' on' : ''}`}>
          <b>{it.label}</b>
          <em>{it.hint}</em>
        </NavLink>
      ))}
    </nav>
  );
}
