import { useState } from 'react'
import { useApiQuery } from '../../../core'
import { adminApi } from '../../../../api'
import { MESSAGES } from '../../../../constants/messages'

// No error toast: a 403 (author) is shown by the page as a restricted notice,
// which it detects through `forbidden`.
export function useAdminAnalytics({ month, enabled = true } = {}) {
  const [forbidden, setForbidden] = useState(false)

  const request = () => {
    setForbidden(false)
    return adminApi.getAnalytics(month)
  }

  const { data, loading, error, refetch } = useApiQuery(request, {
    enabled,
    dependencies: [month],
    showErrorToast: false,
    // useApiQuery skips callbacks of outdated requests, so a late 403 cannot restrict a newer month
    onError: (_message, err) => setForbidden(err?.response?.status === 403),
    errorMessage: MESSAGES.ERROR_FETCH_ANALYTICS
  })

  return { analytics: data || null, loading, error, forbidden, refetch }
}
