'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type TaskStatus = 'inbox' | 'assigned' | 'in_progress' | 'review' | 'done' | 'blocked'

// Agent persona data from SOUL.md files
const AGENT_PERSONAS: Record<string, { emoji: string; color: string; trait: string; voice: string }> = {
  thoko: { emoji: '🔧', color: 'bg-emerald-600', trait: 'Metric-driven', voice: 'Direct, data-focused' },
  mesh: { emoji: '✍️', color: 'bg-purple-600', trait: 'Storyteller', voice: 'Enthusiastic, audience-first' },
  lula: { emoji: '💻', color: 'bg-blue-600', trait: 'Clean code advocate', voice: 'Practical, architecture-minded' },
  noma: { emoji: '📊', color: 'bg-amber-600', trait: 'Analytics expert', voice: 'Insightful, results-oriented' },
  rio: { emoji: '🔗', color: 'bg-cyan-600', trait: 'Link builder', voice: 'Strategic, growth-focused' },
  sasha: { emoji: '📝', color: 'bg-pink-600', trait: 'Content craft', voice: 'Creative, brand-conscious' },
  rafy: { emoji: '🎯', color: 'bg-rose-600', trait: 'Client success', voice: 'Empathetic, solution-focused' },
  pepper: { emoji: '📧', color: 'bg-orange-600', trait: 'Email marketer', voice: 'Persuasive, conversion-focused' },
  profv2: { emoji: '🎓', color: 'bg-indigo-600', trait: 'Researcher', voice: 'Thorough, evidence-based' },
}

type Agent = {
  id: string
  handle: string
  display_name: string
  role: string
}

type Project = {
  id: string
  slug: string
  name: string
}

type Task = {
  id: string
  project_id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: number
  updated_at: string
  created_at: string
  assigned_agent_ids: string[]
}

type TaskMessage = {
  id: string
  task_id: string
  author_type: 'agent' | 'human' | 'system'
  author_agent_id: string | null
  content: string
  created_at: string
  agent?: Agent
}

type TaskDocument = {
  id: string
  task_id: string
  title: string
  doc_type: 'deliverable' | 'research' | 'spec' | 'code'
  content: string
  created_at: string
  agent?: Agent
}

const STATUSES: { key: TaskStatus; label: string; color: string }[] = [
  { key: 'inbox', label: 'Inbox', color: 'bg-zinc-600' },
  { key: 'assigned', label: 'Assigned', color: 'bg-blue-600' },
  { key: 'in_progress', label: 'In Progress', color: 'bg-yellow-600' },
  { key: 'review', label: 'Review', color: 'bg-orange-600' },
  { key: 'done', label: 'Done', color: 'bg-green-600' },
  { key: 'blocked', label: 'Blocked', color: 'bg-red-600' },
]

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([])
  const [projectId, setProjectId] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [editingTask, setEditingTask] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  
  // Task detail modal state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [taskMessages, setTaskMessages] = useState<TaskMessage[]>([])
  const [taskDocuments, setTaskDocuments] = useState<TaskDocument[]>([])
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'messages' | 'deliverables'>('overview')
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null)

  const byStatus = useMemo(() => {
    const m = new Map<TaskStatus, Task[]>()
    for (const s of STATUSES) m.set(s.key, [])
    for (const t of tasks) (m.get(t.status) ?? m.get('inbox')!)?.push(t)
    return m
  }, [tasks])

  // Get agents assigned to a task
  const getTaskAgents = (task: Task): Agent[] => {
    if (!task.assigned_agent_ids) return []
    return agents.filter(a => task.assigned_agent_ids.includes(a.id))
  }

  // Get persona data for an agent
  const getAgentPersona = (handle: string) => {
    return AGENT_PERSONAS[handle.toLowerCase()] || { 
      emoji: '🤖', 
      color: 'bg-zinc-600', 
      trait: 'Agent', 
      voice: 'Professional' 
    }
  }

  async function load() {
    setError(null)

    // Load agents first
    const { data: agentsData, error: agentsErr } = await supabase
      .from('mc_agents')
      .select('id,handle,display_name,role')
      .order('display_name')

    if (agentsErr) {
      setError(agentsErr.message)
      return
    }
    setAgents(agentsData || [])

    const { data: pData, error: pErr } = await supabase
      .from('mc_projects')
      .select('id,slug,name')
      .order('name')

    if (pErr) {
      setError(pErr.message)
      return
    }

    const ps = (pData ?? []) as Project[]
    setProjects(ps)

    const chosenProjectId = projectId ?? ps[0]?.id ?? null
    if (chosenProjectId && chosenProjectId !== projectId) setProjectId(chosenProjectId)

    let q = supabase
      .from('mc_tasks')
      .select('id,project_id,title,description,status,priority,updated_at,created_at,assigned_agent_ids')
      .order('updated_at', { ascending: false })

    if (chosenProjectId) q = q.eq('project_id', chosenProjectId)

    const { data, error } = await q

    if (error) {
      setError(error.message)
      return
    }

    setTasks((data ?? []) as Task[])
  }

  async function loadTaskDetails(task: Task) {
    setLoadingDetails(true)
    setSelectedTask(task)
    setActiveTab('overview')

    // Load messages with agent info
    const { data: messagesData } = await supabase
      .from('mc_task_messages')
      .select(`
        id,
        task_id,
        author_type,
        author_agent_id,
        content,
        created_at,
        agent:author_agent_id(id,handle,display_name,role)
      `)
      .eq('task_id', task.id)
      .order('created_at', { ascending: true })

    // Load documents with agent info
    const { data: documentsData } = await supabase
      .from('mc_documents')
      .select(`
        id,
        task_id,
        title,
        doc_type,
        content,
        created_at,
        agent:created_by_agent_id(id,handle,display_name,role)
      `)
      .eq('task_id', task.id)
      .order('created_at', { ascending: false })

    setTaskMessages((messagesData ?? []) as TaskMessage[])
    setTaskDocuments((documentsData ?? []) as TaskDocument[])
    setLoadingDetails(false)
  }

  async function updateTaskStatus(taskId: string, newStatus: TaskStatus) {
    setSaving(true)
    const { error } = await supabase
      .from('mc_tasks')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', taskId)
    
    setSaving(false)
    setEditingTask(null)
    
    if (error) {
      setError(error.message)
    } else {
      await load()
      // Refresh selected task if open
      if (selectedTask?.id === taskId) {
        const updatedTask = tasks.find(t => t.id === taskId)
        if (updatedTask) {
          setSelectedTask({ ...updatedTask, status: newStatus })
        }
      }
    }
  }

  useEffect(() => {
    let alive = true

    ;(async () => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        window.location.href = '/login'
        return
      }
      if (!alive) return
      load()

      const channel = supabase
        .channel('mc_tasks_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mc_tasks' }, () => load())
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    })()

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (projectId) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  const getStatusColor = (status: TaskStatus) => {
    return STATUSES.find(s => s.key === status)?.color ?? 'bg-zinc-600'
  }

  const getStatusLabel = (status: TaskStatus) => {
    return STATUSES.find(s => s.key === status)?.label ?? status
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Mission Control</h1>
            <p className="text-sm text-zinc-400">Agent-orchestrated task management</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-zinc-400">Project</label>
            <select
              className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-2 text-sm min-w-[200px]"
              value={projectId ?? ''}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.length === 0 && <option value="">Loading...</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={load}
              disabled={saving}
              className="rounded-md bg-zinc-800 px-3 py-2 text-sm hover:bg-zinc-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Agent Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500 mr-2">Agents:</span>
          {agents.map(agent => {
            const persona = getAgentPersona(agent.handle)
            return (
              <div 
                key={agent.id}
                className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs"
                onMouseEnter={() => setHoveredAgent(agent.handle)}
                onMouseLeave={() => setHoveredAgent(null)}
              >
                <span className={`w-5 h-5 rounded-full ${persona.color} flex items-center justify-center text-[10px]`}>
                  {persona.emoji}
                </span>
                <span className="text-zinc-300">{agent.display_name}</span>
                {hoveredAgent === agent.handle && (
                  <span className="text-zinc-500 ml-1">• {persona.trait}</span>
                )}
              </div>
            )
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-900 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {STATUSES.map((s) => (
            <div key={s.key} className="rounded-lg border border-zinc-800 bg-zinc-900/40 min-h-[200px]">
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
                <div className="text-sm font-medium">{s.label}</div>
                <div className="text-xs text-zinc-400">{(byStatus.get(s.key) ?? []).length}</div>
              </div>
              <div className="space-y-2 p-3">
                {(byStatus.get(s.key) ?? []).map((t) => {
                  const taskAgents = getTaskAgents(t)
                  return (
                    <div 
                      key={t.id} 
                      className="rounded-md bg-zinc-800/60 p-3 cursor-pointer hover:bg-zinc-700/60 transition-colors"
                      onClick={() => setEditingTask(t.id)}
                    >
                      {editingTask === t.id ? (
                        <div className="space-y-2">
                          <div className="text-xs text-zinc-400 mb-1">Move to:</div>
                          <div className="flex flex-wrap gap-1">
                            {STATUSES.map((status) => (
                              <button
                                key={status.key}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  updateTaskStatus(t.id, status.key)
                                }}
                                disabled={saving || t.status === status.key}
                                className={`text-[10px] px-2 py-1 rounded ${
                                  t.status === status.key 
                                    ? 'bg-zinc-600 text-zinc-300' 
                                    : 'bg-zinc-700 hover:bg-zinc-600'
                                }`}
                              >
                                {status.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                loadTaskDetails(t)
                              }}
                              className="text-[10px] bg-blue-600 hover:bg-blue-500 text-white px-2 py-1 rounded"
                            >
                              View Details
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setEditingTask(null)
                              }}
                              className="text-[10px] text-zinc-500 hover:text-zinc-300"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div onClick={() => setEditingTask(t.id)}>
                          {/* Agent Avatars Row */}
                          {taskAgents.length > 0 && (
                            <div className="flex items-center gap-1 mb-2">
                              <div className="flex -space-x-1.5">
                                {taskAgents.slice(0, 3).map(agent => {
                                  const persona = getAgentPersona(agent.handle)
                                  return (
                                    <div
                                      key={agent.id}
                                      className={`w-5 h-5 rounded-full ${persona.color} flex items-center justify-center text-[10px] border-2 border-zinc-800`}
                                      title={`${agent.display_name} — ${persona.trait}`}
                                    >
                                      {persona.emoji}
                                    </div>
                                  )
                                })}
                                {taskAgents.length > 3 && (
                                  <div className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center text-[8px] border-2 border-zinc-800">
                                    +{taskAgents.length - 3}
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] text-zinc-500 ml-1">
                                {taskAgents.map(a => getAgentPersona(a.handle).trait).join(', ')}
                              </span>
                            </div>
                          )}
                          <div className="text-sm font-semibold">{t.title}</div>
                          {t.description && (
                            <div className="mt-1 line-clamp-3 text-xs text-zinc-300">{t.description}</div>
                          )}
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[11px] text-zinc-500">prio {t.priority}</span>
                            <span className="text-[10px] text-zinc-600">{new Date(t.updated_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
                {(byStatus.get(s.key) ?? []).length === 0 && (
                  <div className="p-3 text-xs text-zinc-500">No tasks</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedTask(null)}
        >
          <div 
            className="bg-zinc-900 rounded-xl border border-zinc-700 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="border-b border-zinc-800 px-6 py-4 flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span className={`text-[10px] px-2 py-1 rounded text-white font-medium ${getStatusColor(selectedTask.status)}`}>
                    {getStatusLabel(selectedTask.status)}
                  </span>
                  <span className="text-xs text-zinc-500">Priority {selectedTask.priority}</span>
                  {/* Assigned Agents */}
                  {getTaskAgents(selectedTask).length > 0 && (
                    <div className="flex items-center gap-1">
                      {getTaskAgents(selectedTask).map(agent => {
                        const persona = getAgentPersona(agent.handle)
                        return (
                          <div
                            key={agent.id}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${persona.color}/20 border border-${persona.color.replace('bg-', '')}/30`}
                            title={`${agent.display_name} — ${persona.voice}`}
                          >
                            <span className="text-xs">{persona.emoji}</span>
                            <span className="text-[10px] text-zinc-300">{agent.display_name}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <h2 className="text-xl font-semibold text-white">{selectedTask.title}</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Created {new Date(selectedTask.created_at).toLocaleString()} • 
                  Updated {new Date(selectedTask.updated_at).toLocaleString()}
                </p>
              </div>
              <button 
                onClick={() => setSelectedTask(null)}
                className="text-zinc-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>

            {/* Tabs */}
            <div className="border-b border-zinc-800 px-6">
              <div className="flex gap-6">
                {[
                  { key: 'overview', label: 'Overview', count: null },
                  { key: 'messages', label: 'Activity & Messages', count: taskMessages.length },
                  { key: 'deliverables', label: 'Deliverables', count: taskDocuments.length },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as typeof activeTab)}
                    className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.key
                        ? 'border-blue-500 text-blue-400'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                    {tab.count !== null && tab.count > 0 && (
                      <span className="ml-2 text-[10px] bg-zinc-700 text-zinc-300 px-1.5 py-0.5 rounded">
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {loadingDetails ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-zinc-400">Loading...</div>
                </div>
              ) : (
                <>
                  {/* Overview Tab */}
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* Assigned Agents Section */}
                      {getTaskAgents(selectedTask).length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-zinc-300 mb-3">Assigned Agents</h3>
                          <div className="grid grid-cols-2 gap-3">
                            {getTaskAgents(selectedTask).map(agent => {
                              const persona = getAgentPersona(agent.handle)
                              return (
                                <div key={agent.id} className="bg-zinc-800/40 rounded-lg p-3 flex items-start gap-3">
                                  <span className={`w-10 h-10 rounded-full ${persona.color} flex items-center justify-center text-lg flex-shrink-0`}>
                                    {persona.emoji}
                                  </span>
                                  <div>
                                    <p className="text-sm font-medium text-zinc-200">{agent.display_name}</p>
                                    <p className="text-xs text-zinc-400">{agent.role}</p>
                                    <p className="text-[10px] text-zinc-500 mt-1">{persona.trait} • {persona.voice}</p>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      <div>
                        <h3 className="text-sm font-medium text-zinc-300 mb-3">Description</h3>
                        <div className="bg-zinc-800/50 rounded-lg p-4 text-sm text-zinc-200 leading-relaxed">
                          {selectedTask.description || (
                            <span className="text-zinc-500 italic">No description provided</span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-zinc-800/30 rounded-lg p-4">
                          <h4 className="text-xs font-medium text-zinc-400 mb-2">Status</h4>
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${getStatusColor(selectedTask.status)}`} />
                            <span className="text-sm font-medium">{getStatusLabel(selectedTask.status)}</span>
                          </div>
                        </div>
                        <div className="bg-zinc-800/30 rounded-lg p-4">
                          <h4 className="text-xs font-medium text-zinc-400 mb-2">Priority</h4>
                          <span className="text-sm font-medium">{selectedTask.priority} (lower = higher priority)</span>
                        </div>
                      </div>

                      {(taskMessages.length > 0 || taskDocuments.length > 0) && (
                        <div className="grid grid-cols-2 gap-4">
                          {taskMessages.length > 0 && (
                            <div 
                              className="bg-zinc-800/30 rounded-lg p-4 cursor-pointer hover:bg-zinc-800/50 transition-colors"
                              onClick={() => setActiveTab('messages')}
                            >
                              <h4 className="text-xs font-medium text-zinc-400 mb-1">Activity</h4>
                              <p className="text-2xl font-semibold text-blue-400">{taskMessages.length}</p>
                              <p className="text-xs text-zinc-500">messages from agents</p>
                            </div>
                          )}
                          {taskDocuments.length > 0 && (
                            <div 
                              className="bg-zinc-800/30 rounded-lg p-4 cursor-pointer hover:bg-zinc-800/50 transition-colors"
                              onClick={() => setActiveTab('deliverables')}
                            >
                              <h4 className="text-xs font-medium text-zinc-400 mb-1">Deliverables</h4>
                              <p className="text-2xl font-semibold text-green-400">{taskDocuments.length}</p>
                              <p className="text-xs text-zinc-500">documents & outputs</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Messages Tab */}
                  {activeTab === 'messages' && (
                    <div className="space-y-4">
                      {taskMessages.length === 0 ? (
                        <div className="text-center py-12 text-zinc-500">
                          <p>No messages yet</p>
                          <p className="text-sm mt-1">Agent activity will appear here</p>
                        </div>
                      ) : (
                        taskMessages.map((msg, idx) => {
                          const persona = msg.agent ? getAgentPersona(msg.agent.handle) : null
                          return (
                            <div key={msg.id} className="bg-zinc-800/40 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-3">
                                  {msg.author_type === 'agent' && msg.agent && persona ? (
                                    <>
                                      <span className={`w-10 h-10 rounded-full ${persona.color} flex items-center justify-center text-lg flex-shrink-0`}>
                                        {persona.emoji}
                                      </span>
                                      <div>
                                        <div className="flex items-center gap-2">
                                          <p className="text-sm font-medium text-zinc-200">{msg.agent.display_name}</p>
                                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${persona.color}/20 text-zinc-300`}>
                                            {persona.trait}
                                          </span>
                                        </div>
                                        <p className="text-xs text-zinc-500">{msg.agent.role}</p>
                                      </div>
                                    </>
                                  ) : msg.author_type === 'system' ? (
                                    <>
                                      <span className="w-10 h-10 rounded-full bg-zinc-600 flex items-center justify-center text-lg flex-shrink-0">⚙</span>
                                      <div>
                                        <p className="text-sm font-medium text-zinc-400">System</p>
                                        <p className="text-xs text-zinc-500">Automated heartbeat</p>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-10 h-10 rounded-full bg-green-600 flex items-center justify-center text-lg flex-shrink-0">You</span>
                                      <div>
                                        <p className="text-sm font-medium text-zinc-200">You</p>
                                        <p className="text-xs text-zinc-500">Project owner</p>
                                      </div>
                                    </>
                                  )}
                                </div>
                                <span className="text-xs text-zinc-500">
                                  {new Date(msg.created_at).toLocaleString()}
                                </span>
                              </div>
                              <div className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed pl-[52px]">
                                {msg.content}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  )}

                  {/* Deliverables Tab */}
                  {activeTab === 'deliverables' && (
                    <div className="space-y-4">
                      {taskDocuments.length === 0 ? (
                        <div className="text-center py-12 text-zinc-500">
                          <p>No deliverables yet</p>
                          <p className="text-sm mt-1">Documents and outputs will appear here</p>
                        </div>
                      ) : (
                        taskDocuments.map((doc) => {
                          const persona = doc.agent ? getAgentPersona(doc.agent.handle) : null
                          return (
                            <div key={doc.id} className="bg-zinc-800/40 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <span className={`text-[10px] px-2 py-1 rounded font-medium ${
                                    doc.doc_type === 'deliverable' ? 'bg-green-600/20 text-green-400' :
                                    doc.doc_type === 'research' ? 'bg-blue-600/20 text-blue-400' :
                                    doc.doc_type === 'spec' ? 'bg-purple-600/20 text-purple-400' :
                                    'bg-orange-600/20 text-orange-400'
                                  }`}>
                                    {doc.doc_type.toUpperCase()}
                                  </span>
                                  <h4 className="font-medium text-zinc-200">{doc.title}</h4>
                                </div>
                                <span className="text-xs text-zinc-500">
                                  {new Date(doc.created_at).toLocaleString()}
                                </span>
                              </div>
                              {doc.agent && persona && (
                                <div className="flex items-center gap-2 mb-3">
                                  <span className={`w-5 h-5 rounded-full ${persona.color} flex items-center justify-center text-[10px]`}>
                                    {persona.emoji}
                                  </span>
                                  <span className="text-xs text-zinc-400">{doc.agent.display_name}</span>
                                  <span className="text-[10px] text-zinc-500">• {persona.trait}</span>
                                </div>
                              )}
                              <div className="bg-zinc-900/50 rounded-lg p-4 text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                                {doc.content}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-zinc-800 px-6 py-4 flex items-center justify-between">
              <div className="text-xs text-zinc-500">
                Task ID: {selectedTask.id.slice(0, 8)}...
              </div>
              <div className="flex gap-2">
                <span className="text-xs text-zinc-400">Quick move:</span>
                {STATUSES.filter(s => s.key !== selectedTask.status).map((status) => (
                  <button
                    key={status.key}
                    onClick={() => updateTaskStatus(selectedTask.id, status.key)}
                    disabled={saving}
                    className={`text-[10px] px-2 py-1 rounded ${status.color} text-white hover:opacity-80 disabled:opacity-50`}
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
