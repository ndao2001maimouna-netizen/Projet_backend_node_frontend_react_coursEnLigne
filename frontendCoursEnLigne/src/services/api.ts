import axios, { type AxiosRequestConfig } from 'axios'

const clientApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  withCredentials: true,
})

clientApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
})

function getApiErrorMessage(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null || !('error' in data)) {
    return undefined
  }

  const apiError = data.error
  if (typeof apiError !== 'object' || apiError === null || !('message' in apiError)) {
    return undefined
  }

  if (typeof apiError.message !== 'string' || !apiError.message.trim()) return undefined

  if (
    'code' in apiError &&
    apiError.code === 'VALIDATION_ERROR' &&
    'details' in apiError &&
    typeof apiError.details === 'object' &&
    apiError.details !== null &&
    'fieldErrors' in apiError.details &&
    typeof apiError.details.fieldErrors === 'object' &&
    apiError.details.fieldErrors !== null
  ) {
    const messages = Object.values(apiError.details.fieldErrors).flatMap((fieldErrors) =>
      Array.isArray(fieldErrors)
        ? fieldErrors.filter((message): message is string => typeof message === 'string')
        : [],
    )
    if (messages.length > 0) {
      return `${apiError.message} ${messages
        .map((message) =>
          message === 'Invalid UUID' ? 'L’identifiant demandé est invalide.' : message,
        )
        .join(' ')}`
    }
  }

  return apiError.message
}

export async function request<T>(
  url: string,
  config: Omit<AxiosRequestConfig, 'url'> = {},
  fallbackErrorMessage = 'La requête a échoué.',
): Promise<T> {
  try {
    const response = await clientApi.request<T>({ ...config, url })
    return response.data
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (!error.response) {
        throw new Error('Impossible de joindre le serveur. Vérifiez votre connexion.', {
          cause: error,
        })
      }

      throw new Error(
        getApiErrorMessage(error.response.data) ?? fallbackErrorMessage,
        { cause: error },
      )
    }

    throw error
  }
}