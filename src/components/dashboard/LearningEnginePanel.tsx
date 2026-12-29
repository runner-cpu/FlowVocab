import { Brain, Flame, Gauge, Repeat2, Route, ShieldCheck } from 'lucide-react'

const ENGINE_POINTS = [
  {
    icon: Gauge,
    title: '自适应难度',
    body: '根据最近 10 题的正确率和用时，在 5 个档位之间调整难度。档位反映练习表现，不能用来推算考试成绩。'
  },
  {
    icon: Repeat2,
    title: '间隔重复',
    body: '默认采用 FSRS-4.5 遗忘曲线调度（可在设置中切换回经典 1/3/7/15/30 天档位），支持未到期防刷与高频易错词识别。'
  },
  {
    icon: Route,
    title: '错因路由',
    body: '根据题型和作答匹配 10 类提示。遇到已收录的形近词时，可对照它们的词义和用法。'
  },
  {
    icon: Flame,
    title: '无焦虑激励',
    body: '连续答对 5 题后，接下来最多 3 题可获得双倍经验。答错会中断连击，已经获得的经验会保留。'
  }
] as const

/**
 * 教学设计说明面板：向学习者说明引擎背后的间隔重复与错因诊断逻辑。
 * 纯展示组件，不访问 store；口径与 engine/forget.ts、engine/combo.ts、engine/errorRouting.ts 一致。
 */
export default function LearningEnginePanel() {
  return (
    <section className="card learning-engine" aria-labelledby="learning-engine-title">
      <div className="card-title" id="learning-engine-title">
        <Brain size={16} /> 学习引擎 <span className="chart-hint">为什么这样设计</span>
      </div>
      <div className="engine-grid">
        {ENGINE_POINTS.map((point) => {
          const Icon = point.icon
          return (
            <div className="engine-item" key={point.title}>
              <span className="engine-item-icon" aria-hidden><Icon size={15} /></span>
              <div>
                <strong>{point.title}</strong>
                <p>{point.body}</p>
              </div>
            </div>
          )
        })}
      </div>
      <p className="engine-footnote">
        <ShieldCheck size={13} aria-hidden /> 学习进度保存在本机。断网时可练习已缓存的内容，语音识别可能需要联网。
      </p>
    </section>
  )
}
