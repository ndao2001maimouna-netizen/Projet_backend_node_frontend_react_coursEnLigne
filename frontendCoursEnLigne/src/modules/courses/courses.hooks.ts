import { useCurrentUser } from '../auth/auth.hooks'

export function useCourseManagerAccess() {
  const { user, loading, error } = useCurrentUser()

  const canManageCourses =
    user?.email_verified === true &&
    (user.role === 'admin' || user.role === 'teacher')

  return { user, loading, error, canManageCourses }
}
