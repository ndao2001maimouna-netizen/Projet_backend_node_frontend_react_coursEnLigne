import { Navigate, type RouteObject } from 'react-router-dom'
import AuthLoginPage from './authLogin.page'
import AuthRegisterPage from './authRegister.page'

export const authRouter: RouteObject = {
  path: '/auth',
  children: [
    {
      index: true,
      element: <Navigate to="login" replace />,
    },
    {
      path: 'login',
      element: <AuthLoginPage />,
    },
    {
      path: 'register',
      element: <AuthRegisterPage />,
    },
  ],
}
