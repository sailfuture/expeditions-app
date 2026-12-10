// Xano API client
import type { ExpeditionType, ReasonCategory, ReviewPeriod, ReviewPeriodKind, ReviewPeriodsResponse, ReviewPeriodAwardPreview } from "@/lib/types"
import type { VesselPositionResponse } from "@/lib/vessel-position"

import { XANO_BASE_URL, xanoKeyHeaders } from "@/lib/xano-config"

async function xanoFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${XANO_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...xanoKeyHeaders(),
      ...options?.headers,
    },
  })

  if (!res.ok) {
    // Return empty array for date-specific endpoints that don't exist
    if (res.status === 500 && endpoint.includes('_date?date=')) {
      console.warn(`No data found for endpoint: ${endpoint}`)
      return [] as T
    }
    // Try to get the actual error message from Xano
    let errorMessage = `Xano API error: ${res.status}`
    try {
      const text = await res.text()
      console.error("Xano error response body:", text)
      try {
        const errorBody = JSON.parse(text)
        if (errorBody?.message) {
          errorMessage = errorBody.message
        } else if (errorBody?.payload?.message) {
          errorMessage = errorBody.payload.message
        } else if (typeof errorBody === "string") {
          errorMessage = errorBody
        }
      } catch {
        // Not JSON — use raw text if it's short enough
        if (text && text.length < 500) {
          errorMessage = text
        }
      }
    } catch {
      // Couldn't read body at all
    }
    throw new Error(errorMessage)
  }

  return res.json()
}

// ============ Expeditions ============
export async function getExpeditions() {
  return xanoFetch<any[]>("/expeditions")
}

export async function getActiveExpedition() {
  const result = await xanoFetch<any[]>("/active_expedition")
  return result[0] || null
}

// ============ Expedition Schedules ============
export async function getExpeditionSchedules(expeditionsId?: number) {
  const url = expeditionsId 
    ? `/expedition_schedule?expeditions_id=${expeditionsId}`
    : "/expedition_schedule"
  return xanoFetch<any[]>(url)
}

export async function getExpeditionScheduleById(id: number) {
  return xanoFetch<any>(`/expedition_schedule/${id}`)
}

export async function updateExpeditionSchedule(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_schedule/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionSchedule(id: number) {
  return xanoFetch<any>(`/expedition_schedule/${id}`, {
    method: "DELETE",
  })
}

export async function createExpeditionSchedule(data: Record<string, any>) {
  return xanoFetch<any>("/expedition_schedule", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function addAllDatesForExpedition(expeditionsId: number) {
  return xanoFetch<any>(`/add_all_dates?expedition_id=${expeditionsId}`, {
    method: "GET",
  })
}

// ============ Expedition Schedule Items ============
export async function getExpeditionScheduleItems() {
  return xanoFetch<any[]>("/expedition_schedule_items")
}

export async function getExpeditionScheduleItemById(id: number) {
  return xanoFetch<any>(`/expedition_schedule_items/${id}`)
}

export async function getExpeditionScheduleItemsByDate(date: string, expeditionsId?: number) {
  const url = expeditionsId 
    ? `/expedition_schedule_items_date?date=${date}&expeditions_id=${expeditionsId}`
    : `/expedition_schedule_items_date?date=${date}`
  try {
    const response = await xanoFetch<{ out: string; expedition_schedule_items: any[]; expedition?: any[] } | any[]>(url)
    // Handle both object response and empty array (from 500 error handling)
    if (Array.isArray(response)) {
      return { items: response, schedule: null }
    }
    // Return both items and the schedule data (which includes expanded _expedition_dish_days and _expeditions_galley_team)
    const schedule = response.expedition?.[0] || null
    return { 
      items: response.expedition_schedule_items || [], 
      schedule 
    }
  } catch (error) {
    console.error("Error fetching schedule items by date:", error)
    return { items: [], schedule: null }
  }
}

export type ScheduleItemsRangeDay = {
  date: string
  // The expedition_schedule row with expanded _expedition_dish_days and _expeditions_galley_team
  schedule: any
  items: any[]
}

// One call for every schedule day between startDate and endDate (inclusive); each day has the same
// shape as getExpeditionScheduleItemsByDate. Days without a schedule row are simply absent.
export async function getExpeditionScheduleItemsRange(startDate: string, endDate: string, expeditionsId?: number) {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate })
  if (expeditionsId) params.set("expeditions_id", String(expeditionsId))
  const response = await xanoFetch<{ days?: ScheduleItemsRangeDay[] }>(`/expedition_schedule_items_range?${params.toString()}`)
  return { days: Array.isArray(response?.days) ? response.days : [] }
}

export async function createExpeditionScheduleItem(data: Record<string, any>) {
  return xanoFetch<any>("/expedition_schedule_items", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionScheduleItem(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_schedule_items/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionScheduleItem(id: number) {
  return xanoFetch<any>(`/expedition_schedule_items/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Schedule Item Types ============
export async function getExpeditionScheduleItemTypes() {
  return xanoFetch<any[]>("/expedition_schedule_item_types")
}

// ============ Students ============
export async function getStudents() {
  return xanoFetch<any[]>("/students")
}

export async function getStudentById(id: number) {
  return xanoFetch<any>(`/students/${id}`)
}

export async function getStudentsByExpedition(expeditionsId: number) {
  return xanoFetch<any[]>(`/students_by_expedition?expeditions_id=${expeditionsId}`)
}

// Create a student record directly (i.e. NOT from the Toddle sync). Manually
// added students get an empty toddleID, which is what distinguishes them from
// Toddle-sourced records.
export async function createStudent(data: Record<string, any>) {
  return xanoFetch<any>("/students", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function createExpeditionStudentInformation(data: Record<string, any>) {
  return xanoFetch<any>("/expeditions_student_information", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

// ============ Teachers (Staff) ============
export async function getTeachers() {
  return xanoFetch<any[]>("/teachers")
}

export async function getTeachersByExpedition(expeditionsId: number) {
  return xanoFetch<any[]>(`/teachers_by_expedition?expeditions_id=${expeditionsId}`)
}

export async function getTeacherById(id: number) {
  return xanoFetch<any>(`/teachers/${id}`)
}

// ============ Expeditions Professionalism ============
export async function getExpeditionsProfessionalism() {
  return xanoFetch<any[]>("/expeditions_professionalism")
}

export async function getExpeditionsProfessionalismById(id: number) {
  return xanoFetch<any>(`/expeditions_professionalism/${id}`)
}

export async function getExpeditionsProfessionalismByDate(date: string, expeditionsId: number) {
  return xanoFetch<any[]>(`/expeditions_professionalism_by_date?date=${date}&expeditions_id=${expeditionsId}`)
}

export async function addStudentsToProfessionalism(date: string, expeditionsId: number) {
  return xanoFetch<any>(`/add_students_to_professionalism?date=${date}&expeditions_id=${expeditionsId}`)
}

export async function createExpeditionsProfessionalism(data: Record<string, any>) {
  return xanoFetch<any>("/expeditions_professionalism", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionsProfessionalism(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expeditions_professionalism/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}


export async function getStudentProfessionalismByExpedition(studentsId: number, expeditionsId: number) {
  return xanoFetch<any[]>(`/expeditions_professionalism?students_id=${studentsId}&expeditions_id=${expeditionsId}`)
}

// ============ Student Evaluation Summary ============
export async function getEvaluationByStudent(studentsId: number, expeditionsId: number) {
  return xanoFetch<any>(`/evaluation_by_student?students_id=${studentsId}&expeditions_id=${expeditionsId}`)
}

export async function getEvaluationByStudentAll(studentsId: number, expeditionsId: number) {
  return xanoFetch<any[]>(`/evaluation_by_student_all?students_id=${studentsId}&expeditions_id=${expeditionsId}`)
}

export async function getEvaluationByStudentType(studentsId: number, expeditionsId: number, type: string) {
  return xanoFetch<any[]>(`/get_expedition_professionalism?students_id=${studentsId}&expeditions_id=${expeditionsId}&type=${type}`)
}

export async function getProfessionalismByStudent(studentsId: number, expeditionsId: number) {
  return xanoFetch<any[]>(`/expeditions_professionalism_by_student?students_id=${studentsId}&expeditions_id=${expeditionsId}`)
}

export async function calculateStudentEvaluation(studentsId: number, expeditionsId: number) {
  return xanoFetch<any>("/calculate_student_evaluation", {
    method: "POST",
    body: JSON.stringify({
      students_id: studentsId,
      expeditions_id: expeditionsId,
    }),
  })
}

/**
 * Recalculate every active student's whole-expedition evaluation in one call.
 * Xano only writes students whose numbers changed; each keeps one row.
 */
export async function refreshExpeditionEvaluations(expeditionsId: number) {
  return xanoFetch<{ students: number; created: number; updated: number; unchanged: number }>(
    "/expedition_evaluations_refresh",
    {
      method: "POST",
      body: JSON.stringify({ expeditions_id: expeditionsId }),
    }
  )
}

// ============ Review periods (weekly pay periods + final evaluation) ============
// Every rule lives in Xano: dates inside the expedition, no overlapping weeks,
// one final per expedition, one review per student per period, and finalized
// periods frozen (scores on their days locked, award amounts saved).
export async function getReviewPeriods(expeditionsId: number) {
  return xanoFetch<ReviewPeriodsResponse>(`/review_periods?expeditions_id=${expeditionsId}`)
}

export async function createReviewPeriod(data: {
  expeditions_id: number
  kind: ReviewPeriodKind
  name?: string
  startDate?: string
  endDate?: string
}) {
  return xanoFetch<{ period: ReviewPeriod; generated: { created: number; updated: number } }>("/review_periods", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

/** Add missing students and refresh scores on a draft period. Never duplicates; keeps notes. */
export async function regenerateReviewPeriod(id: number) {
  return xanoFetch<{ created: number; updated: number }>(`/review_periods/${id}/generate`, {
    method: "POST",
    body: JSON.stringify({ review_periods_id: id }),
  })
}

/** Freeze the period: final score refresh, award amounts saved, scores on its days locked. */
export async function finalizeReviewPeriod(id: number, staffId?: number | null) {
  return xanoFetch<any>(`/review_periods/${id}/finalize`, {
    method: "POST",
    body: JSON.stringify({ review_periods_id: id, expedition_staff_id: staffId ?? null }),
  })
}

export async function reopenReviewPeriod(id: number) {
  return xanoFetch<ReviewPeriod>(`/review_periods/${id}/reopen`, {
    method: "POST",
    body: JSON.stringify({ review_periods_id: id }),
  })
}

/** Deletes a draft period and its reviews; finalized periods are refused. */
export async function deleteReviewPeriod(id: number) {
  return xanoFetch<{ deleted_reviews: number }>(`/review_periods/${id}`, { method: "DELETE" })
}

/** What finalizing would freeze for each student over a date range (read-only). */
export async function getReviewPeriodAwardPreview(expeditionsId: number, startDate: string, endDate: string) {
  return xanoFetch<ReviewPeriodAwardPreview>(
    `/review_period_award_preview?expeditions_id=${expeditionsId}&startDate=${startDate}&endDate=${endDate}`
  )
}

export async function getExpeditionPerformanceReviews(expeditionsId: number) {
  return xanoFetch<any[]>(`/expedition_performance_reviews?expeditions_id=${expeditionsId}`)
}

export async function getProfessionalismByStudentAndDate(
  studentsId: number,
  expeditionsId: number,
  startDate: string,
  endDate: string
) {
  return xanoFetch<any[]>(
    `/expeditions_professionalism_by_student_and_date?students_id=${studentsId}&expeditions_id=${expeditionsId}&startDate=${startDate}&endDate=${endDate}`
  )
}

export async function getPerformanceReviewById(reviewId: number) {
  return xanoFetch<any>(`/expedition_performance_reviews/${reviewId}`)
}

export async function updatePerformanceReviewNotes(id: number, notes: string, expedition_staff_id?: number) {
  const data: any = { notes }
  if (expedition_staff_id !== undefined) {
    data.expedition_staff_id = expedition_staff_id
  }
  return xanoFetch<any>(`/expedition_performance_reviews/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deletePerformanceReview(id: number) {
  return xanoFetch<any>(`/expedition_performance_reviews/${id}`, {
    method: "DELETE",
  })
}

// ============ Bonus Options ============
export async function getExpeditionBonus() {
  return xanoFetch<any[]>("/expedition_bonus")
}

// ============ Penalty Options ============
/** Change which score categories a bonus reason is offered for. */
export async function updateExpeditionBonusCategories(id: number, categories: ReasonCategory[]) {
  return xanoFetch<any>(`/expedition_bonus/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ expedition_bonus_id: id, categories }),
  })
}

/** Change which score categories a penalty reason is offered for. */
export async function updateExpeditionPenaltyCategories(id: number, categories: ReasonCategory[]) {
  return xanoFetch<any>(`/expedition_penalty/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ expedition_penalty_id: id, categories }),
  })
}

export async function getExpeditionPenalty() {
  return xanoFetch<any[]>("/expedition_penalty")
}

// ============ Journal Status Options ============
export async function getExpeditionJournalStatus() {
  return xanoFetch<any[]>("/expedition_journal_status")
}

// ============ Vessel position ============
// Latest known position of the boat sailing an expedition (defaults to the
// active expedition). See lib/vessel-position.ts for the response shape.
export async function getVesselPosition(expeditionsId?: number) {
  const url = expeditionsId ? `/vessel_position?expeditions_id=${expeditionsId}` : "/vessel_position"
  return xanoFetch<VesselPositionResponse>(url)
}

// ============ Locations ============
export async function getExpeditionLocations(expeditionsId?: number) {
  const url = expeditionsId 
    ? `/expedition_locations?expeditions_id=${expeditionsId}`
    : "/expedition_locations"
  return xanoFetch<any[]>(url)
}

// ============ Schedule Templates ============
export async function getExpeditionScheduleTemplates() {
  return xanoFetch<any[]>("/expeditions_schedule_templates")
}

export async function addExpeditionScheduleTemplate(date: string, templateId: number) {
  return xanoFetch<any>(`/add_expedition_schedule_template?date=${date}&expeditions_schedule_templates_id=${templateId}`, {
    method: "GET",
  })
}

export async function createExpeditionScheduleTemplate(templateName: string, itemIds: number[]) {
  return xanoFetch<any>("/expeditions_schedule_templates", {
    method: "POST",
    body: JSON.stringify({
      template_name: templateName,
      expedition_schedule_items_id: itemIds,
    }),
  })
}

// ============ School Management ============
export async function getSchoolTerms() {
  return xanoFetch<any[]>("/schoolterms")
}

export async function getSchoolYears() {
  return xanoFetch<any[]>("/schoolyears")
}

// ============ Expedition Management ============
export async function createExpedition(data: {
  name: string
  startDate: string
  endDate: string
  schoolterms_id: number
  schoolyears_id: number
  expedition_type?: ExpeditionType
  // Public site fields (see lib/expedition-site.ts)
  title?: string
  slug?: string
  is_published?: boolean
  published_at?: number
}) {
  return xanoFetch<any>("/expeditions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

export async function updateExpedition(id: number, data: {
  expeditions_id?: number
  name?: string
  startDate?: string
  endDate?: string
  schoolterms_id?: number
  schoolyears_id?: number
  isActive?: boolean
  expedition_type?: ExpeditionType
  // Public site fields (see lib/expedition-site.ts)
  title?: string
  slug?: string
  is_published?: boolean
  published_at?: number
}) {
  return xanoFetch<any>(`/expeditions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      expeditions_id: id,
      ...data,
    }),
  })
}

// Deletes the expedition row only; Xano refuses the active expedition.
export async function deleteExpedition(id: number) {
  return xanoFetch<null>(`/expeditions/${id}`, { method: "DELETE" })
}

// ============ Student Management ============
export async function updateStudent(id: number, data: any) {
  return xanoFetch<any>(`/students/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

// ============ Dish Days Management ============
export async function getExpeditionDishDays(expeditionsId?: number) {
  // Xano filters by expedition when the id is given (it used to return every expedition's rows).
  return xanoFetch<any[]>(expeditionsId ? `/expedition_dish_days?expeditions_id=${expeditionsId}` : "/expedition_dish_days")
}

export async function updateExpeditionDishDay(id: number, data: {
  dishteam?: string
  day_of_week?: string
  wash?: number[]
  dry?: number[]
  support?: number
  supervisor?: number
}) {
  return xanoFetch<any>(`/expedition_dish_days/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function createExpeditionDishDay(data: {
  dishteam: string
  day_of_week: string
  expeditions_id: number
  wash?: number[]
  dry?: number[]
  support?: number
  supervisor?: number
}) {
  return xanoFetch<any>("/expedition_dish_days", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionDishDay(id: number) {
  return xanoFetch<any>(`/expedition_dish_days/${id}`, {
    method: "DELETE",
  })
}

// ============ Galley Team Management ============
export async function getExpeditionsGalleyTeam(expeditionsId?: number) {
  const url = expeditionsId 
    ? `/expeditions_galley_team?expeditions_id=${expeditionsId}`
    : "/expeditions_galley_team"
  return xanoFetch<any[]>(url)
}

export async function updateExpeditionsGalleyTeam(id: number, data: {
  students_id?: number[]
  expedition_staff_id?: number
}) {
  return xanoFetch<any>(`/expeditions_galley_team/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function createExpeditionsGalleyTeam(data: {
  name: string
  expeditions_id: number
  students_id?: number[]
  expedition_staff_id?: number
}) {
  return xanoFetch<any>("/expeditions_galley_team", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionsGalleyTeam(id: number) {
  return xanoFetch<any>(`/expeditions_galley_team/${id}`, {
    method: "DELETE",
  })
}

// ============ Intake Form Management ============
export async function getExpeditionsStudentInformation() {
  return xanoFetch<any[]>("/expeditions_student_information")
}

export async function getExpeditionsStudentInformationById(id: number) {
  return xanoFetch<any>(`/expeditions_student_information/${id}`)
}

export async function updateExpeditionsStudentInformation(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expeditions_student_information/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionsStudentInformation(id: number) {
  return xanoFetch<any>(`/expeditions_student_information/${id}`, {
    method: "DELETE",
  })
}

// ============ Staff Management ============
export async function createTeacher(data: {
  name: string
  role?: string
  expeditions_id?: number[]
}) {
  return xanoFetch<any>("/teachers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

export async function updateTeacher(id: number, data: any) {
  return xanoFetch<any>(`/teachers/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

// ============ Laptops Management ============
export async function getExpeditionLaptops() {
  return xanoFetch<any[]>("/expedition_laptops")
}

// ============ Rooms Management ============
export async function getExpeditionsRooms() {
  return xanoFetch<any[]>("/expeditions_rooms")
}

// ============ Expedition Assignments ============
export async function createExpeditionAssignment(data: {
  expedition_staff_id?: number
  students_id?: number
  expeditions_id: number
  department?: string
  dish_day?: string
  laptop?: string
  bunk?: string
}) {
  return xanoFetch<any>("/expedition_student_assignments", {
    method: "POST",
    body: JSON.stringify({
      expedition_staff_id: data.expedition_staff_id || 0,
      students_id: data.students_id || 0,
      expeditions_id: data.expeditions_id,
      department: data.department || "",
      dish_day: data.dish_day || "",
      laptop: data.laptop || "",
      bunk: data.bunk || "",
    }),
  })
}

export async function getExpeditionAssignments() {
  return xanoFetch<any[]>("/expedition_student_assignments")
}

export async function getExpeditionAssignmentsByExpedition(expeditionsId: number) {
  const allAssignments = await xanoFetch<any[]>("/expedition_student_assignments")
  return allAssignments.filter((a: any) => a.expeditions_id === expeditionsId)
}

export async function updateExpeditionAssignment(id: number, data: {
  expedition_staff_id?: number
  students_id?: number
  expeditions_id?: number
  expedition_departments_id?: number[]
  dish_day?: string | null
  laptop?: string | null
  bunk?: string | null
  isArchived?: boolean
  /** "passed", "not_passed", or "" while undecided (the Completion tab). */
  completion?: string
  whatever_it_takes_award?: boolean
}) {
  return xanoFetch<any>(`/expedition_student_assignments/${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      expedition_student_assignments_id: id,
      ...data,
    }),
  })
}

export async function deleteExpeditionAssignment(id: number) {
  return xanoFetch<any>(`/expedition_student_assignments/${id}`, {
    method: "DELETE",
  })
}


// ============ Locations Management ============
export async function createExpeditionLocation(data: {
  port: string
  country: string
  lat: number
  long: number
  expeditions_id: number
  timezone: string
}) {
  return xanoFetch<any>("/expedition_locations", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionLocation(id: number, data: Partial<{
  port: string
  country: string
  lat: number
  long: number
  expeditions_id: number
  timezone: string
}>) {
  return xanoFetch<any>(`/expedition_locations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionLocation(id: number) {
  return xanoFetch<any>(`/expedition_locations/${id}`, {
    method: "DELETE",
  })
}

// ============ Discipline Management ============
export async function getExpeditionDiscipline(expeditionsId: number) {
  return xanoFetch<any[]>(`/expedition_discipline?expeditions_id=${expeditionsId}`)
}

export async function getExpeditionDisciplineById(id: number) {
  return xanoFetch<any>(`/expedition_discipline/${id}`)
}

export async function createExpeditionDiscipline(data: {
  expeditions_id: number
  students_id: number
  date: string
  isReferral: boolean
  reason: string
  summary_of_incident: string
  consequence: string
  /** Days the consequence lasts (shore leave, activity suspension); 0 when not applicable. */
  consequence_days?: number
  expedition_staff_id: number
  action_taken: string
}) {
  return xanoFetch<any>("/expedition_discipline", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionDiscipline(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_discipline/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionDiscipline(id: number) {
  return xanoFetch<any>(`/expedition_discipline/${id}`, {
    method: "DELETE",
  })
}

// ============ Staff Validation ============
export async function validateStaffByEmail(email: string) {
  try {
    const res = await fetch(`${XANO_BASE_URL}/validate_staff?email=${encodeURIComponent(email)}`, { headers: xanoKeyHeaders() })
    if (!res.ok) {
      return null
    }
    return res.json()
  } catch (error) {
    console.error("Error validating staff:", error)
    return null
  }
}

// ============ Cookbook / Recipes ============
export async function getExpeditionCookbook() {
  return xanoFetch<any[]>("/expedition_cookbook")
}

export async function getExpeditionCookbookByType(type: string) {
  return xanoFetch<any[]>(`/expedition_cookbook_by_type?type=${encodeURIComponent(type)}`)
}

export async function getExpeditionCookbookById(id: number) {
  return xanoFetch<any>(`/expedition_cookbook/${id}`)
}

export async function getIndividualRecipe(cookbookId: number) {
  return xanoFetch<any[]>(`/individual_recipe?expedition_cookbook_id=${cookbookId}`)
}

// Every recipe-ingredient row across the whole cookbook. Used to suggest
// known ingredient names (and their type) when adding a galley inventory item.
export async function getExpeditionRecipeIngredients() {
  return xanoFetch<any[]>("/expeditions_recipes")
}

// ============ Expedition Ingredient Types ============
export async function getExpeditionsIngredientTypes() {
  return xanoFetch<any[]>("/expeditions_ingredient_types")
}

// ============ Galley Equipment ============
export async function getGalleyEquipment() {
  return xanoFetch<any[]>("/expedition_galley_equipment")
}

/** Every instruction step of every recipe (expedition_cookbook_id, step, equipment ids...). */
export async function getExpeditionRecipeInstructions() {
  return xanoFetch<any[]>("/expedition_recipe_instructions")
}

export async function createGalleyEquipment(data: {
  name: string
  category?: string
  location?: string
}) {
  return xanoFetch<any>("/expedition_galley_equipment", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateGalleyEquipment(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_galley_equipment/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteGalleyEquipment(id: number) {
  return xanoFetch<any>(`/expedition_galley_equipment/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Inventory Locations ============
export async function getExpeditionInventoryLocations() {
  return xanoFetch<any[]>("/expedition_inventory_locations")
}

export async function createExpeditionInventoryLocation(data: Record<string, any>) {
  return xanoFetch<any>("/expedition_inventory_locations", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionInventoryLocation(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_inventory_locations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionInventoryLocation(id: number) {
  return xanoFetch<any>(`/expedition_inventory_locations/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Departments ============
export async function getExpeditionDepartments() {
  return xanoFetch<any[]>("/expedition_departments")
}

// ============ Passage Logs ============
export async function getExpeditionPassageLogs() {
  return xanoFetch<any[]>("/expedition_passage_logs")
}

export async function getExpeditionPassageLogById(id: number) {
  return xanoFetch<any>(`/expedition_passage_logs/${id}`)
}

export async function createExpeditionPassageLog(data: Record<string, any>) {
  return xanoFetch<any>("/expedition_passage_logs", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionPassageLog(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_passage_logs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionPassageLog(id: number) {
  return xanoFetch<any>(`/expedition_passage_logs/${id}`, {
    method: "DELETE",
  })
}

// ============ Toddle Integration ============
export async function reloadToddleStudents() {
  return xanoFetch<any>("/toddle_students_api")
}

// ============ Expeditions Inventory ============
export async function getExpeditionsInventory() {
  return xanoFetch<any[]>("/expeditions_inventory")
}

export async function getExpeditionsInventoryItem(id: number) {
  return xanoFetch<any>(`/expeditions_inventory/${id}`)
}

export async function createExpeditionsInventoryItem(data: {
  name: string
  type: string
  location: string
  packages: number
  oz_per_package: number
  notes?: string
  fullness?: number
  isContainer?: boolean
  isNotPackage?: boolean
}) {
  return xanoFetch<any>("/expeditions_inventory", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionsInventoryItem(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expeditions_inventory/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionsInventoryItem(id: number) {
  return xanoFetch<any>(`/expeditions_inventory/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Uniform Inventory ============
export async function getExpeditionUniformInventory() {
  return xanoFetch<any[]>("/expedition_uniform_inventory")
}

export async function createExpeditionUniformInventoryItem(data: {
  name: string
  type: string
  size: string
  color: string
  quantity: number
  location?: string
}) {
  return xanoFetch<any>("/expedition_uniform_inventory", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionUniformInventoryItem(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_uniform_inventory/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionUniformInventoryItem(id: number) {
  return xanoFetch<any>(`/expedition_uniform_inventory/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Linen Inventory ============
export async function getExpeditionLinenInventory() {
  return xanoFetch<any[]>("/expedition_linen_inventory")
}

export async function createExpeditionLinenInventoryItem(data: {
  name: string
  type: string
  size: string
  color: string
  quantity: number
  brand: string
  location?: string
}) {
  return xanoFetch<any>("/expedition_linen_inventory", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionLinenInventoryItem(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_linen_inventory/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionLinenInventoryItem(id: number) {
  return xanoFetch<any>(`/expedition_linen_inventory/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Supplies ============
export async function getExpeditionsSupplies() {
  return xanoFetch<any[]>("/expeditions_supplies")
}

export async function createExpeditionsSuppliesItem(data: {
  name: string
  type: string
  isOutofStock?: boolean
  notes?: string
  quantity?: number
  isArchived?: boolean
  cost?: number
  url?: string
  location?: string
  size?: string
}) {
  return xanoFetch<any>("/expeditions_supplies", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionsSuppliesItem(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expeditions_supplies/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionsSuppliesItem(id: number) {
  return xanoFetch<any>(`/expeditions_supplies/${id}`, {
    method: "DELETE",
  })
}

export async function getExpeditionSupplyInventoryLocations() {
  return xanoFetch<any[]>("/expedition_supply_inventory_locations")
}

export async function createExpeditionSupplyInventoryLocation(data: { name: string; description?: string }) {
  return xanoFetch<any>("/expedition_supply_inventory_locations", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionSupplyInventoryLocation(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_supply_inventory_locations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionSupplyInventoryLocation(id: number) {
  return xanoFetch<any>(`/expedition_supply_inventory_locations/${id}`, {
    method: "DELETE",
  })
}

// ============ Expedition Supply Types ============
export async function getExpeditionSupplyTypes() {
  return xanoFetch<any[]>("/expedition_supply_types")
}

export async function createExpeditionSupplyType(data: { name: string }) {
  return xanoFetch<any>("/expedition_supply_types", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionSupplyType(id: number) {
  return xanoFetch<any>(`/expedition_supply_types/${id}`, {
    method: "DELETE",
  })
}

// ============ Image upload ============
export async function uploadImageToXano(file: File): Promise<any> {
  const formData = new FormData()
  formData.append("content", file)
  const res = await fetch(`${XANO_BASE_URL}/upload/image`, {
    method: "POST",
    headers: xanoKeyHeaders(),
    body: formData,
  })
  if (!res.ok) throw new Error(`Image upload failed: ${res.status}`)
  return res.json()
}

// ============ Expedition Linen/Uniform Inventory Locations ============
// Shared between linen-inventory and uniform-inventory.
export async function getExpeditionLinenInventoryLocations() {
  return xanoFetch<any[]>("/expedition_linen_inventory_locations")
}

export async function createExpeditionLinenInventoryLocation(data: { name: string; description?: string }) {
  return xanoFetch<any>("/expedition_linen_inventory_locations", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

export async function updateExpeditionLinenInventoryLocation(id: number, data: Record<string, any>) {
  return xanoFetch<any>(`/expedition_linen_inventory_locations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export async function deleteExpeditionLinenInventoryLocation(id: number) {
  return xanoFetch<any>(`/expedition_linen_inventory_locations/${id}`, {
    method: "DELETE",
  })
}


// ============ Toddle Term Grades (Grades tab) ============
// The grades live in the professionalism dashboard's Xano group behind a service key, so the
// browser reaches them through this app's /api/grades routes (lib/xano-grades.ts), never Xano.
import { parseTermGradesPayload, type TermGradesPayload, type TermGradesRefreshResult } from "@/lib/grades"

/** Every stored Toddle overall score, all grading periods of a school year (by name,
 *  e.g. "2026-2027"), for the given students' Toddle ids. */
export async function getTermGrades(schoolYear: string, studentToddleIds: string[]): Promise<TermGradesPayload> {
  const params = new URLSearchParams({ school_year: schoolYear, students: studentToddleIds.join(",") })
  const res = await fetch(`/api/grades?${params.toString()}`, { cache: "no-store" })
  if (!res.ok) {
    let detail = ""
    try { detail = (await res.json())?.message || "" } catch {}
    throw new Error(detail || `Grades request failed (${res.status})`)
  }
  return parseTermGradesPayload(await res.json())
}

/** Runs the grades-only Toddle pull now (Xano throttles it to once a minute). Callers refetch afterwards. */
export async function refreshTermGrades(): Promise<TermGradesRefreshResult> {
  const res = await fetch(`/api/grades/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", cache: "no-store" })
  if (!res.ok) {
    let detail = ""
    try { detail = (await res.json())?.message || "" } catch {}
    throw new Error(detail || `Toddle pull failed (${res.status})`)
  }
  const data = await res.json()
  return {
    skipped: data?.skipped === true,
    seconds_ago: typeof data?.seconds_ago === "number" ? data.seconds_ago : null,
    last_run: data?.last_run && typeof data.last_run === "object" ? data.last_run : null,
  }
}
