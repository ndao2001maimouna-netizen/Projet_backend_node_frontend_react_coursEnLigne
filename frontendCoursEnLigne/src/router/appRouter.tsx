import { createBrowserRouter, Navigate } from 'react-router-dom'
import { authRouter } from '../modules/auth/auth.router'
import AuthVerifyEmailPage from '../modules/auth/authVerifyEmail.page'
import AdminCoursesPage from '../modules/courses/adminCourses.page'
import CourseCreatePage from '../modules/courses/courseCreate.page'
import TeacherCoursPage from '../modules/courses/teacherCours.page'
import CoursesPage from '../modules/courses/courses.page'
import CoursePlanPage from '../modules/courses/coursePlan.page'
import StudentPage from '../modules/courses/student.page'
import StudentCoursePage from '../modules/courses/studentCourse.page'

export const appRouter = createBrowserRouter([
  {
    path: '/admin',
    element: <AdminCoursesPage />,
  },
  {
    path: '/',
    element: <Navigate to="/courses" replace />,
  },
  {
    path: '/courses/manage',
    element: <TeacherCoursPage />,
  },
  {
    path: '/courses/create',
    element: <CourseCreatePage />,
  },
  {
    path: '/student',
    element: <StudentPage />,
  },
  {
    path: '/student/courses/:courseId',
    element: <StudentCoursePage />,
  },
  {
    path: '/courses/:id/live',
    lazy: async () => {
      const { default: Component } = await import('../modules/courses/courseLive.page')
      return { Component }
    },
  },
  {
    path: '/courses',
    element: <CoursesPage />,
  },
  {
    path: '/courses/:id/plan',
    element: <CoursePlanPage />,
  },
  authRouter,
  {
    path: '/verify-email',
    element: <AuthVerifyEmailPage />,
  },
  {
    path: '/verify/email',
    element: <AuthVerifyEmailPage />,
  },
  {
    path: '*',
    element: <Navigate to="/courses" replace />,
  },
])
