"use client"

import { Suspense, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import useSWR from "swr"
import { Anchor, Check, Medal, X } from "lucide-react"
import { toast } from "sonner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useExpeditions, useStudentsByExpedition } from "@/lib/hooks/use-expeditions"
import { getExpeditionAssignmentsByExpedition, updateExpeditionAssignment } from "@/lib/xano"
import { cn } from "@/lib/utils"

// ---------------------------------------------------------------------------
// /completion?expedition=ID — the staff's verdict on the expedition, one
// student at a time: passed or not, and which one student receives the
// Captain's 'Whatever It Takes' Award. Both live on the student's
// expedition_student_assignments row (`completion`, `whatever_it_takes_award`),
// and the post-expedition presentation in the quiz app reads them from there:
// only students who passed are on its award slides, and the award's slide
// shows the recipient's name and photo.
// ---------------------------------------------------------------------------

type Completion = "passed" | "not_passed"

interface Row {
  studentId: number
  assignmentId: number | null
  name: string
  photo: string | null
  completion: Completion | null
  award: boolean
}

function studentName(s: any): string {
  return `${s?.firstName ?? ""} ${s?.lastName ?? ""}`.trim() || "Unnamed student"
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?"
}

function asCompletion(value: unknown): Completion | null {
  return value === "passed" || value === "not_passed" ? value : null
}

function CompletionPageContent() {
  const searchParams = useSearchParams()
  const expeditionParam = searchParams.get("expedition")
  const expeditionId = expeditionParam ? parseInt(expeditionParam, 10) : null

  const { data: expeditions } = useExpeditions()
  const expedition = useMemo(
    () => (expeditions && expeditionId ? expeditions.find((e: any) => e.id === expeditionId) : null),
    [expeditions, expeditionId],
  )
  const { data: students, isLoading: loadingStudents } = useStudentsByExpedition(expeditionId)
  const assignmentsKey = expeditionId ? `expedition_assignments_${expeditionId}` : null
  const {
    data: assignments,
    isLoading: loadingAssignments,
    mutate: mutateAssignments,
  } = useSWR(assignmentsKey, () => getExpeditionAssignmentsByExpedition(expeditionId as number))
  const [saving, setSaving] = useState<number | null>(null)

  const rows: Row[] = useMemo(() => {
    const byStudent = new Map<number, any>()
    for (const a of assignments ?? []) {
      if (a?.students_id && !a.isArchived) byStudent.set(Number(a.students_id), a)
    }
    return (students ?? [])
      .map((s: any) => {
        const a = byStudent.get(Number(s.id))
        const name = studentName(s)
        return {
          studentId: Number(s.id),
          assignmentId: a ? Number(a.id) : null,
          name,
          photo: s.profileImage || null,
          completion: asCompletion(a?.completion),
          award: a?.whatever_it_takes_award === true,
        }
      })
      .sort((a: Row, b: Row) => a.name.localeCompare(b.name))
  }, [students, assignments])

  const recipient = rows.find((r) => r.award && r.completion === "passed") ?? null
  const passed = rows.filter((r) => r.completion === "passed").length
  const notPassed = rows.filter((r) => r.completion === "not_passed").length
  const undecided = rows.length - passed - notPassed

  /** Change assignment rows in the cache at once, save them, and put the
   *  cache back from Xano if any save fails. */
  async function save(row: Row, changes: Array<{ id: number; patch: Record<string, unknown> }>, done: string) {
    setSaving(row.studentId)
    const byId = new Map(changes.map((c) => [c.id, c.patch]))
    mutateAssignments(
      (current: any[] | undefined) =>
        (current ?? []).map((a: any) => (byId.has(Number(a.id)) ? { ...a, ...byId.get(Number(a.id)) } : a)),
      { revalidate: false },
    )
    try {
      for (const c of changes) await updateExpeditionAssignment(c.id, c.patch as any)
      toast.success(done)
    } catch (error) {
      console.error("Failed to save completion:", error)
      toast.error("Couldn't save that. Try again.")
      mutateAssignments()
    } finally {
      setSaving(null)
    }
  }

  function setCompletion(row: Row, completion: Completion | null) {
    if (!row.assignmentId) return
    // A student who didn't pass can't hold the award.
    const patch: Record<string, unknown> = { completion: completion ?? "" }
    if (completion !== "passed" && row.award) patch.whatever_it_takes_award = false
    save(
      row,
      [{ id: row.assignmentId, patch }],
      completion === "passed"
        ? `${row.name} passed`
        : completion === "not_passed"
          ? `${row.name} did not pass`
          : `${row.name} undecided`,
    )
  }

  function setAward(row: Row) {
    if (!row.assignmentId) return
    if (row.award) {
      save(row, [{ id: row.assignmentId, patch: { whatever_it_takes_award: false } }], "Award cleared")
      return
    }
    // One recipient per expedition: whoever held it gives it up.
    const others = rows
      .filter((r) => r.award && r.assignmentId && r.studentId !== row.studentId)
      .map((r) => ({ id: r.assignmentId as number, patch: { whatever_it_takes_award: false } }))
    save(
      row,
      [...others, { id: row.assignmentId, patch: { whatever_it_takes_award: true } }],
      `${row.name} receives the Whatever It Takes Award`,
    )
  }

  if (!expeditionId) {
    return (
      <div className="container mx-auto px-4 py-12 text-center text-muted-foreground">
        <Medal className="mx-auto mb-3 h-12 w-12 text-gray-300" />
        <p className="text-lg font-medium text-gray-600">Pick an expedition to mark its students</p>
      </div>
    )
  }

  const loading = loadingStudents || loadingAssignments

  return (
    <main className="container mx-auto space-y-4 px-4 py-6">
      <div>
        <h2 className="text-lg font-semibold">Completion</h2>
        <p className="mt-1 text-sm text-gray-600">
          Mark each student on {expedition?.name ?? "this expedition"} as passing or not, and choose who
          receives the Captain&apos;s &lsquo;Whatever It Takes&rsquo; Award. The post-expedition presentation
          shows only the students who passed on its award slides, and the recipient on the award&apos;s slide.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-600">
            <Anchor className="h-5 w-5" />
          </div>
          {recipient ? (
            <div className="flex min-w-0 items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={recipient.photo || undefined} alt={recipient.name} />
                <AvatarFallback>{initials(recipient.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Whatever It Takes Award
                </div>
                <div className="truncate font-semibold">{recipient.name}</div>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-gray-500">Whatever It Takes Award</div>
              <div className="text-sm text-gray-600">Not chosen yet. Pick a student who passed below.</div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-5 py-4 text-sm shadow-sm">
          <span><span className="font-semibold text-gray-900">{passed}</span> passed</span>
          <span><span className="font-semibold text-gray-900">{notPassed}</span> not passed</span>
          <span><span className="font-semibold text-gray-900">{undecided}</span> undecided</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Spinner size="sm" /> Loading students…
          </div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <Medal className="mx-auto mb-3 h-12 w-12 text-gray-300" />
            <p className="text-lg font-medium text-gray-600">No students on this expedition</p>
          </div>
        ) : (
          <Table className="w-full">
            <TableHeader>
              <TableRow className="border-b bg-gray-50/30 hover:bg-gray-50/30">
                <TableHead className="h-10 px-3 text-xs font-semibold text-gray-600 sm:px-6">Student</TableHead>
                <TableHead className="h-10 px-3 text-xs font-semibold text-gray-600">Expedition result</TableHead>
                <TableHead className="h-10 px-3 text-right text-xs font-semibold text-gray-600 sm:px-6">
                  Whatever It Takes Award
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const busy = saving === row.studentId
                const disabled = busy || !row.assignmentId
                return (
                  <TableRow key={row.studentId} className={cn(row.award && row.completion === "passed" && "bg-gray-50/70")}>
                    <TableCell className="px-3 py-2.5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={row.photo || undefined} alt={row.name} />
                          <AvatarFallback className="text-xs">{initials(row.name)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{row.name}</span>
                        {busy && <Spinner size="sm" />}
                      </div>
                      {!row.assignmentId && (
                        <div className="mt-1 pl-11 text-xs text-gray-500">
                          Not assigned on this expedition, so nothing can be saved for them.
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => setCompletion(row, row.completion === "passed" ? null : "passed")}
                          className={cn(
                            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
                            row.completion === "passed"
                              ? "bg-white text-gray-900 shadow-sm"
                              : "text-gray-500 hover:text-gray-900",
                          )}
                        >
                          <Check className={cn("h-4 w-4", row.completion === "passed" && "text-green-600")} /> Passed
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => setCompletion(row, row.completion === "not_passed" ? null : "not_passed")}
                          className={cn(
                            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
                            row.completion === "not_passed"
                              ? "bg-white text-gray-900 shadow-sm"
                              : "text-gray-500 hover:text-gray-900",
                          )}
                        >
                          <X className={cn("h-4 w-4", row.completion === "not_passed" && "text-red-600")} /> Not passed
                        </button>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right sm:px-6">
                      <button
                        type="button"
                        disabled={disabled || row.completion !== "passed"}
                        title={row.completion !== "passed" ? "Only a student who passed can receive the award" : undefined}
                        onClick={() => setAward(row)}
                        className={cn(
                          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-30",
                          row.award && row.completion === "passed"
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50",
                        )}
                      >
                        <Medal className="h-4 w-4" />
                        {row.award && row.completion === "passed" ? "Recipient" : "Choose"}
                      </button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </main>
  )
}

export default function CompletionPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-4 h-64 w-full" />
        </div>
      }
    >
      <CompletionPageContent />
    </Suspense>
  )
}
