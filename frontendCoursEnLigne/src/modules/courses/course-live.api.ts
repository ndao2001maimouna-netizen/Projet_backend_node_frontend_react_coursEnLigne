import { request } from '../../services/api'

export type CourseLiveAccessMode = 'public' | 'approval' | 'enrolled'
export type CourseLiveAccessRequestStatus = 'pending' | 'approved' | 'rejected' | 'expired'

export interface CourseLiveStatus {
  active: boolean
  courseTitle: string
  accessMode: CourseLiveAccessMode
}

export interface CourseLiveCredentials {
  token: string
  serverUrl: string
  courseTitle: string
  hostIdentity: string
  accessMode?: CourseLiveAccessMode
  inviteCode?: string
}

export interface CourseLiveAccessRequestCredentials {
  requestId: string
  requestSecret: string
}

export interface CourseLiveAccessRequestSummary {
  id: string
  displayName: string
  createdAt: string
}

interface ApiResponse<Data> {
  success: boolean
  data?: Data
}

function isAccessMode(value: unknown): value is CourseLiveAccessMode {
  return value === 'public' || value === 'approval' || value === 'enrolled'
}

function parseCredentials(
  response: ApiResponse<CourseLiveCredentials>,
): CourseLiveCredentials {
  if (
    !response.success ||
    typeof response.data?.token !== 'string' ||
    typeof response.data.serverUrl !== 'string' ||
    typeof response.data.courseTitle !== 'string' ||
    typeof response.data.hostIdentity !== 'string'
  ) {
    throw new Error('La réponse de connexion au live est invalide.')
  }
  return response.data
}

export async function getCourseLiveStatus(courseId: string): Promise<CourseLiveStatus> {
  const response = await request<ApiResponse<CourseLiveStatus>>(
    `/courses/${encodeURIComponent(courseId)}/live`,
    {},
    'Impossible de vérifier le live.',
  )

  if (
    !response.success ||
    typeof response.data?.active !== 'boolean' ||
    typeof response.data.courseTitle !== 'string'
  ) {
    throw new Error('La réponse du statut du live est invalide.')
  }
  return {
    ...response.data,
    accessMode: isAccessMode(response.data.accessMode) ? response.data.accessMode : 'enrolled',
  }
}

export async function startCourseLive(
  courseId: string,
  accessMode: CourseLiveAccessMode,
): Promise<CourseLiveCredentials> {
  const response = await request<ApiResponse<CourseLiveCredentials>>(
    `/courses/${encodeURIComponent(courseId)}/live/start`,
    { method: 'POST', data: { accessMode } },
    'Impossible de démarrer le live.',
  )
  const credentials = parseCredentials(response)
  if (
    !isAccessMode(credentials.accessMode) ||
    (credentials.accessMode !== 'enrolled' && typeof credentials.inviteCode !== 'string')
  ) {
    throw new Error('Les informations d’accès au live sont invalides.')
  }
  return credentials
}

export async function joinCourseLive(courseId: string): Promise<CourseLiveCredentials> {
  const response = await request<ApiResponse<CourseLiveCredentials>>(
    `/courses/${encodeURIComponent(courseId)}/live/token`,
    { method: 'POST' },
    'Impossible de rejoindre le live.',
  )
  return parseCredentials(response)
}

export async function rotateCourseLiveInvite(courseId: string): Promise<string> {
  const response = await request<ApiResponse<{ inviteCode: string }>>(
    `/courses/${encodeURIComponent(courseId)}/live/invite/rotate`,
    { method: 'POST' },
    'Impossible de créer le lien d’accès.',
  )
  if (!response.success || typeof response.data?.inviteCode !== 'string') {
    throw new Error('Le serveur n’a pas fourni de lien d’accès valide.')
  }
  return response.data.inviteCode
}

export async function resolveCourseLiveInvite(
  courseId: string,
  inviteCode: string,
): Promise<CourseLiveStatus> {
  const response = await request<ApiResponse<CourseLiveStatus>>(
    `/courses/${encodeURIComponent(courseId)}/live/invite/resolve`,
    { method: 'POST', data: { inviteCode } },
    'Ce lien de live est invalide ou expiré.',
  )
  if (
    !response.success ||
    response.data?.active !== true ||
    typeof response.data.courseTitle !== 'string' ||
    !isAccessMode(response.data.accessMode) ||
    response.data.accessMode === 'enrolled'
  ) {
    throw new Error('Ce lien de live est invalide ou expiré.')
  }
  return response.data
}

export async function joinCourseLiveByInvite(
  courseId: string,
  inviteCode: string,
  displayName: string,
): Promise<CourseLiveCredentials> {
  const response = await request<ApiResponse<CourseLiveCredentials>>(
    `/courses/${encodeURIComponent(courseId)}/live/invite/join`,
    { method: 'POST', data: { inviteCode, displayName } },
    'Impossible de rejoindre le live.',
  )
  return parseCredentials(response)
}

export async function requestCourseLiveAccess(
  courseId: string,
  inviteCode: string,
  displayName: string,
): Promise<CourseLiveAccessRequestCredentials> {
  const response = await request<
    ApiResponse<CourseLiveAccessRequestCredentials & { status: CourseLiveAccessRequestStatus }>
  >(
    `/courses/${encodeURIComponent(courseId)}/live/invite/request`,
    { method: 'POST', data: { inviteCode, displayName } },
    'Impossible d’envoyer la demande d’accès.',
  )
  if (
    !response.success ||
    typeof response.data?.requestId !== 'string' ||
    typeof response.data.requestSecret !== 'string' ||
    response.data.status !== 'pending'
  ) {
    throw new Error('La réponse à la demande d’accès est invalide.')
  }
  return response.data
}

export async function getCourseLiveAccessRequestStatus(
  courseId: string,
  credentials: CourseLiveAccessRequestCredentials,
): Promise<CourseLiveAccessRequestStatus> {
  const response = await request<ApiResponse<{ status: CourseLiveAccessRequestStatus }>>(
    `/courses/${encodeURIComponent(courseId)}/live/invite/request-status`,
    { method: 'POST', data: credentials },
    'Impossible de vérifier la demande d’accès.',
  )
  const requestStatus = response.data?.status
  if (
    !response.success ||
    !requestStatus ||
    !['pending', 'approved', 'rejected', 'expired'].includes(requestStatus)
  ) {
    throw new Error('Le statut de la demande d’accès est invalide.')
  }
  return requestStatus
}

export async function joinApprovedCourseLive(
  courseId: string,
  credentials: CourseLiveAccessRequestCredentials,
): Promise<CourseLiveCredentials> {
  const response = await request<ApiResponse<CourseLiveCredentials>>(
    `/courses/${encodeURIComponent(courseId)}/live/invite/request-join`,
    { method: 'POST', data: credentials },
    'Impossible de rejoindre le live.',
  )
  return parseCredentials(response)
}

export async function getCourseLiveAccessRequests(
  courseId: string,
): Promise<CourseLiveAccessRequestSummary[]> {
  const response = await request<ApiResponse<CourseLiveAccessRequestSummary[]>>(
    `/courses/${encodeURIComponent(courseId)}/live/requests`,
    {},
    'Impossible de charger les demandes d’accès.',
  )
  if (
    !response.success ||
    !Array.isArray(response.data) ||
    response.data.some(
      (item) =>
        typeof item.id !== 'string' ||
        typeof item.displayName !== 'string' ||
        typeof item.createdAt !== 'string',
    )
  ) {
    throw new Error('La liste des demandes d’accès est invalide.')
  }
  return response.data
}

export async function decideCourseLiveAccessRequest(
  courseId: string,
  requestId: string,
  decision: 'approve' | 'reject',
): Promise<void> {
  const response = await request<ApiResponse<{ status: 'approved' | 'rejected' }>>(
    `/courses/${encodeURIComponent(courseId)}/live/requests/${encodeURIComponent(requestId)}`,
    { method: 'PATCH', data: { decision } },
    'Impossible de traiter la demande d’accès.',
  )
  if (!response.success || !['approved', 'rejected'].includes(response.data?.status ?? '')) {
    throw new Error('Le serveur n’a pas confirmé le traitement de la demande.')
  }
}

export async function stopCourseLive(courseId: string): Promise<void> {
  const response = await request<ApiResponse<{ stopped: boolean }>>(
    `/courses/${encodeURIComponent(courseId)}/live`,
    { method: 'DELETE' },
    'Impossible de terminer le live.',
  )

  if (!response.success || typeof response.data?.stopped !== 'boolean') {
    throw new Error('Le serveur n’a pas confirmé la fin du live.')
  }
}
