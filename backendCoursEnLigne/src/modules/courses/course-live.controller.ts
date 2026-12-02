import type { Request, Response } from 'express'
import { sendSuccess } from '../../shared/api-response.js'
import {
  CourseLiveService,
  type LiveAccessRequestCredentials,
} from './course-live.service.js'
import type { CourseLiveAccessMode } from './course-live-session.model.js'

const service = new CourseLiveService()

function getCourseId(request: Request): string {
  const params = request.validated?.params as { id: string }
  return params.id
}

function getRequestId(request: Request): string {
  const params = request.validated?.params as { requestId: string }
  return params.requestId
}

function getBody<T>(request: Request): T {
  return request.validated?.body as T
}

export const CourseLiveController = {
  async status(request: Request, response: Response) {
    return sendSuccess(response, await service.status(getCourseId(request), request.auth!))
  },

  async start(request: Request, response: Response) {
    const body = getBody<{ accessMode: CourseLiveAccessMode }>(request)
    return sendSuccess(response, await service.start(getCourseId(request), request.auth!, body.accessMode))
  },

  async join(request: Request, response: Response) {
    return sendSuccess(response, await service.join(getCourseId(request), request.auth!))
  },

  async stop(request: Request, response: Response) {
    return sendSuccess(response, await service.stop(getCourseId(request), request.auth!))
  },

  async rotateInvite(request: Request, response: Response) {
    return sendSuccess(response, await service.rotateInvite(getCourseId(request), request.auth!))
  },

  async resolveInvite(request: Request, response: Response) {
    const body = getBody<{ inviteCode: string }>(request)
    return sendSuccess(response, await service.resolveInvite(getCourseId(request), body.inviteCode))
  },

  async joinByInvite(request: Request, response: Response) {
    const body = getBody<{ inviteCode: string; displayName: string }>(request)
    return sendSuccess(
      response,
      await service.joinByInvite(getCourseId(request), body.inviteCode, body.displayName),
    )
  },

  async requestInviteAccess(request: Request, response: Response) {
    const body = getBody<{ inviteCode: string; displayName: string }>(request)
    return sendSuccess(
      response,
      await service.requestInviteAccess(getCourseId(request), body.inviteCode, body.displayName),
    )
  },

  async accessRequestStatus(request: Request, response: Response) {
    const body = getBody<LiveAccessRequestCredentials>(request)
    return sendSuccess(response, await service.accessRequestStatus(getCourseId(request), body))
  },

  async joinApprovedRequest(request: Request, response: Response) {
    const body = getBody<LiveAccessRequestCredentials>(request)
    return sendSuccess(response, await service.joinApprovedRequest(getCourseId(request), body))
  },

  async listAccessRequests(request: Request, response: Response) {
    return sendSuccess(response, await service.listAccessRequests(getCourseId(request), request.auth!))
  },

  async decideAccessRequest(request: Request, response: Response) {
    const body = getBody<{ decision: 'approve' | 'reject' }>(request)
    return sendSuccess(
      response,
      await service.decideAccessRequest(
        getCourseId(request),
        getRequestId(request),
        request.auth!,
        body.decision,
      ),
    )
  },
}
