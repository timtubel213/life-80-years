import { TreeHoleWidget } from './components/TreeHoleWidget';
import { loadPrivateDrafts, savePrivateDrafts, type PrivateEventDraft } from './data/privateEvents';
import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toPng } from 'html-to-image'
import ReactECharts from 'echarts-for-react'
import {
  Heart,
  Coins,
  BookOpen,
  Users,
  Compass,
  Award,
  Calendar,
  RefreshCw,
  Share2,
  GitBranch,
  FileText,
  CheckCircle2,
  ChevronRight,
  Globe,
  Sliders,
} from 'lucide-react'
import {
  createInitialLife,
  advanceOneYear,
  chooseEventOption,
  advanceToNextEventOrEnd,
  finalizeLifeRun,
} from './engine/simulator'
import {
  extractBranchPoints,
  branchAndRerun,
  compareLifeRuns,
} from './engine/branching'
import { COUNTRIES, START_YEAR, END_YEAR, countryById } from './data/historyData'
import type {
  SimState,
  LifeRun,
  HistoryEvent,
  CountryId,
  FamilyClass,
  Gender,
  LifeMode,
  BranchComparison,
} from './engine/types'

type AppView = 'welcome' | 'playing' | 'ended' | 'branching' | 'comparison'

export default function App() {
  const [secretClicks, setSecretClicks] = useState(0);
  const [showWorkshop, setShowWorkshop] = useState(false);
  const [privateList, setPrivateList] = useState<PrivateEventDraft[]>(() => loadPrivateDrafts());
  const [draftForm, setDraftForm] = useState<Omit<PrivateEventDraft, 'id'>>({
    year: 1998, minAge: 22, title: '', summary: '',
    choiceALabel: '南下闯荡', choiceADetail: '背起行囊奔赴沿海新城，在时代浪潮中开辟新天地。',
    choiceATag: '敢为人先', choiceAWealth: 8, choiceAKnowledge: 4, choiceASocial: 5,
    choiceBLabel: '扎根故土', choiceBDetail: '守在熟悉的家乡深耕本业，岁月安稳静好。',
    choiceBTag: '守望乡梓', choiceBWealth: 3, choiceBKnowledge: 3, choiceBSocial: 7
  });
  const handleChopClick = () => {
    const next = secretClicks + 1;
    if (next >= 5) { setSecretClicks(0); setShowWorkshop(true); } else { setSecretClicks(next); }
  };
  const handleAddPrivate = () => {
    if (!draftForm.title.trim() || !draftForm.summary.trim()) return;
    const updated = [{ ...draftForm, id: String(Date.now()) }, ...privateList];
    setPrivateList(updated); savePrivateDrafts(updated);
    setDraftForm({ ...draftForm, title: '', summary: '' });
  };
  const handleDeletePrivate = (id: string) => {
    const updated = privateList.filter((item) => item.id !== id);
    setPrivateList(updated); savePrivateDrafts(updated);
  };
  const [view, setView] = useState<AppView>('welcome')

  // Creation options
  const [mode, setMode] = useState<LifeMode>('blind')
  const [customCountry, setCustomCountry] = useState<CountryId>('CN')
  const [customYear, setCustomYear] = useState<number>(1946)
  const [customGender, setCustomGender] = useState<Gender>('male')
  const [customClass, setCustomClass] = useState<FamilyClass>('working')
  const [parentDecade, setParentDecade] = useState<number>(1920)

  // Simulation state
  const [simState, setSimState] = useState<SimState | null>(null)
  const [pendingEvent, setPendingEvent] = useState<HistoryEvent | null>(null)
  const [finalRun, setFinalRun] = useState<LifeRun | null>(null)

  // Branching / Comparison state
  const [originalRun, setOriginalRun] = useState<LifeRun | null>(null)
  const [comparison, setComparison] = useState<BranchComparison | null>(null)
  const [selectedBranchPointYear, setSelectedBranchPointYear] = useState<number | null>(null)
  const [selectedNewChoiceId, setSelectedNewChoiceId] = useState<string>('')

  // Export ref
  const archiveRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)

  // Start new life
  const handleStart = () => {
    const state = createInitialLife({
      seed: Math.floor(Math.random() * 10000000),
      mode,
      parentDecade: mode === 'parents' ? parentDecade : undefined,
      customCountry: mode === 'custom' ? customCountry : undefined,
      customYear: mode === 'custom' ? customYear : undefined,
      customGender: mode === 'custom' ? customGender : undefined,
      customClass: mode === 'custom' ? customClass : undefined,
    })
    setSimState(state)
    setPendingEvent(null)
    setFinalRun(null)
    setOriginalRun(null)
    setComparison(null)
    setView('playing')
  }

  // Advance 1 year
  const handleAdvance = () => {
    if (!simState) return
    const res = advanceOneYear(simState, false)
    setSimState({ ...res.state })
    if (res.needsChoice) {
      setPendingEvent(res.needsChoice)
    } else {
      setPendingEvent(null)
    }

    if (res.state.ended || !res.state.alive) {
      const run = finalizeLifeRun(res.state)
      setFinalRun(run)
      setOriginalRun(run)
      setView('ended')
    }
  }

  // Auto advance to next event or end
  const handleFastForward = () => {
    if (!simState) return
    const res = advanceToNextEventOrEnd(simState)
    setSimState({ ...res.state })
    if (res.needsChoice) {
      setPendingEvent(res.needsChoice)
    } else {
      setPendingEvent(null)
    }

    if (res.state.ended || !res.state.alive) {
      const run = finalizeLifeRun(res.state)
      setFinalRun(run)
      setOriginalRun(run)
      setView('ended')
    }
  }

  // Make choice for event
  const handleMakeChoice = (eventId: string, choiceId: string) => {
    if (!simState) return
    const res = chooseEventOption(simState, eventId, choiceId)
    setSimState({ ...res.state })
    setPendingEvent(null)
    if (res.needsChoice) {
      setPendingEvent(res.needsChoice)
    }

    if (res.state.ended || !res.state.alive) {
      const run = finalizeLifeRun(res.state)
      setFinalRun(run)
      setOriginalRun(run)
      setView('ended')
    }
  }

  // Export image
  const handleExportImage = async () => {
    if (!archiveRef.current) return
    try {
      setExporting(true)
      const dataUrl = await toPng(archiveRef.current, { cacheBust: true, quality: 0.95 })
      const link = document.createElement('a')
      link.download = `岁月长河 · 中国-${finalRun?.name || '档案'}.png`
      link.href = dataUrl
      link.click()
    } catch (err) {
      console.error('导出海报失败:', err)
      alert('导出海报失败，请稍后重试')
    } finally {
      setExporting(false)
    }
  }

  const profile = simState ? countryById(simState.countryId) : null
  const currentRecord = simState?.records[simState.records.length - 1]

  return (
    <div className="min-h-screen flex flex-col items-center justify-start p-3 sm:p-6 text-[#241c15] selection:bg-[#e7c2c2]">
      {/* Top Header / Stamp */}
      <header className="w-full max-w-4xl flex items-center justify-between pb-4 mb-4 border-b border-[#241c15]/20">
        <div className="flex items-center gap-3">
          <div onClick={handleChopClick} className="chop text-sm font-bold cursor-pointer select-none">绝密档案</div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-widest font-serif">岁月长河 · 中国</h1>
            <p className="text-xs text-[#5e4c3a] tracking-wider">1949–2026 · 中国时代人生与平行抉择推演</p>
          </div>
        </div>
        {view !== 'welcome' && (
          <button
            onClick={() => setView('welcome')}
            className="px-3 py-1.5 text-xs font-bold border border-[#241c15]/40 rounded hover:bg-[#241c15]/10 transition flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> 重新投胎
          </button>
        )}
      </header>

      {/* Main Container */}
      <main className="w-full max-w-4xl flex-1 flex flex-col items-center">
        {/* WELCOME VIEW */}
        {view === 'welcome' && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="sheet w-full p-6 sm:p-10 rounded-lg shadow-xl border border-[#b89b6a] space-y-8"
          >
            <div className="text-center space-y-3">
              <span className="inline-block px-3 py-1 bg-[#9c2b2b]/10 text-[#9c2b2b] text-xs font-bold tracking-widest rounded-full uppercase">
                Historical Simulation 1949–2026
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-wide">在宏大历史的浪尖，抉择你的一生</h2>
              <p className="text-sm sm:text-base text-[#5e4c3a] max-w-2xl mx-auto leading-relaxed">
                从百废待兴到智能时代，横跨八十载风云变幻。每一次时代的号外降临，你的抉择都将决定一生命运与平行世界的走向。
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <button
                onClick={() => setMode('blind')}
                className={`p-5 rounded-lg border text-left transition flex flex-col justify-between gap-3 ${
                  mode === 'blind'
                    ? 'border-[#9c2b2b] bg-[#9c2b2b]/5 shadow-sm'
                    : 'border-[#b89b6a]/50 hover:border-[#b89b6a]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-lg flex items-center gap-2">
                      <Compass className="w-5 h-5 text-[#9c2b2b]" /> 盲盒模式
                    </span>
                    {mode === 'blind' && <CheckCircle2 className="w-5 h-5 text-[#9c2b2b]" />}
                  </div>
                  <p className="text-xs text-[#5e4c3a] leading-relaxed">
                    随机降生于 1949–2026 年中国大地的城市或乡村，体验未知的命运洪流。
                  </p>
                </div>
                <span className="text-[10px] text-[#9c2b2b] font-semibold tracking-wider uppercase">Recommended</span>
              </button>

              <button
                onClick={() => setMode('parents')}
                className={`p-5 rounded-lg border text-left transition flex flex-col justify-between gap-3 ${
                  mode === 'parents'
                    ? 'border-[#9c2b2b] bg-[#9c2b2b]/5 shadow-sm'
                    : 'border-[#b89b6a]/50 hover:border-[#b89b6a]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-lg flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#9c2b2b]" /> 年代抽选
                    </span>
                    {mode === 'parents' && <CheckCircle2 className="w-5 h-5 text-[#9c2b2b]" />}
                  </div>
                  <p className="text-xs text-[#5e4c3a] leading-relaxed">
                    指定父辈年代（50后至90后），推演特定代际的成长与时代印记。
                  </p>
                </div>
                {mode === 'parents' && (
                  <div className="pt-2">
                    <label className="text-xs font-semibold block mb-1">选择父辈生于年代：</label>
                    <select
                      value={parentDecade}
                      onChange={(e) => setParentDecade(Number(e.target.value))}
                      className="w-full text-xs p-1.5 rounded border border-[#b89b6a] bg-white/60 font-mono"
                    >
                      {[1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990].map((d) => (
                        <option key={d} value={d}>{d}年代</option>
                      ))}
                    </select>
                  </div>
                )}
              </button>

              <button
                onClick={() => setMode('custom')}
                className={`p-5 rounded-lg border text-left transition flex flex-col justify-between gap-3 ${
                  mode === 'custom'
                    ? 'border-[#9c2b2b] bg-[#9c2b2b]/5 shadow-sm'
                    : 'border-[#b89b6a]/50 hover:border-[#b89b6a]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-lg flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-[#9c2b2b]" /> 自定义开局
                    </span>
                    {mode === 'custom' && <CheckCircle2 className="w-5 h-5 text-[#9c2b2b]" />}
                  </div>
                  <p className="text-xs text-[#5e4c3a] leading-relaxed">
                    精准设定出生年份、性别及家境阶层。
                  </p>
                </div>
                {mode === 'custom' && (
                  <div className="space-y-2 pt-2 text-xs">
                    <div className="flex gap-2">
                      <select
                        value={customCountry}
                        onChange={(e) => setCustomCountry(e.target.value as CountryId)}
                        className="flex-1 p-1 rounded border border-[#b89b6a] bg-white/60 font-mono"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={START_YEAR}
                        max={END_YEAR}
                        value={customYear}
                        onChange={(e) => setCustomYear(Number(e.target.value))}
                        className="w-20 p-1 rounded border border-[#b89b6a] bg-white/60 font-mono text-center"
                      />
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={customGender}
                        onChange={(e) => setCustomGender(e.target.value as Gender)}
                        className="flex-1 p-1 rounded border border-[#b89b6a] bg-white/60"
                      >
                        <option value="male">男性</option>
                        <option value="female">女性</option>
                      </select>
                      <select
                        value={customClass}
                        onChange={(e) => setCustomClass(e.target.value as FamilyClass)}
                        className="flex-1 p-1 rounded border border-[#b89b6a] bg-white/60"
                      >
                        <option value="poor">寒门微光</option>
                        <option value="working">工薪家庭</option>
                        <option value="middle">书香殷实</option>
                        <option value="wealthy">富庶门第</option>
                      </select>
                    </div>
                  </div>
                )}
              </button>
            </div>

            <div className="text-center pt-4">
              <button
                onClick={handleStart}
                className="px-8 py-3 bg-[#241c15] text-[#f4ead6] font-bold text-lg rounded shadow-lg hover:bg-[#3c2e22] transition tracking-widest flex items-center gap-2 mx-auto"
              >
                开启八十年人生 <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}

        {/* PLAYING VIEW */}
        {view === 'playing' && simState && profile && currentRecord && (
          <div className="w-full space-y-4">
            {/* Top Status & Character Bar */}
            <div className="sheet p-4 rounded-lg shadow border border-[#b89b6a] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{profile.flag}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-lg">{simState.name}</h3>
                    <span className="text-xs px-2 py-0.5 bg-[#241c15]/10 rounded font-mono">
                      {simState.gender === 'male' ? '男' : '女'} · {simState.place}
                    </span>
                  </div>
                  <p className="text-xs text-[#5e4c3a]">
                    生于 {simState.birthYear} 年 · 预期大限 {simState.deathYear} 年
                  </p>
                </div>
              </div>

              {/* Stats Bar */}
              <div className="flex items-center gap-4 text-xs font-mono">
                <div className="flex items-center gap-1.5" title="健康状态">
                  <Heart className="w-4 h-4 text-red-700" />
                  <span className="font-bold">{Math.round(simState.stats.health)}</span>
                </div>
                <div className="flex items-center gap-1.5" title="财富指数">
                  <Coins className="w-4 h-4 text-amber-700" />
                  <span className="font-bold">{Math.round(simState.stats.wealth)}</span>
                </div>
                <div className="flex items-center gap-1.5" title="知识见识">
                  <BookOpen className="w-4 h-4 text-blue-700" />
                  <span className="font-bold">{Math.round(simState.stats.knowledge)}</span>
                </div>
                <div className="flex items-center gap-1.5" title="社会声望">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold">{Math.round(simState.stats.social)}</span>
                </div>
              </div>
            </div>

            {/* Newspaper / Yearly Vignette Sheet */}
            <motion.div
              key={currentRecord.year}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="sheet p-6 sm:p-8 rounded-lg shadow-xl border-2 border-[#241c15] relative overflow-hidden space-y-6"
            >
              {/* Newspaper Header */}
              <div className="text-center border-b-2 border-[#241c15] pb-4">
                <div className="flex justify-between items-center text-xs font-mono uppercase tracking-widest text-[#5e4c3a] mb-1">
                  <span>No. {currentRecord.year}</span>
                  <span className="font-bold text-[#9c2b2b]">岁月回声 · 时代号外</span>
                  <span>Age {currentRecord.age}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black font-serif tracking-wide my-1">
                  {currentRecord.headline || `${currentRecord.year} 年纪事`}
                </h2>
                <div className="text-xs text-[#5e4c3a] tracking-widest">
                  {profile.name} · {profile.nameEn}
                </div>
              </div>

              {/* Narrative Content */}
              <div className="space-y-4 font-serif leading-relaxed text-sm sm:text-base text-[#241c15] whitespace-pre-line py-2">
                {currentRecord.narrative}
              </div>

              {/* Tags & Deltas */}
              {currentRecord.tags && currentRecord.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#b89b6a]/50">
                  <span className="text-xs font-bold text-[#5e4c3a] self-center mr-1">获得印记：</span>
                  {currentRecord.tags.map((t, idx) => (
                    <span key={idx} className="text-xs px-2 py-0.5 bg-[#9c2b2b]/10 text-[#9c2b2b] rounded font-semibold">
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              <TreeHoleWidget year={simState.currentYear} age={currentRecord?.age ?? 0} city={(simState as any).city || (simState as any).hometown || '神州'} />
          {/* Action Controls */}
              <div className="pt-4 border-t border-[#241c15]/20 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#5e4c3a] font-mono">
                  当前年份: <span className="font-bold text-[#241c15]">{simState.currentYear}</span> / {END_YEAR}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleFastForward}
                    className="px-4 py-2 text-xs font-bold border border-[#241c15] rounded hover:bg-[#241c15]/10 transition flex items-center gap-1.5"
                  >
                    <Calendar className="w-4 h-4" /> 快进至下一事件
                  </button>
                  <button
                    onClick={handleAdvance}
                    className="px-6 py-2 bg-[#241c15] text-[#f4ead6] text-xs font-bold rounded shadow hover:bg-[#3c2e22] transition flex items-center gap-1.5 tracking-wider"
                  >
                    推进一年 <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* ENDED / SETTLEMENT VIEW */}
        {view === 'ended' && finalRun && (
          <div className="w-full space-y-6">
            <div ref={archiveRef} className="sheet p-6 sm:p-10 rounded-lg shadow-2xl border-2 border-[#241c15] space-y-8 relative">
              {/* Red Stamp */}
              <div className="absolute top-8 right-8 pointer-events-none">
                <div className="chop text-xl sm:text-2xl font-black p-2 border-4">
                  {finalRun.alive ? '完结归档' : '生平盖棺'}
                </div>
              </div>

              {/* Title Header */}
              <div className="text-center border-b-2 border-[#241c15] pb-6 space-y-2">
                <span className="text-xs font-mono tracking-widest uppercase text-[#5e4c3a]">
                  Post-War Eighty Years (1949–2026) · Official Dossier
                </span>
                <h2 className="text-3xl sm:text-4xl font-black tracking-wider">
                  {finalRun.name} 之生平档案
                </h2>
                <p className="text-xs text-[#5e4c3a]">
                  国籍：{countryById(finalRun.countryId).name} · 出生：{finalRun.birthYear} · 终局：{finalRun.endYear} ({finalRun.endYear - finalRun.birthYear}岁)
                </p>
              </div>

              {/* Cause of Death / Summary */}
              <div className="bg-[#e6d3ae]/50 p-4 rounded border border-[#b89b6a] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9c2b2b]">终局判定</div>
                <p className="text-sm font-serif leading-relaxed">
                  {finalRun.causeOfDeath || (finalRun.alive ? '安享八十年全景岁月' : '悄然离世')}
                </p>
              </div>

              {/* Epitaph */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold flex items-center gap-1.5 text-[#5e4c3a]">
                  <Award className="w-4 h-4 text-[#9c2b2b]" /> 史诗评语与定评
                </h3>
                <p className="text-sm sm:text-base font-serif leading-relaxed p-4 bg-white/40 rounded border border-[#b89b6a]/50">
                  {finalRun.epitaph}
                </p>
              </div>

              {/* Tags Cloud */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold flex items-center gap-1.5 text-[#5e4c3a]">
                  <FileText className="w-4 h-4 text-[#9c2b2b]" /> 一生佩挂印记
                </h3>
                <div className="flex flex-wrap gap-2">
                  {finalRun.tags.map((t, idx) => (
                    <span key={idx} className="text-xs px-2.5 py-1 bg-[#241c15] text-[#f4ead6] rounded font-semibold">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              {/* Stats Chart */}
              <div className="space-y-2 pt-2">
                <h3 className="text-sm font-bold flex items-center gap-1.5 text-[#5e4c3a]">
                  <Globe className="w-4 h-4 text-[#9c2b2b]" /> 四维属性演变曲线
                </h3>
                <div className="w-full h-64 bg-white/50 rounded border border-[#b89b6a]/50 p-2">
                  <ReactECharts
                    option={{
                      tooltip: { trigger: 'axis' },
                      legend: { data: ['健康', '财富', '知识', '声望'], textStyle: { fontSize: 11 } },
                      grid: { top: 30, bottom: 20, left: 30, right: 15 },
                      xAxis: { type: 'category', data: finalRun.records.map((r) => r.year) },
                      yAxis: { type: 'value', min: 0, max: 100 },
                      series: [
                        { name: '健康', type: 'line', data: finalRun.records.map((r) => r.stats.health), color: '#b91c1c' },
                        { name: '财富', type: 'line', data: finalRun.records.map((r) => r.stats.wealth), color: '#d97706' },
                        { name: '知识', type: 'line', data: finalRun.records.map((r) => r.stats.knowledge), color: '#2563eb' },
                        { name: '声望', type: 'line', data: finalRun.records.map((r) => r.stats.social), color: '#059669' },
                      ],
                    }}
                    style={{ height: '100%', width: '100%' }}
                  />
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={() => {
                  const points = extractBranchPoints(finalRun)
                  if (points.length === 0) {
                    alert('当前人生未经历任何《时代号外》关键抉择点，无法推演平行世界。')
                    return
                  }
                  setSelectedBranchPointYear(points[0].year)
                  setSelectedNewChoiceId(points[0].availableChoices[1]?.id || points[0].availableChoices[0].id)
                  setView('branching')
                }}
                className="px-5 py-2.5 bg-[#9c2b2b] text-white text-xs font-bold rounded shadow hover:bg-[#802222] transition flex items-center gap-2"
              >
                <GitBranch className="w-4 h-4" /> 回溯分叉 · 推演平行世界
              </button>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleExportImage}
                  disabled={exporting}
                  className="px-5 py-2.5 border border-[#241c15] text-xs font-bold rounded hover:bg-[#241c15]/10 transition flex items-center gap-2"
                >
                  <Share2 className="w-4 h-4" /> {exporting ? '生成海报中...' : '导出档案海报'}
                </button>
                <button
                  onClick={() => setView('welcome')}
                  className="px-6 py-2.5 bg-[#241c15] text-[#f4ead6] text-xs font-bold rounded shadow hover:bg-[#3c2e22] transition flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> 开启新人生
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BRANCHING SELECTION VIEW */}
        {view === 'branching' && finalRun && originalRun && (
          <div className="sheet w-full p-6 sm:p-10 rounded-lg shadow-xl border border-[#b89b6a] space-y-6">
            <div className="flex items-center justify-between border-b border-[#241c15]/20 pb-4">
              <div>
                <h2 className="text-2xl font-black flex items-center gap-2">
                  <GitBranch className="w-6 h-6 text-[#9c2b2b]" /> 平行世界分支回溯
                </h2>
                <p className="text-xs text-[#5e4c3a] mt-1">
                  选择历史上的某个关键节点，更改当年的决策，开启截然不同的平行人生。
                </p>
              </div>
              <button
                onClick={() => setView('ended')}
                className="px-3 py-1.5 text-xs font-bold border border-[#241c15]/40 rounded hover:bg-[#241c15]/10 transition"
              >
                返回档案袋
              </button>
            </div>

            {(() => {
              const branchPoints = extractBranchPoints(finalRun)
              const selectedPoint = branchPoints.find((p) => p.year === selectedBranchPointYear) || branchPoints[0]

              return (
                <div className="space-y-6">
                  <div>
                    <label className="text-xs font-bold block mb-2">选择分叉年份与事件：</label>
                    <select
                      value={selectedBranchPointYear || ''}
                      onChange={(e) => {
                        const y = Number(e.target.value)
                        setSelectedBranchPointYear(y)
                        const pt = branchPoints.find((p) => p.year === y)
                        if (pt) {
                          const alt = pt.availableChoices.find((c) => c.id !== pt.choiceAId) || pt.availableChoices[0]
                          setSelectedNewChoiceId(alt.id)
                        }
                      }}
                      className="w-full text-sm p-2 rounded border border-[#b89b6a] bg-white/70 font-mono"
                    >
                      {branchPoints.map((pt) => (
                        <option key={pt.year} value={pt.year}>
                          {pt.year}年 (年龄 {pt.age}) - {pt.eventTitle} [原选：{pt.choiceALabel}]
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedPoint && (
                    <div className="space-y-4 p-4 bg-white/40 rounded border border-[#b89b6a]/50">
                      <div>
                        <span className="text-xs font-bold text-[#9c2b2b]">事件摘要</span>
                        <h3 className="font-extrabold text-lg">{selectedPoint.eventTitle}</h3>
                        <p className="text-xs text-[#5e4c3a] mt-1">原人生选择：<span className="font-bold text-[#241c15]">{selectedPoint.choiceALabel}</span></p>
                      </div>

                      <div>
                        <label className="text-xs font-bold block mb-2">请指定平行世界（Branch B）的新抉择：</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedPoint.availableChoices.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => setSelectedNewChoiceId(c.id)}
                              className={`p-3 rounded border text-left transition flex flex-col justify-between gap-2 ${
                                selectedNewChoiceId === c.id
                                  ? 'border-[#9c2b2b] bg-[#9c2b2b]/10 shadow-sm'
                                  : 'border-[#b89b6a]/50 hover:border-[#b89b6a] bg-white/60'
                              }`}
                            >
                              <div>
                                <div className="font-bold text-sm mb-1">{c.label}</div>
                                <p className="text-xs text-[#5e4c3a] leading-relaxed">{c.detail}</p>
                              </div>
                              {selectedNewChoiceId === c.id && (
                                <span className="text-[10px] text-[#9c2b2b] font-bold">已选定新支点</span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="text-center pt-2">
                    <button
                      onClick={() => {
                        if (!selectedBranchPointYear || !selectedNewChoiceId) return
                        const runB = branchAndRerun(originalRun, selectedBranchPointYear, selectedNewChoiceId)
                        const comp = compareLifeRuns(originalRun, runB, selectedBranchPointYear)
                        setComparison(comp)
                        setView('comparison')
                      }}
                      className="px-8 py-3 bg-[#9c2b2b] text-white font-bold rounded shadow hover:bg-[#802222] transition tracking-wider flex items-center gap-2 mx-auto"
                    >
                      生成平行世界对照分析 <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {/* COMPARISON VIEW */}
        {view === 'comparison' && comparison && (
          <div className="sheet w-full p-6 sm:p-10 rounded-lg shadow-xl border border-[#b89b6a] space-y-6">
            <div className="flex items-center justify-between border-b border-[#241c15]/20 pb-4">
              <div>
                <h2 className="text-2xl font-black">双轨平行世界对比分析</h2>
                <p className="text-xs text-[#5e4c3a] mt-1">
                  分歧发生于 {comparison.branchYear} 年 · {comparison.eventTitle}
                </p>
              </div>
              <button
                onClick={() => setView('ended')}
                className="px-3 py-1.5 text-xs font-bold border border-[#241c15]/40 rounded hover:bg-[#241c15]/10 transition"
              >
                返回档案袋
              </button>
            </div>

            {/* Summary & Differences */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-white/50 rounded border border-[#b89b6a] space-y-2">
                <div className="text-xs font-bold text-[#5e4c3a]">原人生 (Branch A)</div>
                <div className="font-extrabold text-base">{comparison.runA.name}</div>
                <p className="text-xs text-[#5e4c3a]">决策：{comparison.originalChoice.label}</p>
                <div className="text-xs font-mono pt-1">
                  寿命：{comparison.runA.endYear - comparison.runA.birthYear} 岁
                </div>
              </div>

              <div className="p-4 bg-white/50 rounded border border-[#9c2b2b]/50 space-y-2">
                <div className="text-xs font-bold text-[#9c2b2b]">平行人生 (Branch B)</div>
                <div className="font-extrabold text-base">{comparison.runB.name}</div>
                <p className="text-xs text-[#5e4c3a]">决策：{comparison.newChoice.label}</p>
                <div className="text-xs font-mono pt-1">
                  寿命：{comparison.runB.endYear - comparison.runB.birthYear} 岁 ({comparison.lifespanDiff >= 0 ? `+${comparison.lifespanDiff}` : comparison.lifespanDiff} 岁)
                </div>
              </div>
            </div>

            {/* Divergence Summary */}
            <div className="p-4 bg-[#e6d3ae]/50 rounded border border-[#b89b6a] space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9c2b2b]">命运轨迹差异综述</div>
              <p className="text-sm font-serif leading-relaxed">{comparison.divergenceSummary}</p>
            </div>

            {/* Contrast Table */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold">关键年份对照节点</h3>
              <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                {comparison.contrastPoints.map((pt, idx) => (
                  <div key={idx} className="p-3 bg-white/60 rounded border border-[#b89b6a]/50 text-xs space-y-1 font-serif">
                    <div className="flex justify-between font-mono font-bold text-[#5e4c3a] border-b border-[#241c15]/10 pb-1">
                      <span>{pt.year} 年 (年龄 {pt.age})</span>
                      <span>{pt.eventTitle || '岁月日常'}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div><span className="font-bold text-red-900">A:</span> {pt.storyA}</div>
                      <div><span className="font-bold text-[#9c2b2b]">B:</span> {pt.storyB}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center pt-2">
              <button
                onClick={() => setView('welcome')}
                className="px-6 py-2.5 bg-[#241c15] text-[#f4ead6] text-xs font-bold rounded shadow hover:bg-[#3c2e22] transition tracking-wider"
              >
                开启全新轮回
              </button>
            </div>
          </div>
        )}
      </main>

      {/* HISTORICAL EVENT MODAL */}
      <AnimatePresence>
        {pendingEvent && simState && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="sheet w-full max-w-lg p-6 sm:p-8 rounded-lg shadow-2xl border-2 border-[#241c15] space-y-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="text-center border-b-2 border-[#241c15] pb-4">
                <div className="flex justify-between items-center text-xs font-mono uppercase tracking-widest text-[#9c2b2b] mb-1 font-bold">
                  <span>{pendingEvent.year} 年突发号外</span>
                  <span>Age {simState.currentYear - simState.birthYear}</span>
                </div>
                <h2 className="text-2xl font-black font-serif tracking-wide my-1">
                  {pendingEvent.title}
                </h2>
                <p className="text-xs text-[#5e4c3a] italic">{pendingEvent.masthead}</p>
              </div>

              <div className="font-serif leading-relaxed text-sm text-[#241c15]">
                {pendingEvent.lede}
              </div>

              <div className="space-y-3 pt-2">
                <div className="text-xs font-bold tracking-widest uppercase text-[#5e4c3a]">请做出你的历史抉择：</div>
                {pendingEvent.choices.map((choice) => (
                  <button
                    key={choice.id}
                    onClick={() => handleMakeChoice(pendingEvent.id, choice.id)}
                    className="w-full p-4 rounded-lg border border-[#b89b6a] bg-white/70 hover:bg-[#9c2b2b]/5 hover:border-[#9c2b2b] text-left transition space-y-1.5 shadow-xs group"
                  >
                    <div className="font-extrabold text-sm text-[#241c15] group-hover:text-[#9c2b2b] flex items-center justify-between">
                      <span>{choice.label}</span>
                      <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition" />
                    </div>
                    <p className="text-xs text-[#5e4c3a] leading-relaxed">{choice.detail}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showWorkshop && (
  <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
    <div className="bg-[#f7f2e7] text-[#241c15] border-2 border-[#9c2b2b] rounded-lg max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 shadow-2xl text-xs">
      <div className="flex items-center justify-between border-b border-[#241c15]/20 pb-2.5 mb-3">
        <div>
          <h2 className="text-base font-black font-serif text-[#9c2b2b]">私人事件工坊（仅当前设备本地存储）</h2>
          <p className="text-[#5e4c3a]">数据保存在浏览器 localStorage，绝不上传公开仓库</p>
        </div>
        <button onClick={() => setShowWorkshop(false)} className="px-2.5 py-1 font-bold border border-[#241c15]/40 rounded">关闭</button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 mb-2.5">
        <label className="flex flex-col gap-1"><span className="font-bold">触发年份（0为不限）</span><input type="number" value={draftForm.year} onChange={(e) => setDraftForm({ ...draftForm, year: Number(e.target.value) })} className="border border-[#241c15]/30 rounded px-2 py-1 bg-white" /></label>
        <label className="flex flex-col gap-1"><span className="font-bold">触发年龄（岁）</span><input type="number" value={draftForm.minAge} onChange={(e) => setDraftForm({ ...draftForm, minAge: Number(e.target.value) })} className="border border-[#241c15]/30 rounded px-2 py-1 bg-white" /></label>
      </div>
      <div className="space-y-2 mb-3">
        <input type="text" placeholder="事件标题" value={draftForm.title} onChange={(e) => setDraftForm({ ...draftForm, title: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-2 py-1.5 bg-white font-bold" />
        <textarea rows={2} placeholder="事件背景描述..." value={draftForm.summary} onChange={(e) => setDraftForm({ ...draftForm, summary: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-2 py-1 bg-white" />
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 border border-[#241c15]/20 rounded bg-white/60 space-y-1">
            <div className="font-bold text-[#9c2b2b]">抉择 A</div>
            <input type="text" placeholder="选项A标题" value={draftForm.choiceALabel} onChange={(e) => setDraftForm({ ...draftForm, choiceALabel: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
            <input type="text" placeholder="选项A结果" value={draftForm.choiceADetail} onChange={(e) => setDraftForm({ ...draftForm, choiceADetail: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
            <input type="text" placeholder="印记标签" value={draftForm.choiceATag} onChange={(e) => setDraftForm({ ...draftForm, choiceATag: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
          </div>
          <div className="p-2 border border-[#241c15]/20 rounded bg-white/60 space-y-1">
            <div className="font-bold text-[#5e4c3a]">抉择 B</div>
            <input type="text" placeholder="选项B标题" value={draftForm.choiceBLabel} onChange={(e) => setDraftForm({ ...draftForm, choiceBLabel: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
            <input type="text" placeholder="选项B结果" value={draftForm.choiceBDetail} onChange={(e) => setDraftForm({ ...draftForm, choiceBDetail: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
            <input type="text" placeholder="印记标签" value={draftForm.choiceBTag} onChange={(e) => setDraftForm({ ...draftForm, choiceBTag: e.target.value })} className="w-full border border-[#241c15]/30 rounded px-1.5 py-1 bg-white" />
          </div>
        </div>
        <button onClick={handleAddPrivate} className="w-full py-1.5 bg-[#9c2b2b] text-white font-bold rounded">+ 写入私人档案库</button>
      </div>
      <div className="border-t border-[#241c15]/20 pt-2.5 space-y-1.5">
        <div className="font-bold">已存私人事件（{privateList.length} 条）</div>
        {privateList.map((item) => (
          <div key={item.id} className="flex items-center justify-between bg-white/80 p-1.5 rounded border border-[#241c15]/15">
            <span><b className="text-[#9c2b2b]">[{item.year > 0 ? item.year + '年' : '不限'}·{item.minAge}岁]</b> {item.title}</span>
            <button onClick={() => handleDeletePrivate(item.id)} className="text-red-700 ml-2">删除</button>
          </div>
        ))}
      </div>
    </div>
  </div>
)}
      {/* Footer */}
      <footer className="w-full max-w-4xl text-center py-6 text-xs text-[#5e4c3a]/70 font-mono border-t border-[#241c15]/10 mt-6">
        岁月长河 · 中国 (1949–2026) · 确定性历史推演模拟引擎
      </footer>
    </div>
  )
}
