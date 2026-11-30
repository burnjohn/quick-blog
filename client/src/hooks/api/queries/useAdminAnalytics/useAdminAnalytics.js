import { useCallback, useState } from 'react'
import { useApiQuery } from '../../../core'
import { adminApi } from '../../../../api'
import { MESSAGES } from '../../../../constants/messages'

// No error toast: a 403 (author) is shown by the page as a restricted notice,
// which it detects through `forbidden`.
export function useAdminAnalytics({ month, enabled = true } = {}) {
  const [forbidden, setForbidden] = useState(false)

  const request = useCallback(async () => {
    setForbidden(false)
    try {
      return await adminApi.getAnalytics(month)
    } catch (err) {
      if (err?.response?.status === 403) setForbidden(true)
      throw err
    }
  }, [month])

  const { data, loading, error, refetch } = useApiQuery(request, {
    enabled,
    dependencies: [month],
    showErrorToast: false,
    errorMessage: MESSAGES.ERROR_FETCH_ANALYTICS
  })

  return { analytics: data || null, loading, error, forbidden, refetch }
}
