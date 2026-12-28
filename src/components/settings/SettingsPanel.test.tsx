import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db } from '../../store/db'
import { useProgress } from '../../store/progressStore'
import SettingsPanel from './SettingsPanel'
import type { DifficultyLevel, Word } from '../../types'

beforeEach(async () => {
  await db.delete(); await db.open()
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist: vi.fn().mockResolvedValue(true) } })
  await useProgress.getState().init()
})
afterEach(async () => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await db.delete() })

const bankWord = (level: DifficultyLevel): Word => ({
  id: `ecdict-${level}`, word: `word${level}`, meaning: 'meaning', phonetic: '', example: '', exampleCn: '',
  level, pos: 'noun', source: 'ecdict', tags: [], phrases: [],
})
const bankManifest = () => ({
  version: 3, total: 5, counts: [1, 1, 1, 1, 1],
  urls: ['level-0.json', 'level-1.json', 'level-2.json', 'level-3.json', 'level-4.json'],
})
const json = (value: unknown) => new Response(JSON.stringify(value))

it('persists accessible volume and voice-rate settings', async () => {
  render(<SettingsPanel onClose={() => undefined} />)
  fireEvent.change(screen.getByLabelText('音效音量'), { target: { value: '.35' } })
  fireEvent.change(screen.getByLabelText('语音速度'), { target: { value: '1.2' } })
  await waitFor(() => expect(useProgress.getState().profile?.settings).toMatchObject({ volume: .35, voiceRate: 1.2 }))
  expect(screen.getByText('35%')).toBeInTheDocument(); expect(screen.getByText('1.2x')).toBeInTheDocument()
})

it('requires a visible second reset confirmation and reports invalid uploads inline', async () => {
  render(<SettingsPanel onClose={() => undefined} />)
  fireEvent.click(screen.getByRole('button', { name: '重置学习数据' }))
  expect(await db.userProfile.get(1)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '确认重置' }))
  await waitFor(() => expect(useProgress.getState().profile?.totalXp).toBe(0))
  fireEvent.change(screen.getByLabelText('恢复学习数据'), { target: { files: [new File(['nope'], 'backup.json', { type: 'application/json' })] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('备份文件无效')
})

it('rejects oversized backup files before parsing them', async () => {
  render(<SettingsPanel onClose={() => undefined} />)
  const huge = new File(['x'], 'too-large.json', { type: 'application/json' })
  Object.defineProperty(huge, 'size', { configurable: true, value: 10 * 1024 * 1024 + 1 })
  fireEvent.change(screen.getByLabelText('恢复学习数据'), { target: { files: [huge] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('备份文件过大')
})

it('reports reset failures inline instead of leaving an unhandled rejection', async () => {
  const reset = await import('../../store/backup')
  const resetSpy = vi.spyOn(reset, 'resetProgress').mockRejectedValue(new Error('database locked'))
  render(<SettingsPanel onClose={() => undefined} />)
  fireEvent.click(screen.getByRole('button', { name: '重置学习数据' }))
  fireEvent.click(screen.getByRole('button', { name: '确认重置' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('无法重置学习数据')
  resetSpy.mockRestore()
})

it('does not request storage again when the panel remounts or the store re-initializes', async () => {
  const persist = navigator.storage.persist as ReturnType<typeof vi.fn>
  render(<SettingsPanel onClose={() => undefined} />).unmount(); render(<SettingsPanel onClose={() => undefined} />)
  await useProgress.getState().init()
  expect(persist).toHaveBeenCalledTimes(0)
})

it('isolates background siblings with inert and restores them on close', () => {
  const background = document.createElement('main')
  document.body.append(background)
  const { unmount } = render(<SettingsPanel onClose={() => undefined} />)
  expect(background).toHaveAttribute('inert')
  unmount()
  expect(background).not.toHaveAttribute('inert')
  background.remove()
})

it('traps focus, closes on Escape, and restores the settings opener', () => {
  const opener = document.createElement('button'); document.body.append(opener); opener.focus()
  const close = vi.fn(); render(<SettingsPanel onClose={close} opener={opener} />)
  const dialog = screen.getByRole('dialog')
  expect(dialog.contains(document.activeElement)).toBe(true)
  expect(within(dialog).queryByRole('banner')).toBeNull()
  fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: '重置学习数据' }))
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(close).toHaveBeenCalledTimes(1); expect(document.activeElement).toBe(opener)
  opener.remove()
})

it('credits the third-party corpora and explains how to install the app', () => {
  render(<SettingsPanel onClose={() => undefined} />)
  const about = screen.getByRole('region', { name: /微光港：英语星图/ })
  expect(within(about).getByText('ECDICT 开源词典')).toBeInTheDocument()
  expect(within(about).getByText('CC-BY 2.0 FR')).toBeInTheDocument()
  expect(within(about).getByText('SIL OFL 1.1')).toBeInTheDocument()
  // jsdom 不会派发 beforeinstallprompt，所以这里必须给出可手动执行的主屏安装步骤。
  expect(within(about).getByText(/添加到主屏幕/)).toBeInTheDocument()
  expect(within(about).getByText(/浏览器可能使用在线服务处理音频/)).toHaveTextContent('选词或打字')
  expect(within(about).getByText(/首次使用需要联网/)).toHaveTextContent('已下载的内容')
})

it('locks background scrolling and closes when the backdrop is clicked', () => {
  const close = vi.fn()
  render(<SettingsPanel onClose={close} />)
  expect(document.body.style.overflow).toBe('hidden')
  fireEvent.mouseDown(document.querySelector('.settings-backdrop')!)
  expect(close).toHaveBeenCalledTimes(1)
  cleanup()
  expect(document.body.style.overflow).toBe('')
})


it('shows the actual stored word inventory when settings opens without starting a download', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await db.wordBank.bulkPut([bankWord(0)])
  await db.wordBankMeta.put({ id: 1, version: 3, total: 5, updatedAt: 1, loadedLevels: [0], levelCounts: { 0: 1 } })
  render(<SettingsPanel onClose={() => undefined} />)
  const bank = screen.getByRole('region', { name: '离线词库' })
  expect(await within(bank).findByText('1 个有效词条已保存在本机。')).toBeInTheDocument()
  expect(within(bank).getByText('1 / 5 档')).toBeInTheDocument()
  expect(within(bank).getByText('已完整保存 · 1 词')).toBeInTheDocument()
  expect(within(bank).getAllByText('尚未下载')).toHaveLength(4)
  expect(within(bank).getByText(/页面外壳/)).toBeInTheDocument()
  expect(within(bank).getByText(/只有上方显示的完整档位/)).toBeInTheDocument()
  expect(fetch).not.toHaveBeenCalled()
})

it('keeps successfully saved shards after a failed download and retries only the missing shard', async () => {
  const requests: string[] = []
  let failLevelTwo = true
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input)
    requests.push(path)
    if (path.endsWith('/manifest.json')) return json(bankManifest())
    const match = /level-([0-4])\.json$/.exec(path)
    if (!match) throw new Error(`Unexpected word bank request: ${path}`)
    const level = Number(match[1]) as DifficultyLevel
    if (level === 2 && failLevelTwo) { failLevelTwo = false; throw new Error('offline') }
    return json([bankWord(level)])
  }))
  const progress = { id: 'existing', wordId: 'ecdict-old', status: 'learning' as const, correct: 2, total: 3, lastReview: 1, nextReview: 2, interval: 1, quality: 2, successfulReviews: 1 }
  await db.userWords.put(progress)
  render(<SettingsPanel onClose={() => undefined} />)
  const bank = screen.getByRole('region', { name: '离线词库' })
  const button = await within(bank).findByRole('button', { name: '补齐全部词库' })
  button.focus()
  fireEvent.click(button)
  expect(bank).toHaveFocus()
  expect(await within(bank).findByText(/已保留本次成功保存的词条，还有 1 档未完整保存/)).toBeInTheDocument()
  expect((await db.wordBank.toArray()).map(word => word.level).sort()).toEqual([0, 1, 3, 4])
  expect(await db.userWords.toArray()).toEqual([progress])

  fireEvent.click(button)
  expect(await within(bank).findByText('五档词库均已完整保存在本机。')).toBeInTheDocument()
  expect((await db.wordBank.toArray()).map(word => word.level).sort()).toEqual([0, 1, 2, 3, 4])
  expect(requests.filter(path => /level-[0-4]\.json$/.test(path)).map(path => path.match(/level-([0-4])/)?.[1] ?? '').sort()).toEqual(['0', '1', '2', '2', '3', '4'])
  expect(await db.userWords.toArray()).toEqual([progress])
  expect(within(bank).getByRole('button', { name: '完整词库已保存' })).toBeDisabled()
})


it('offers a local retry when the initial storage read fails without fetching words', async () => {
  const bank = await import('../../store/wordBank')
  vi.spyOn(bank, 'readWordBankStorageStatus').mockRejectedValueOnce(new Error('storage unavailable'))
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<SettingsPanel onClose={() => undefined} />)
  const section = within(screen.getByRole('region', { name: '离线词库' }))
  expect(await section.findByRole('alert')).toHaveTextContent('无法读取')
  fireEvent.click(section.getByRole('button', { name: '重新读取本机词库' }))
  expect(await section.findByRole('button', { name: '补齐全部词库' })).toBeEnabled()
  expect(section.queryByRole('alert')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

it('rejoins a running download when settings is closed and reopened', async () => {
  let finishManifest!: (value: Response) => void
  const manifest = new Promise<Response>(resolve => { finishManifest = resolve })
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const match = /level-([0-4])\.json$/.exec(String(input))
    return match ? json([bankWord(Number(match[1]) as DifficultyLevel)]) : manifest
  })
  vi.stubGlobal('fetch', fetch)
  const first = render(<SettingsPanel onClose={() => undefined} />)
  fireEvent.click(await screen.findByRole('button', { name: '补齐全部词库' }))
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
  first.unmount()
  render(<SettingsPanel onClose={() => undefined} />)
  const rejoined = screen.queryByRole('button', { name: /正在补齐词库/ })
  finishManifest(json(bankManifest()))
  expect(await screen.findByText('5 / 5 档')).toBeVisible()
  expect(rejoined).not.toBeNull()
  expect(fetch).toHaveBeenCalledTimes(6)
})
