import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk'
import { Op } from 'sequelize'
import { env } from '../../config/env.js'
import { Course } from './course.model.js'
import {
  CourseLiveAccessRequest,
  type CourseLiveAccessRequestStatus,
} from './course-live-access-request.model.js'
import { CourseLiveSession } from './course-live-session.model.js'
import type { CourseLiveAccessMode } from './course-live-session.model.js'
import { Enrollment } from '../enrollments/enrollment.model.js'
import { User } from '../users/user.model.js'
import type { UserRole } from '../users/user.model.js'
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js'

export interface LiveActor {
  userId: string
  role: UserRole
}

export interface LiveAccessRequestCredentials {
  requestId: string
  requestSecret: string
}

const ACCESS_REQUEST_TTL_MS = 15 * 60_000
const MAX_PENDING_ACCESS_REQUESTS = 100

function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex')
}

function matchesSecret(secret: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashSecret(secret), 'hex')
  const stored = Buffer.from(storedHash, 'hex')
  return candidate.length === stored.length && timingSafeEqual(candidate, stored)
}

function newSecret(): string {
  return randomBytes(32).toString('base64url')
}

type LiveKitConfig = {
  apiUrl: string
  serverUrl: string
  apiKey: string
  apiSecret: string
}

function getLiveKitConfig(): LiveKitConfig {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'Le service de cours en direct n’est pas configuré.')
  }

  let url: URL
  try {
    url = new URL(LIVEKIT_URL)
  } catch {
    throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'L’adresse du service de cours en direct est invalide.')
  }

  if (!['https:', 'http:', 'wss:', 'ws:'].includes(url.protocol)) {
    throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'Le protocole du service de cours en direct est invalide.')
  }
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'L’adresse LiveKit doit contenir uniquement le nom d’hôte.')
  }

  const secure = url.protocol === 'https:' || url.protocol === 'wss:'
  if (env.NODE_ENV === 'production' && !secure) {
    throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'LiveKit doit utiliser une connexion sécurisée en production.')
  }
  const hostname = url.host

  return {
    apiUrl: `${secure ? 'https:' : 'http:'}//${hostname}`,
    serverUrl: `${secure ? 'wss:' : 'ws:'}//${hostname}`,
    apiKey: LIVEKIT_API_KEY,
    apiSecret: LIVEKIT_API_SECRET,
  }
}

export class CourseLiveService {
  private get config() {
    return getLiveKitConfig()
  }

  private get rooms() {
    const config = this.config
    return new RoomServiceClient(config.apiUrl, config.apiKey, config.apiSecret)
  }

  async status(courseId: string, actor: LiveActor) {
    const course = await this.getAccessibleCourse(courseId, actor)
    const session = await CourseLiveSession.findByPk(course.id)
    if (!session) return { active: false, courseTitle: course.title, accessMode: 'enrolled' as const }

    if (!(await this.isRoomActive(session.roomName))) {
      await this.deleteRoomRequests(session.roomName)
      await session.destroy()
      return { active: false, courseTitle: course.title, accessMode: 'enrolled' as const }
    }

    return { active: true, courseTitle: course.title, accessMode: session.accessMode }
  }

  async start(
    courseId: string,
    actor: LiveActor,
    accessMode: CourseLiveAccessMode = 'enrolled',
  ) {
    const course = await this.getHostCourse(courseId, actor)
    if (course.status !== 'publier') {
      throw new ConflictError('Publiez le cours avant de démarrer un live.')
    }

    const previousSession = await CourseLiveSession.findByPk(course.id)
    if (previousSession && (await this.isRoomActive(previousSession.roomName))) {
      throw new ConflictError('Un live est déjà en cours pour ce cours.')
    }
    if (previousSession) {
      await this.deleteRoomRequests(previousSession.roomName)
      await previousSession.destroy()
    }

    const roomName = `course-${course.id}-${randomUUID()}`
    const inviteCode = accessMode === 'enrolled' ? null : newSecret()
    let roomCreated = false
    let session: CourseLiveSession | null = null

    try {
      await this.rooms.createRoom({
        name: roomName,
        emptyTimeout: 300,
        maxParticipants: 100,
      })
      roomCreated = true
      session = await CourseLiveSession.create({
        courseId: course.id,
        roomName,
        startedBy: actor.userId,
        startedAt: new Date(),
        accessMode,
        inviteTokenHash: inviteCode ? hashSecret(inviteCode) : null,
      })
      const credentials = await this.createCredentials(session, actor, course.title)
      return {
        ...credentials,
        accessMode,
        ...(inviteCode ? { inviteCode } : {}),
      }
    } catch (error) {
      const cleanupErrors: unknown[] = []
      if (session) {
        try {
          await this.deleteRoomRequests(session.roomName)
          await session.destroy()
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError)
        }
      }
      if (roomCreated) {
        try {
          await this.rooms.deleteRoom(roomName)
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError)
        }
      }
      if (cleanupErrors.length > 0) {
        throw new AggregateError([error, ...cleanupErrors], 'Impossible de démarrer ou nettoyer le live.')
      }
      throw error
    }
  }

  async join(courseId: string, actor: LiveActor) {
    const course = await this.getAccessibleCourse(courseId, actor)
    const session = await CourseLiveSession.findByPk(course.id)
    if (!session || !(await this.isRoomActive(session.roomName))) {
      if (session) {
        await this.deleteRoomRequests(session.roomName)
        await session.destroy()
      }
      throw new ConflictError('Aucun live n’est en cours pour ce cours.')
    }
    if (session.accessMode !== 'enrolled' && actor.role === 'learner') {
      throw new ForbiddenError('Ce live est accessible uniquement avec son lien.')
    }
    return this.createCredentials(session, actor, course.title)
  }

  async stop(courseId: string, actor: LiveActor) {
    const course = await this.getHostCourse(courseId, actor)
    const session = await CourseLiveSession.findByPk(course.id)
    if (!session) return { stopped: false }

    if (await this.isRoomActive(session.roomName)) {
      await this.rooms.deleteRoom(session.roomName)
    }
    await this.deleteRoomRequests(session.roomName)
    await session.destroy()
    return { stopped: true }
  }

  async resolveInvite(courseId: string, inviteCode: string) {
    const { course, session } = await this.getInviteSession(courseId, inviteCode)
    if (session.accessMode === 'enrolled') {
      throw new NotFoundError('Le lien du live est invalide ou expiré.')
    }
    return {
      active: true,
      courseTitle: course.title,
      accessMode: session.accessMode,
    }
  }

  async rotateInvite(courseId: string, actor: LiveActor) {
    const course = await this.getHostCourse(courseId, actor)
    const session = await this.getActiveSession(course.id)
    if (session.accessMode === 'enrolled') {
      throw new ConflictError('Ce live ne nécessite pas de lien d’accès.')
    }

    const inviteCode = newSecret()
    session.inviteTokenHash = hashSecret(inviteCode)
    await session.save()
    return { inviteCode }
  }

  async joinByInvite(courseId: string, inviteCode: string, displayName: string) {
    const { course, session } = await this.getInviteSession(courseId, inviteCode)
    if (session.accessMode !== 'public') {
      throw new ForbiddenError('Le professeur doit accepter votre demande avant l’accès au live.')
    }
    return this.createGuestCredentials(session, displayName, course.title)
  }

  async requestInviteAccess(courseId: string, inviteCode: string, displayName: string) {
    const { course, session } = await this.getInviteSession(courseId, inviteCode)
    if (session.accessMode !== 'approval') {
      throw new ConflictError('Ce live ne possède pas de salle d’attente.')
    }
    const pendingCount = await CourseLiveAccessRequest.count({
      where: {
        roomName: session.roomName,
        status: 'pending',
        expiresAt: { [Op.gt]: new Date() },
      },
    })
    if (pendingCount >= MAX_PENDING_ACCESS_REQUESTS) {
      throw new ConflictError('La salle d’attente est pleine. Réessayez plus tard.')
    }

    const requestSecret = newSecret()
    const request = await CourseLiveAccessRequest.create({
      id: randomUUID(),
      courseId: course.id,
      roomName: session.roomName,
      displayName,
      participantIdentity: randomUUID(),
      requestTokenHash: hashSecret(requestSecret),
      status: 'pending',
      expiresAt: new Date(Date.now() + ACCESS_REQUEST_TTL_MS),
      decidedAt: null,
    })
    return { requestId: request.id, requestSecret, status: request.status }
  }

  async accessRequestStatus(
    courseId: string,
    credentials: LiveAccessRequestCredentials,
  ) {
    const request = await this.getAccessRequest(courseId, credentials)
    const status = await this.refreshRequestStatus(request)
    return { status }
  }

  async joinApprovedRequest(
    courseId: string,
    credentials: LiveAccessRequestCredentials,
  ) {
    const request = await this.getAccessRequest(courseId, credentials)
    const status = await this.refreshRequestStatus(request)
    if (status !== 'approved') {
      throw new ForbiddenError('Le professeur n’a pas encore accepté votre demande.')
    }
    const course = await Course.findByPk(courseId)
    if (!course) throw new NotFoundError('Cours introuvable.')
    const session = await this.getActiveSession(course.id)
    if (session.roomName !== request.roomName || session.accessMode !== 'approval') {
      throw new ConflictError('Cette demande ne correspond plus au live en cours.')
    }
    return this.createGuestCredentials(session, request.displayName, course.title, request.participantIdentity)
  }

  async listAccessRequests(courseId: string, actor: LiveActor) {
    const course = await this.getHostCourse(courseId, actor)
    const session = await this.getActiveSession(course.id)
    if (session.accessMode !== 'approval') return []

    const expiredRequests = await CourseLiveAccessRequest.findAll({
      where: {
        roomName: session.roomName,
        status: 'pending',
        expiresAt: { [Op.lte]: new Date() },
      },
    })
    await Promise.all(expiredRequests.map(async (request) => {
      request.status = 'expired'
      await request.save()
    }))

    const requests = await CourseLiveAccessRequest.findAll({
      where: {
        roomName: session.roomName,
        status: 'pending',
        expiresAt: { [Op.gt]: new Date() },
      },
      order: [['createdAt', 'ASC']],
    })
    return requests.map(({ id, displayName, createdAt }) => ({ id, displayName, createdAt }))
  }

  async decideAccessRequest(
    courseId: string,
    requestId: string,
    actor: LiveActor,
    decision: 'approve' | 'reject',
  ) {
    const course = await this.getHostCourse(courseId, actor)
    const session = await this.getActiveSession(course.id)
    if (session.accessMode !== 'approval') {
      throw new ConflictError('Ce live n’utilise pas de salle d’attente.')
    }
    const request = await CourseLiveAccessRequest.findOne({
      where: { id: requestId, courseId: course.id, roomName: session.roomName },
    })
    if (!request) throw new NotFoundError('Demande d’accès introuvable.')
    const now = new Date()
    if (request.status !== 'pending' || request.expiresAt <= now) {
      throw new ConflictError('Cette demande a déjà été traitée ou a expiré.')
    }

    const nextStatus = decision === 'approve' ? 'approved' : 'rejected'
    const [updatedCount] = await CourseLiveAccessRequest.update(
      { status: nextStatus, decidedAt: now },
      {
        where: {
          id: requestId,
          courseId: course.id,
          roomName: session.roomName,
          status: 'pending',
          expiresAt: { [Op.gt]: now },
        },
      },
    )
    if (updatedCount !== 1) {
      throw new ConflictError('Cette demande a déjà été traitée ou a expiré.')
    }
    return { status: nextStatus }
  }

  private async getAccessibleCourse(courseId: string, actor: LiveActor): Promise<Course> {
    const course = await Course.findByPk(courseId)
    if (!course) throw new NotFoundError('Cours introuvable.')

    if (actor.role === 'admin') return course
    if (actor.role === 'teacher') {
      if (course.teacherId !== actor.userId) {
        throw new ForbiddenError('Vous ne pouvez pas accéder au live de ce cours.')
      }
      return course
    }

    const enrollment = await Enrollment.findOne({
      where: {
        userId: actor.userId,
        courseId: course.id,
        status: ['active', 'completed'],
      },
      attributes: ['id'],
    })
    if (!enrollment || course.status !== 'publier') {
      throw new ForbiddenError('Une inscription active est nécessaire pour accéder au live.')
    }
    return course
  }

  private async getHostCourse(courseId: string, actor: LiveActor): Promise<Course> {
    const course = await this.getAccessibleCourse(courseId, actor)
    if (actor.role === 'learner') {
      throw new ForbiddenError('Seul le professeur du cours peut gérer son live.')
    }
    return course
  }

  private async getActiveSession(courseId: string): Promise<CourseLiveSession> {
    const session = await CourseLiveSession.findByPk(courseId)
    if (!session) throw new ConflictError('Aucun live n’est en cours pour ce cours.')
    if (!(await this.isRoomActive(session.roomName))) {
      await this.deleteRoomRequests(session.roomName)
      await session.destroy()
      throw new ConflictError('Aucun live n’est en cours pour ce cours.')
    }
    return session
  }

  private async getInviteSession(courseId: string, inviteCode: string) {
    const course = await Course.findByPk(courseId)
    if (!course) throw new NotFoundError('Le lien du live est invalide ou expiré.')
    const session = await CourseLiveSession.findByPk(course.id)
    if (
      !session ||
      !session.inviteTokenHash ||
      !matchesSecret(inviteCode, session.inviteTokenHash)
    ) {
      throw new NotFoundError('Le lien du live est invalide ou expiré.')
    }
    if (!(await this.isRoomActive(session.roomName))) {
      await this.deleteRoomRequests(session.roomName)
      await session.destroy()
      throw new ConflictError('Ce live est terminé ou indisponible.')
    }
    return { course, session }
  }

  private async getAccessRequest(
    courseId: string,
    credentials: LiveAccessRequestCredentials,
  ): Promise<CourseLiveAccessRequest> {
    const request = await CourseLiveAccessRequest.findOne({
      where: { id: credentials.requestId, courseId },
    })
    if (!request || !matchesSecret(credentials.requestSecret, request.requestTokenHash)) {
      throw new NotFoundError('La demande d’accès est introuvable ou expirée.')
    }
    return request
  }

  private async refreshRequestStatus(
    request: CourseLiveAccessRequest,
  ): Promise<CourseLiveAccessRequestStatus> {
    if (request.status === 'rejected') return request.status
    if (request.expiresAt <= new Date()) {
      request.status = 'expired'
      await request.save()
      return request.status
    }
    const session = await CourseLiveSession.findByPk(request.courseId)
    if (!session || session.roomName !== request.roomName) {
      request.status = 'expired'
      await request.save()
      return request.status
    }
    return request.status
  }

  private async deleteRoomRequests(roomName: string): Promise<void> {
    await CourseLiveAccessRequest.destroy({ where: { roomName } })
  }

  private async isRoomActive(roomName: string): Promise<boolean> {
    const rooms = await this.rooms.listRooms([roomName])
    return rooms.some((room) => room.name === roomName)
  }

  private async createCredentials(
    session: CourseLiveSession,
    actor: LiveActor,
    courseTitle: string,
  ) {
    const user = await User.findByPk(actor.userId, { attributes: ['id', 'name'] })
    if (!user) throw new NotFoundError('Utilisateur introuvable.')

    return this.createParticipantCredentials(session, user.id, user.name, courseTitle)
  }

  private async createGuestCredentials(
    session: CourseLiveSession,
    displayName: string,
    courseTitle: string,
    identity: string = randomUUID(),
  ) {
    return this.createParticipantCredentials(session, identity, displayName, courseTitle)
  }

  private async createParticipantCredentials(
    session: CourseLiveSession,
    identity: string,
    name: string,
    courseTitle: string,
  ) {
    const config = this.config
    const token = new AccessToken(config.apiKey, config.apiSecret, {
      identity,
      name,
      ttl: '15m',
    })
    token.addGrant({
      roomJoin: true,
      room: session.roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    })
    return {
      token: await token.toJwt(),
      serverUrl: config.serverUrl,
      courseTitle,
      hostIdentity: session.startedBy,
    }
  }
}
