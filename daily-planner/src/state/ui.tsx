import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Goal, Task } from '../data/types'

export interface TaskEditorRequest {
  task?: Task
  defaults?: Partial<Task>
}
export interface GoalEditorRequest {
  goal?: Goal
}

interface UI {
  taskEditor: TaskEditorRequest | null
  openTask(req?: TaskEditorRequest): void
  closeTask(): void
  goalEditor: GoalEditorRequest | null
  openGoal(req?: GoalEditorRequest): void
  closeGoal(): void
  feedbackOpen: boolean
  openFeedback(): void
  closeFeedback(): void
}

const Ctx = createContext<UI | null>(null)

export function useUI(): UI {
  const v = useContext(Ctx)
  if (!v) throw new Error('UIProvider missing')
  return v
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [taskEditor, setTaskEditor] = useState<TaskEditorRequest | null>(null)
  const [goalEditor, setGoalEditor] = useState<GoalEditorRequest | null>(null)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  return (
    <Ctx.Provider
      value={{
        taskEditor,
        openTask: (req = {}) => setTaskEditor(req),
        closeTask: () => setTaskEditor(null),
        goalEditor,
        openGoal: (req = {}) => setGoalEditor(req),
        closeGoal: () => setGoalEditor(null),
        feedbackOpen,
        openFeedback: () => setFeedbackOpen(true),
        closeFeedback: () => setFeedbackOpen(false),
      }}
    >
      {children}
    </Ctx.Provider>
  )
}
