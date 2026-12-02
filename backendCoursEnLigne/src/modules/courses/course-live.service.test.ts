import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RoomServiceClient } from 'livekit-server-sdk'
import { env } from '../../config/env.js'
import { Course } from './course.model.js'
import { CourseLiveAccessRequest } from './course-live-access-request.model.js'
import { CourseLiveSession } from './course-live-session.model.js'
import { CourseLiveService } from './course-live.service.js'
import { Enrollment } from '../enrollments/enrollment.model.js'
import { User } from '../users/user.model.js'

const originalLiveKitConfig = {
  url: env.LIVEKIT_URL,
  key: env.LIVEKIT_API_KEY,
  secret: env.LIVEKIT_API_SECRET,
}

function makeCourse(
  overrides: Partial<Pick<Course, 'teacherId' | 'status'>> = {},
): Course {
  return Object.assign(Object.create(Course.prototype), {
    id: 'course-id',
    title: 'Cours de test',
    teacherId: 'owner-id',
    status: 'publier',
    ...overrides,
  }) as Course
}

describe('CourseLiveService access controls', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    env.LIVEKIT_URL = originalLiveKitConfig.url
    env.LIVEKIT_API_KEY = originalLiveKitConfig.key
    env.LIVEKIT_API_SECRET = originalLiveKitConfig.secret
  })

  it('refuses a teacher who does not own the course', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    const service = new CourseLiveService()

    await expect(
      service.status('course-id', { userId: 'other-teacher', role: 'teacher' }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('refuses a learner without an active enrollment', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(Enrollment, 'findOne').mockResolvedValue(null)
    const service = new CourseLiveService()

    await expect(
      service.status('course-id', { userId: 'learner-id', role: 'learner' }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('allows an enrolled learner to check whether a live has started', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(Enrollment, 'findOne').mockResolvedValue({ id: 'enrollment-id' } as Enrollment)
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(null)
    const service = new CourseLiveService()

    await expect(
      service.status('course-id', { userId: 'learner-id', role: 'learner' }),
    ).resolves.toEqual({
      active: false,
      courseTitle: 'Cours de test',
      accessMode: 'enrolled',
    })
  })

  it('requires a published course before its teacher can start a live', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse({ status: 'brouillon' }))
    const service = new CourseLiveService()

    await expect(
      service.start('course-id', { userId: 'owner-id', role: 'teacher' }),
    ).rejects.toMatchObject({ status: 409 })
  })

  it('creates a scoped LiveKit token for the course host without calling the provider', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const roomName = 'course-id-session-id'
    const session = Object.assign(Object.create(CourseLiveSession.prototype), {
      courseId: 'course-id',
      roomName,
      startedBy: 'owner-id',
      startedAt: new Date(),
    }) as CourseLiveSession
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(null)
    vi.spyOn(CourseLiveSession, 'create').mockResolvedValue(session)
    vi.spyOn(User, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(User.prototype), {
        id: 'owner-id',
        name: 'Professeur',
      }) as User,
    )
    vi.spyOn(RoomServiceClient.prototype, 'createRoom').mockResolvedValue({ name: roomName } as never)

    const credentials = await new CourseLiveService().start('course-id', {
      userId: 'owner-id',
      role: 'teacher',
    })
    const encodedClaims = credentials.token.split('.')[1]
    if (!encodedClaims) throw new Error('Le jeton LiveKit émis est invalide.')
    const claims = JSON.parse(
      Buffer.from(encodedClaims, 'base64url').toString('utf8'),
    ) as { sub?: string; video?: { room?: string; roomJoin?: boolean } }

    expect(credentials).toMatchObject({
      serverUrl: 'wss://livekit.example.test',
      courseTitle: 'Cours de test',
      hostIdentity: 'owner-id',
    })
    expect(claims).toMatchObject({
      sub: 'owner-id',
      video: { room: roomName, roomJoin: true },
    })
  })

  it('creates a secret invite for a public live and stores only its hash', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const roomName = 'course-id-public-session'
    const session = Object.assign(Object.create(CourseLiveSession.prototype), {
      courseId: 'course-id',
      roomName,
      startedBy: 'owner-id',
      startedAt: new Date(),
      accessMode: 'public',
      inviteTokenHash: 'placeholder',
    }) as CourseLiveSession
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(null)
    const createSession = vi.spyOn(CourseLiveSession, 'create').mockResolvedValue(session)
    vi.spyOn(User, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(User.prototype), {
        id: 'owner-id',
        name: 'Professeur',
      }) as User,
    )
    vi.spyOn(RoomServiceClient.prototype, 'createRoom').mockResolvedValue({ name: roomName } as never)

    const credentials = await new CourseLiveService().start(
      'course-id',
      { userId: 'owner-id', role: 'teacher' },
      'public',
    )
    const inviteCode = credentials.inviteCode
    if (!inviteCode) throw new Error('Le lien d’invitation n’a pas été généré.')

    expect(inviteCode).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(credentials.accessMode).toBe('public')
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
      accessMode: 'public',
      inviteTokenHash: createHash('sha256').update(inviteCode).digest('hex'),
    }))
  })

  it('allows a guest with a valid public invite to receive scoped LiveKit credentials', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const inviteCode = 'a'.repeat(43)
    const roomName = 'course-id-public-session'
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(CourseLiveSession.prototype), {
        courseId: 'course-id',
        roomName,
        accessMode: 'public',
        inviteTokenHash: createHash('sha256').update(inviteCode).digest('hex'),
      }) as CourseLiveSession,
    )
    vi.spyOn(RoomServiceClient.prototype, 'listRooms').mockResolvedValue([{ name: roomName }] as never)

    const credentials = await new CourseLiveService().joinByInvite(
      'course-id',
      inviteCode,
      'Invité',
    )
    const claimsPart = credentials.token.split('.')[1]
    if (!claimsPart) throw new Error('Le jeton LiveKit émis est invalide.')
    const claims = JSON.parse(Buffer.from(claimsPart, 'base64url').toString('utf8')) as {
      name?: string
      video?: { room?: string; roomJoin?: boolean }
    }

    expect(claims).toMatchObject({
      name: 'Invité',
      video: { room: roomName, roomJoin: true },
    })
  })

  it('creates a pending approval request for anyone with a waiting-room invite', async () => {
    const inviteCode = 'b'.repeat(43)
    const roomName = 'course-id-approval-session'
    const request = Object.assign(Object.create(CourseLiveAccessRequest.prototype), {
      id: 'request-id',
      status: 'pending',
    }) as CourseLiveAccessRequest
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(CourseLiveSession.prototype), {
        courseId: 'course-id',
        roomName,
        accessMode: 'approval',
        inviteTokenHash: createHash('sha256').update(inviteCode).digest('hex'),
      }) as CourseLiveSession,
    )
    vi.spyOn(RoomServiceClient.prototype, 'listRooms').mockResolvedValue([{ name: roomName }] as never)
    vi.spyOn(CourseLiveAccessRequest, 'count').mockResolvedValue(0)
    const createRequest = vi.spyOn(CourseLiveAccessRequest, 'create').mockResolvedValue(request)

    const accessRequest = await new CourseLiveService().requestInviteAccess(
      'course-id',
      inviteCode,
      'Visiteur',
    )

    expect(accessRequest).toMatchObject({ requestId: 'request-id', status: 'pending' })
    expect(accessRequest.requestSecret).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(createRequest).toHaveBeenCalledWith(expect.objectContaining({
      roomName,
      displayName: 'Visiteur',
      status: 'pending',
      requestTokenHash: createHash('sha256').update(accessRequest.requestSecret).digest('hex'),
    }))
  })

  it('issues a guest token only after the teacher approves the access request', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const requestSecret = 'c'.repeat(43)
    const roomName = 'course-id-approval-session'
    const request = Object.assign(Object.create(CourseLiveAccessRequest.prototype), {
      id: 'request-id',
      courseId: 'course-id',
      roomName,
      displayName: 'Visiteur',
      participantIdentity: 'guest-identity',
      requestTokenHash: createHash('sha256').update(requestSecret).digest('hex'),
      status: 'approved',
      expiresAt: new Date(Date.now() + 60_000),
    }) as CourseLiveAccessRequest
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveAccessRequest, 'findOne').mockResolvedValue(request)
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(CourseLiveSession.prototype), {
        courseId: 'course-id',
        roomName,
        accessMode: 'approval',
      }) as CourseLiveSession,
    )
    vi.spyOn(RoomServiceClient.prototype, 'listRooms').mockResolvedValue([{ name: roomName }] as never)

    const credentials = await new CourseLiveService().joinApprovedRequest('course-id', {
      requestId: 'request-id',
      requestSecret,
    })
    const claimsPart = credentials.token.split('.')[1]
    if (!claimsPart) throw new Error('Le jeton LiveKit émis est invalide.')
    const claims = JSON.parse(Buffer.from(claimsPart, 'base64url').toString('utf8')) as {
      sub?: string
      name?: string
      video?: { room?: string; roomJoin?: boolean }
    }

    expect(claims).toMatchObject({
      sub: 'guest-identity',
      name: 'Visiteur',
      video: { room: roomName, roomJoin: true },
    })
  })

  it('does not issue a guest token while an access request is still pending', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const requestSecret = 'd'.repeat(43)
    const roomName = 'course-id-approval-session'
    vi.spyOn(CourseLiveAccessRequest, 'findOne').mockResolvedValue(
      Object.assign(Object.create(CourseLiveAccessRequest.prototype), {
        id: 'request-id',
        courseId: 'course-id',
        roomName,
        displayName: 'Visiteur',
        participantIdentity: 'guest-identity',
        requestTokenHash: createHash('sha256').update(requestSecret).digest('hex'),
        status: 'pending',
        expiresAt: new Date(Date.now() + 60_000),
      }) as CourseLiveAccessRequest,
    )
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(CourseLiveSession.prototype), {
        courseId: 'course-id',
        roomName,
        accessMode: 'approval',
      }) as CourseLiveSession,
    )
    vi.spyOn(RoomServiceClient.prototype, 'listRooms').mockResolvedValue([{ name: roomName }] as never)

    await expect(
      new CourseLiveService().joinApprovedRequest('course-id', {
        requestId: 'request-id',
        requestSecret,
      }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('lets the course owner approve a pending request exactly once', async () => {
    env.LIVEKIT_URL = 'wss://livekit.example.test'
    env.LIVEKIT_API_KEY = 'test-api-key'
    env.LIVEKIT_API_SECRET = 'test-api-secret'
    const roomName = 'course-id-approval-session'
    const request = Object.assign(Object.create(CourseLiveAccessRequest.prototype), {
      id: 'request-id',
      courseId: 'course-id',
      roomName,
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    }) as CourseLiveAccessRequest
    vi.spyOn(Course, 'findByPk').mockResolvedValue(makeCourse())
    vi.spyOn(CourseLiveSession, 'findByPk').mockResolvedValue(
      Object.assign(Object.create(CourseLiveSession.prototype), {
        courseId: 'course-id',
        roomName,
        accessMode: 'approval',
      }) as CourseLiveSession,
    )
    vi.spyOn(CourseLiveAccessRequest, 'findOne').mockResolvedValue(request)
    const updateRequest = vi.spyOn(CourseLiveAccessRequest, 'update').mockResolvedValue([1])
    vi.spyOn(RoomServiceClient.prototype, 'listRooms').mockResolvedValue([{ name: roomName }] as never)

    await expect(
      new CourseLiveService().decideAccessRequest(
        'course-id',
        'request-id',
        { userId: 'owner-id', role: 'teacher' },
        'approve',
      ),
    ).resolves.toEqual({ status: 'approved' })
    expect(updateRequest).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'approved' }),
      expect.objectContaining({
        where: expect.objectContaining({ status: 'pending', roomName }),
      }),
    )
  })
})
