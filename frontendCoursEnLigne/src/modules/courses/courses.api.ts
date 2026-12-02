import { request } from '../../services/api'

export type CourseCategory = 'dev' | 'data' | 'other'
export type CourseStatus = 'brouillon' | 'publier' | 'archiver'
export type EnrollmentStatus = 'pending' | 'active' | 'completed' | 'cancelled'

export interface PublicCourse {
  id: string
  title: string
  description: string
  niveau: string
  categorie: CourseCategory
  teacherName: string | null
}

export interface CoursePlanLesson {
  id: string
  title: string
  position: number
}

export interface CoursePlanModule {
  id: string
  title: string
  position: number
  lessons: CoursePlanLesson[]
}

export interface PublicCoursePlan extends PublicCourse {
  modules: CoursePlanModule[]
}

export interface ManagedCourseDetails extends ManagedCourse {
  modules: Array<{
    id: string
    title: string
    description: string | null
    position: number
    lessons: Array<{
      id: string
      title: string
      content: string | null
      position: number
    }>
  }>
}

export interface CreateCourseInput {
  title: string
  description: string
  niveau: string
  categorie: CourseCategory
  status: CourseStatus
}

export type ManagedCourse = PublicCourse & { status: CourseStatus }

export interface CoursePagination {
  page: number
  per_page: number
  total: number
  total_pages: number
}

export interface StudentEnrollment {
  id: string
  courseId: string
  status: EnrollmentStatus
  enrolledAt: string
  completedAt: string | null
  course?: ManagedCourse
  user?: {
    id: string
    name: string
    email: string
  }
}

interface PublicCourseCatalogResponse {
  success: boolean
  data?: PublicCourse[]
  meta?: CoursePagination
}

interface PublicCoursePlanResponse {
  success: boolean
  data?: PublicCoursePlan
}

interface ManagedCoursesResponse {
  success: boolean
  data?: ManagedCourse[]
  meta?: CoursePagination
}

interface ManagedCourseResponse {
  success: boolean
  data?: ManagedCourse
}

interface ManagedCourseDetailsResponse {
  success: boolean
  data?: ManagedCourseDetails
}

interface DeleteCourseResponse {
  success: boolean
}

interface StudentEnrollmentsResponse {
  success: boolean
  data?: StudentEnrollment[]
  meta?: CoursePagination
}

interface StudentEnrollmentResponse {
  success: boolean
  data?: StudentEnrollment
}

export async function getPublicCourses(): Promise<PublicCourse[]> {
  const response = await request<PublicCourseCatalogResponse>(
    '/courses/catalog?per_page=50',
    {},
    'Impossible de charger les cours.',
  )

  if (!response.success || !Array.isArray(response.data)) {
    throw new Error('La réponse du catalogue de cours est invalide.')
  }

  return response.data
}

export async function getPublicCoursePage(input: {
  page: number
  perPage: number
  categorie?: CourseCategory
  niveau?: string
  search?: string
}): Promise<{ courses: PublicCourse[]; pagination: CoursePagination }> {
  const query = new URLSearchParams({
    page: String(input.page),
    per_page: String(input.perPage),
  })
  if (input.categorie) query.set('categorie', input.categorie)
  if (input.niveau) query.set('niveau', input.niveau)
  if (input.search) query.set('search', input.search)

  const response = await request<PublicCourseCatalogResponse>(
    `/courses/catalog?${query.toString()}`,
    {},
    'Impossible de charger les cours.',
  )

  if (!response.success || !Array.isArray(response.data) || !response.meta) {
    throw new Error('La réponse du catalogue de cours est invalide.')
  }

  return { courses: response.data, pagination: response.meta }
}

export async function getPublicCoursePlan(courseId: string): Promise<PublicCoursePlan> {
  const response = await request<PublicCoursePlanResponse>(
    `/courses/${courseId}/plan`,
    {},
    'Impossible de charger le plan du cours.',
  )

  if (!response.success || !response.data?.id || !Array.isArray(response.data.modules)) {
    throw new Error('La réponse du plan de cours est invalide.')
  }

  return response.data
}

export async function createCourse(input: CreateCourseInput): Promise<ManagedCourse> {
  const response = await request<ManagedCourseResponse>(
    '/courses',
    { method: 'POST', data: input },
    'La création du cours a échoué.',
  )

  if (!response.success || !response.data?.id) {
    throw new Error('La réponse du serveur ne contient pas le cours créé.')
  }

  return response.data
}

export async function getManagedCourses(): Promise<ManagedCourse[]> {
  const result = await getManagedCoursePage({ page: 1, perPage: 50 })
  return result.courses
}

export async function getManagedCoursePage(input: {
  page: number
  perPage: number
  status?: CourseStatus
  categorie?: CourseCategory
  search?: string
}): Promise<{ courses: ManagedCourse[]; pagination: CoursePagination }> {
  const query = new URLSearchParams({
    page: String(input.page),
    per_page: String(input.perPage),
  })
  if (input.status) query.set('status', input.status)
  if (input.categorie) query.set('categorie', input.categorie)
  if (input.search) query.set('search', input.search)

  const response = await request<ManagedCoursesResponse>(
    `/courses?${query.toString()}`,
    {},
    'Impossible de charger les cours à gérer.',
  )

  if (!response.success || !Array.isArray(response.data) || !response.meta) {
    throw new Error('La réponse de la liste des cours est invalide.')
  }

  return { courses: response.data, pagination: response.meta }
}

export async function getManagedCourseDetails(courseId: string): Promise<ManagedCourseDetails> {
  const response = await request<ManagedCourseDetailsResponse>(
    `/courses/${courseId}/details`,
    {},
    'Impossible de charger les détails du cours.',
  )

  if (!response.success || !response.data?.id || !Array.isArray(response.data.modules)) {
    throw new Error('La réponse des détails du cours est invalide.')
  }

  return response.data
}

export async function getEnrolledCourseContent(courseId: string): Promise<ManagedCourseDetails> {
  const response = await request<ManagedCourseDetailsResponse>(
    `/courses/${courseId}/learning`,
    {},
    'Impossible de charger le contenu du cours.',
  )

  if (!response.success || !response.data?.id || !Array.isArray(response.data.modules)) {
    throw new Error('La réponse du cours est invalide.')
  }

  return response.data
}

export async function updateCourse(
  courseId: string,
  input: Partial<Pick<CreateCourseInput, 'title' | 'description' | 'niveau' | 'categorie'>>,
): Promise<ManagedCourse> {
  const response = await request<ManagedCourseResponse>(
    `/courses/${courseId}`,
    { method: 'PATCH', data: input },
    'La modification du cours a échoué.',
  )

  if (!response.success || !response.data?.id) {
    throw new Error('La réponse du serveur ne contient pas le cours modifié.')
  }

  return response.data
}

export async function publishCourse(courseId: string): Promise<ManagedCourse> {
  const response = await request<ManagedCourseResponse>(
    `/courses/${courseId}/publish`,
    { method: 'POST' },
    'La publication du cours a échoué.',
  )

  if (!response.success || !response.data?.id) {
    throw new Error('La réponse du serveur ne contient pas le cours publié.')
  }

  return response.data
}

export async function deleteCourse(courseId: string): Promise<void> {
  const response = await request<DeleteCourseResponse>(
    `/courses/${courseId}`,
    { method: 'DELETE' },
    'La suppression du brouillon a échoué.',
  )

  if (!response.success) {
    throw new Error('Le serveur n’a pas confirmé la suppression du brouillon.')
  }
}

export async function getStudentEnrollments(): Promise<StudentEnrollment[]> {
  const enrollments: StudentEnrollment[] = []
  const perPage = 100
  let page = 1
  let totalPages = 1

  while (page <= totalPages) {
    const query = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    })
    const response = await request<StudentEnrollmentsResponse>(
      `/enrollments?${query.toString()}`,
      {},
      'Impossible de charger vos inscriptions.',
    )

    if (!response.success || !Array.isArray(response.data) || !response.meta) {
      throw new Error('La réponse des inscriptions est invalide.')
    }

    enrollments.push(...response.data)
    totalPages = response.meta.total_pages
    page += 1
  }

  return enrollments
}

export async function getPendingEnrollmentRequests(): Promise<StudentEnrollment[]> {
  const response = await request<StudentEnrollmentsResponse>(
    '/enrollments?status=pending&per_page=100',
    {},
    'Impossible de charger les demandes d’inscription.',
  )

  if (!response.success || !Array.isArray(response.data)) {
    throw new Error('La réponse des demandes d’inscription est invalide.')
  }

  return response.data
}

export async function enrollInCourse(courseId: string): Promise<StudentEnrollment> {
  const response = await request<StudentEnrollmentResponse>(
    '/enrollments',
    { method: 'POST', data: { courseId } },
    'L’inscription au cours a échoué.',
  )

  if (!response.success || !response.data?.id) {
    throw new Error('La réponse du serveur ne contient pas l’inscription créée.')
  }

  return response.data
}

export async function cancelEnrollment(enrollmentId: string): Promise<void> {
  const response = await request<StudentEnrollmentResponse>(
    `/enrollments/${enrollmentId}`,
    { method: 'PATCH', data: { status: 'cancelled' } },
    'L’annulation de l’inscription a échoué.',
  )

  if (!response.success) {
    throw new Error('Le serveur n’a pas confirmé l’annulation de l’inscription.')
  }
}

export async function reviewEnrollmentRequest(
  enrollmentId: string,
  decision: 'active' | 'cancelled',
): Promise<void> {
  const response = await request<StudentEnrollmentResponse>(
    `/enrollments/${enrollmentId}`,
    { method: 'PATCH', data: { status: decision } },
    'La décision sur la demande a échoué.',
  )

  if (!response.success) {
    throw new Error('Le serveur n’a pas confirmé le traitement de la demande.')
  }
}
