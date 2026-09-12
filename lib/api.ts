// API base URL from environment variable (defaults to relative root for same-origin Next.js APIs)
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

export const apiUrl = (path: string) => {
  // Remove leading slash if present
  const cleanPath = path.startsWith('/') ? path.slice(1) : path
  if (API_BASE_URL) {
    return `${API_BASE_URL.replace(/\/$/, '')}/${cleanPath}`
  }
  return `/${cleanPath}`
}

